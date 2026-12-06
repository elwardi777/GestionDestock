from fastapi import APIRouter, Depends, HTTPException, status, Header, Body
from app.database.connection import get_database
from app.core.security import verify_password, get_password_hash, create_access_token, create_refresh_token, decode_token
from app.schemas.auth import (
    LoginRequest, RegisterRequest, TokenResponse, RefreshRequest, ChangePasswordRequest,
    VerifyEmailRequest, ResendVerificationRequest, ForgotPasswordRequest, ResetPasswordRequest
)
from app.core.jwt import get_current_user
from app.core.config import settings
from app.utils.helpers import serialize_doc, now_utc, extract_user_quartiers
from app.utils.presence import create_user_session, touch_session_heartbeat, end_user_session
from app.utils.email_service import send_email, create_verification_email_html, create_password_reset_email_html, create_welcome_email_html, create_password_changed_email_html
from bson import ObjectId
from typing import Optional
import hashlib
import uuid
import secrets
import logging
from datetime import datetime, timedelta, timezone

logger = logging.getLogger(__name__)

router = APIRouter()


def user_response(user: dict) -> dict:
    u = serialize_doc(user)
    u.pop("password_hash", None)
    u.pop("verification_token_hash", None)
    u.pop("password_reset_token_hash", None)
    if "permissions" not in u or u["permissions"] is None:
        u["permissions"] = {}
    quartiers = extract_user_quartiers(user)
    u["quartiers"] = quartiers
    u["quartier"] = ", ".join(quartiers)
    return u


def generate_secure_token() -> str:
    """Generate a cryptographically secure random token."""
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    """Hash a token for storage in database."""
    return hashlib.sha256(token.encode()).hexdigest()


@router.post("/login", response_model=TokenResponse)
async def login(request: LoginRequest, db=Depends(get_database)):
    user = await db.users.find_one({"email": request.email.lower()})
    if not user or not verify_password(request.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect")

    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Compte suspendu. Contactez l'administrateur.")

    # Check email verification (skip for admin users)
    is_admin = user.get("role") in ["administrator", "admin"]
    if not user.get("is_verified", False) and not is_admin:
        raise HTTPException(
            status_code=403,
            detail="Votre adresse email n'a pas encore été vérifiée. Veuillez vérifier votre boîte de réception pour activer votre compte."
        )

    user_id = str(user["_id"])
    session_id = str(uuid.uuid4())
    access_token = create_access_token({"sub": user_id, "role": user["role"], "sid": session_id})
    refresh_token = create_refresh_token({"sub": user_id, "sid": session_id})

    try:
        await create_user_session(db, user, session_id)
    except Exception as e:
        logger.error(f"Failed to create user session: {e}")
        # Continue anyway, session creation failure shouldn't block login

    try:
        user_resp = user_response(user)
    except Exception as e:
        logger.error(f"Failed to create user response: {e}")
        raise HTTPException(status_code=500, detail="Erreur interne lors de la connexion")

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=user_resp
    )


@router.post("/register")
async def register(request: RegisterRequest, db=Depends(get_database)):
    existing = await db.users.find_one({"email": request.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="Cet email est déjà utilisé")

    # Generate verification token
    verification_token = generate_secure_token()
    verification_token_hash = hash_token(verification_token)
    verification_expires = datetime.now(timezone.utc) + timedelta(minutes=30)

    user_doc = {
        "full_name": request.full_name,
        "email": request.email.lower(),
        "phone": request.phone,
        "password_hash": get_password_hash(request.password),
        "role": "client",
        "permissions": {},
        "is_active": True,
        "is_verified": False,
        "verification_token_hash": verification_token_hash,
        "verification_token_expires_at": verification_expires,
        "addresses": [],
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    result = await db.users.insert_one(user_doc)
    user_doc["_id"] = result.inserted_id

    # Send verification email (don't fail registration if email fails)
    verification_url = f"{settings.FRONTEND_URL}/verify-email?token={verification_token}"
    email_html = create_verification_email_html(request.full_name, verification_url)

    logger.info(f"Attempting to send verification email to {request.email.lower()}")
    try:
        email_sent = await send_email(
            to_email=request.email.lower(),
            subject="Vérifiez votre adresse email - DFL Fresh",
            html_content=email_html,
            plain_text_content=f"Veuillez vérifier votre email en cliquant sur ce lien : {verification_url}"
        )
        logger.info(f"Verification email sent: {email_sent}")
    except Exception as e:
        logger.error(f"Exception during email sending: {type(e).__name__}: {e}")
        email_sent = False

    return {
        "message": "Compte créé avec succès. Veuillez vérifier votre email pour activer votre compte.",
        "user": user_response(user_doc)
    }


@router.post("/refresh")
async def refresh_token(request: RefreshRequest, db=Depends(get_database)):
    if await db.revoked_tokens.find_one({"token": request.refresh_token}):
        raise HTTPException(status_code=401, detail="Refresh token révoqué")
    payload = decode_token(request.refresh_token)
    if not payload or payload.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Refresh token invalide")
    
    user_id = payload.get("sub")
    sid = payload.get("sid")
    if not user_id or not ObjectId.is_valid(user_id):
        raise HTTPException(status_code=401, detail="Refresh token invalide")
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user or not user.get("is_active", True):
        raise HTTPException(status_code=401, detail="Utilisateur introuvable ou inactif")

    if sid:
        sess = await db.user_sessions.find_one({"session_id": sid, "user_id": user_id})
        if sess and not sess.get("is_active", True):
            raise HTTPException(status_code=401, detail="Session révoquée. Veuillez vous reconnecter.")

    token_claims = {"sub": str(user["_id"]), "role": user["role"]}
    if sid:
        token_claims["sid"] = sid
    access_token = create_access_token(token_claims)
    return {"access_token": access_token, "token_type": "bearer"}


def _extract_session_id(authorization: Optional[str]) -> Optional[str]:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    token = authorization.split(" ", 1)[1].strip()
    if not token:
        return None
    payload = decode_token(token)
    if payload and payload.get("sid"):
        return payload["sid"]
    return f"tok_{hashlib.sha256(token.encode('utf-8')).hexdigest()[:24]}"


@router.post("/heartbeat")
async def heartbeat(
    authorization: Optional[str] = Header(default=None),
    current_user=Depends(get_current_user),
    db=Depends(get_database),
):
    """Update authenticated user's session last_seen timestamp."""
    sid = _extract_session_id(authorization)
    now = await touch_session_heartbeat(db, current_user, sid)
    return {"status": "ok", "last_seen": now.isoformat()}


@router.post("/logout")
async def logout(
    payload: Optional[dict] = Body(default=None),
    authorization: Optional[str] = Header(default=None),
    db=Depends(get_database),
):
    """Revoke access and refresh tokens on logout and close the current session."""
    tokens_to_revoke = []
    session_id = None
    user_id = None

    if authorization and authorization.lower().startswith("bearer "):
        access_tok = authorization.split(" ", 1)[1].strip()
        tokens_to_revoke.append(access_tok)
        decoded = decode_token(access_tok)
        if decoded:
            session_id = _extract_session_id(authorization)
            user_id = decoded.get("sub")

    if payload and payload.get("refresh_token"):
        refresh_tok = payload["refresh_token"]
        tokens_to_revoke.append(refresh_tok)
        if not session_id or not user_id:
            decoded_ref = decode_token(refresh_tok)
            if decoded_ref:
                session_id = session_id or decoded_ref.get("sid")
                user_id = user_id or decoded_ref.get("sub")

    now = now_utc()
    for token in tokens_to_revoke:
        if token:
            await db.revoked_tokens.update_one(
                {"token": token},
                {"$set": {"token": token, "revoked_at": now}},
                upsert=True,
            )

    if session_id and user_id:
        user_doc = await db.users.find_one({"_id": ObjectId(user_id)}) if ObjectId.is_valid(user_id) else None
        user_name = user_doc.get("full_name", "") if user_doc else ""
        await end_user_session(
            db,
            session_id=session_id,
            user_id=user_id,
            user_name=user_name,
            action="LOGOUT",
            description="Déconnexion utilisateur",
        )

    return {"message": "Déconnexion réussie"}


@router.get("/me")
async def get_me(
    authorization: Optional[str] = Header(default=None),
    current_user=Depends(get_current_user),
    db=Depends(get_database),
):
    sid = _extract_session_id(authorization)
    if sid:
        await touch_session_heartbeat(db, current_user, sid)
    return user_response(current_user)


@router.put("/me")
async def update_me(data: dict, current_user=Depends(get_current_user), db=Depends(get_database)):
    allowed_fields = {"full_name", "phone"}
    update_data = {k: v for k, v in data.items() if k in allowed_fields}
    update_data["updated_at"] = now_utc()
    await db.users.update_one({"_id": current_user["_id"]}, {"$set": update_data})
    updated = await db.users.find_one({"_id": current_user["_id"]})
    return user_response(updated)


@router.post("/change-password")
async def change_password(
    request: ChangePasswordRequest,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    if not verify_password(request.old_password, current_user["password_hash"]):
        raise HTTPException(status_code=400, detail="Ancien mot de passe incorrect")
    new_hash = get_password_hash(request.new_password)
    await db.users.update_one(
        {"_id": current_user["_id"]},
        {"$set": {"password_hash": new_hash, "updated_at": now_utc()}}
    )

    # Send password changed confirmation email (don't fail if email fails)
    password_changed_html = create_password_changed_email_html(current_user["full_name"])

    try:
        await send_email(
            to_email=current_user["email"],
            subject="Password Changed - DFL Fresh",
            html_content=password_changed_html,
            plain_text_content="Your DFL Fresh password has been successfully changed."
        )
    except Exception as e:
        logger.error(f"Failed to send password changed email: {e}")

    return {"message": "Mot de passe modifié avec succès"}


@router.post("/verify-email")
async def verify_email(request: VerifyEmailRequest, db=Depends(get_database)):
    """Verify email using the token sent to the user."""
    token_hash = hash_token(request.token)

    user = await db.users.find_one({
        "verification_token_hash": token_hash,
        "is_verified": False
    })

    if not user:
        raise HTTPException(status_code=400, detail="Token de vérification invalide ou déjà utilisé")

    # Check token expiration
    expires_at = user.get("verification_token_expires_at")
    if expires_at:
        # Handle both timezone-aware and naive datetimes from MongoDB
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) > expires_at:
            raise HTTPException(status_code=400, detail="Le token de vérification a expiré")

    # Verify the user and invalidate the token
    await db.users.update_one(
        {"_id": user["_id"]},
        {
            "$set": {
                "is_verified": True,
                "email_verified_at": now_utc(),
                "verification_token_hash": None,
                "verification_token_expires_at": None,
                "updated_at": now_utc()
            }
        }
    )

    # Send welcome email (don't fail verification if email fails)
    login_url = f"{settings.FRONTEND_URL}/login"
    welcome_html = create_welcome_email_html(user["full_name"], login_url)

    try:
        await send_email(
            to_email=user["email"],
            subject="Welcome to DFL Fresh!",
            html_content=welcome_html,
            plain_text_content=f"Welcome to DFL Fresh! Your account is now active. Visit {login_url} to start shopping."
        )
    except Exception as e:
        logger.error(f"Failed to send welcome email: {e}")

    return {"message": "Email vérifié avec succès. Vous pouvez maintenant vous connecter."}


@router.post("/resend-verification")
async def resend_verification(request: ResendVerificationRequest, db=Depends(get_database)):
    """Resend verification email to an unverified user."""
    user = await db.users.find_one({"email": request.email.lower()})

    # Always return success to prevent email enumeration
    if not user:
        return {"message": "Si un compte existe avec cet email, vous recevrez un email de vérification"}

    if user.get("is_verified", False):
        return {"message": "Si un compte existe avec cet email, vous recevrez un email de vérification"}

    # Check rate limiting (prevent abuse)
    last_sent = user.get("last_verification_email_sent_at")
    if last_sent:
        # Ensure last_sent is timezone-aware
        if last_sent.tzinfo is None:
            last_sent = last_sent.replace(tzinfo=timezone.utc)
        time_since_last = datetime.now(timezone.utc) - last_sent
        if time_since_last < timedelta(minutes=1):
            raise HTTPException(
                status_code=429,
                detail="Veuillez attendre avant de renvoyer un autre email de vérification"
            )

    # Generate new verification token
    verification_token = generate_secure_token()
    verification_token_hash = hash_token(verification_token)
    verification_expires = datetime.now(timezone.utc) + timedelta(minutes=30)

    # Update user with new token
    await db.users.update_one(
        {"_id": user["_id"]},
        {
            "$set": {
                "verification_token_hash": verification_token_hash,
                "verification_token_expires_at": verification_expires,
                "last_verification_email_sent_at": now_utc(),
                "updated_at": now_utc()
            }
        }
    )

    # Send verification email (don't fail if email fails)
    verification_url = f"{settings.FRONTEND_URL}/verify-email?token={verification_token}"
    email_html = create_verification_email_html(user["full_name"], verification_url)

    try:
        await send_email(
            to_email=user["email"],
            subject="Vérifiez votre adresse email - DFL Fresh",
            html_content=email_html,
            plain_text_content=f"Veuillez vérifier votre email en cliquant sur ce lien : {verification_url}"
        )
    except Exception as e:
        logger.error(f"Failed to send verification email: {e}")

    return {"message": "Email de vérification renvoyé avec succès"}


@router.post("/forgot-password")
async def forgot_password(request: ForgotPasswordRequest, db=Depends(get_database)):
    """Send password reset email to user."""
    user = await db.users.find_one({"email": request.email.lower()})

    # Always return success to prevent email enumeration
    if not user:
        return {"message": "Si un compte existe avec cet email, vous recevrez un lien de réinitialisation"}

    if not user.get("is_verified", False):
        return {"message": "Si un compte existe avec cet email, vous recevrez un lien de réinitialisation"}

    # Check rate limiting
    last_sent = user.get("last_password_reset_email_sent_at")
    if last_sent:
        # Ensure last_sent is timezone-aware
        if last_sent.tzinfo is None:
            last_sent = last_sent.replace(tzinfo=timezone.utc)
        time_since_last = datetime.now(timezone.utc) - last_sent
        if time_since_last < timedelta(minutes=5):
            return {"message": "Si un compte existe avec cet email, vous recevrez un lien de réinitialisation"}

    # Generate password reset token
    reset_token = generate_secure_token()
    reset_token_hash = hash_token(reset_token)
    reset_expires = datetime.now(timezone.utc) + timedelta(minutes=30)

    # Update user with reset token
    await db.users.update_one(
        {"_id": user["_id"]},
        {
            "$set": {
                "password_reset_token_hash": reset_token_hash,
                "password_reset_token_expires_at": reset_expires,
                "last_password_reset_email_sent_at": now_utc(),
                "updated_at": now_utc()
            }
        }
    )

    # Send password reset email (don't fail if email fails)
    reset_url = f"{settings.FRONTEND_URL}/reset-password?token={reset_token}"
    email_html = create_password_reset_email_html(user["full_name"], reset_url)

    try:
        await send_email(
            to_email=user["email"],
            subject="Réinitialisation de mot de passe - DFL Fresh",
            html_content=email_html,
            plain_text_content=f"Réinitialisez votre mot de passe en cliquant sur ce lien : {reset_url}"
        )
    except Exception as e:
        logger.error(f"Failed to send password reset email: {e}")

    return {"message": "Si un compte existe avec cet email, vous recevrez un lien de réinitialisation"}


@router.post("/reset-password")
async def reset_password(request: ResetPasswordRequest, db=Depends(get_database)):
    """Reset password using the token sent to the user."""
    token_hash = hash_token(request.token)

    user = await db.users.find_one({"password_reset_token_hash": token_hash})

    if not user:
        raise HTTPException(status_code=400, detail="Token de réinitialisation invalide")

    # Check token expiration
    expires_at = user.get("password_reset_token_expires_at")
    if expires_at:
        # Handle both timezone-aware and naive datetimes from MongoDB
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) > expires_at:
            raise HTTPException(status_code=400, detail="Le token de réinitialisation a expiré")

    # Update password and invalidate token
    new_hash = get_password_hash(request.new_password)
    await db.users.update_one(
        {"_id": user["_id"]},
        {
            "$set": {
                "password_hash": new_hash,
                "password_reset_token_hash": None,
                "password_reset_token_expires_at": None,
                "updated_at": now_utc()
            }
        }
    )

    # Send password changed confirmation email (don't fail if email fails)
    password_changed_html = create_password_changed_email_html(user["full_name"])

    try:
        await send_email(
            to_email=user["email"],
            subject="Password Changed - DFL Fresh",
            html_content=password_changed_html,
            plain_text_content="Your DFL Fresh password has been successfully reset."
        )
    except Exception as e:
        logger.error(f"Failed to send password changed email: {e}")

    return {"message": "Mot de passe réinitialisé avec succès. Vous pouvez maintenant vous connecter."}

