from fastapi import APIRouter, Depends, HTTPException, status, Header, Body
from app.database.connection import get_database
from app.core.security import verify_password, get_password_hash, create_access_token, create_refresh_token, decode_token
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, RefreshRequest, ChangePasswordRequest
from app.core.jwt import get_current_user
from app.utils.helpers import serialize_doc, now_utc, extract_user_quartiers
from app.utils.presence import create_user_session, touch_session_heartbeat, end_user_session
from bson import ObjectId
from typing import Optional
import hashlib
import uuid

router = APIRouter()


def user_response(user: dict) -> dict:
    u = serialize_doc(user)
    u.pop("password_hash", None)
    if "permissions" not in u or u["permissions"] is None:
        u["permissions"] = {}
    quartiers = extract_user_quartiers(user)
    u["quartiers"] = quartiers
    u["quartier"] = ", ".join(quartiers)
    return u


@router.post("/login", response_model=TokenResponse)
async def login(request: LoginRequest, db=Depends(get_database)):
    user = await db.users.find_one({"email": request.email.lower()})
    if not user or not verify_password(request.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect")
    
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Compte suspendu. Contactez l'administrateur.")
    
    user_id = str(user["_id"])
    session_id = str(uuid.uuid4())
    access_token = create_access_token({"sub": user_id, "role": user["role"], "sid": session_id})
    refresh_token = create_refresh_token({"sub": user_id, "sid": session_id})

    await create_user_session(db, user, session_id)

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=user_response(user)
    )


@router.post("/register")
async def register(request: RegisterRequest, db=Depends(get_database)):
    existing = await db.users.find_one({"email": request.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="Cet email est déjà utilisé")
    
    user_doc = {
        "full_name": request.full_name,
        "email": request.email.lower(),
        "phone": request.phone,
        "password_hash": get_password_hash(request.password),
        "role": "client",
        "permissions": {},
        "is_active": True,
        "addresses": [],
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    result = await db.users.insert_one(user_doc)
    user_doc["_id"] = result.inserted_id
    
    return {"message": "Compte créé avec succès", "user": user_response(user_doc)}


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
    return {"message": "Mot de passe modifié avec succès"}
