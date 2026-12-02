from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.core.security import decode_token
from app.database.connection import get_database
from bson import ObjectId
from typing import Optional

security = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db=Depends(get_database)
):
    token = credentials.credentials
    if await db.revoked_tokens.find_one({"token": token}):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session révoquée. Veuillez vous reconnecter.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    payload = decode_token(token)
    
    if not payload or payload.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token invalide ou expiré",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    user_id = payload.get("sub")
    if not user_id or not ObjectId.is_valid(user_id):
        raise HTTPException(status_code=401, detail="Token invalide")
    
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=401, detail="Utilisateur introuvable")
    
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Compte suspendu")

    sid = payload.get("sid")
    if sid:
        session = await db.user_sessions.find_one({"session_id": sid, "user_id": user_id})
        if session and not session.get("is_active", True):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session révoquée. Veuillez vous reconnecter.",
                headers={"WWW-Authenticate": "Bearer"},
            )

    return user


async def get_current_user_optional(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(HTTPBearer(auto_error=False)),
    db=Depends(get_database)
):
    if not credentials:
        return None
    token = credentials.credentials
    if await db.revoked_tokens.find_one({"token": token}):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session révoquée. Veuillez vous reconnecter.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    payload = decode_token(token)
    if not payload:
        return None
    user_id = payload.get("sub")
    if not user_id or not ObjectId.is_valid(user_id):
        return None
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    return user


def require_role(*roles: str):
    async def checker(current_user=Depends(get_current_user)):
        user_role = (current_user.get("role") or "").lower().strip()
        allowed = {r.lower().strip() for r in roles}
        if "administrator" in allowed:
            allowed.add("admin")
        if user_role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Accès non autorisé"
            )
        return current_user
    return checker


def require_admin():
    return require_role("administrator")


def require_permission(module: str, action: str):
    async def checker(current_user=Depends(get_current_user), db=Depends(get_database)):
        role = current_user.get("role", "").lower().strip()
        # Admin and gestionnaire always have full operational product management access
        # Admin is superuser across all modules
        if role in ("administrator", "admin"):
            return current_user
        if role == "gestionnaire" and module in ("products", "categories", "stock", "dashboard", "finance"):
            return current_user
        if role == "commercial" and module in ("clients", "dashboard", "finance"):
            return current_user

        permissions = current_user.get("permissions") or {}
        module_perms = permissions.get(module) or {}

        # Explicit deny takes precedence when configured
        if action in module_perms and module_perms[action] is False:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permission refusée: {module}.{action}"
            )

        if module_perms.get(action, False) or module_perms.get("*", False):
            return current_user

        if role == "acheteur":
            if module == "achats" and action in ("view", "create", "update"):
                return current_user
            if module == "fournisseurs":
                if action == "view":
                    return current_user
                if action in ("create", "update") and "fournisseurs" not in permissions:
                    return current_user
            if module in ("stock", "products", "dashboard") and action == "view":
                return current_user

        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Permission refusée: {module}.{action}"
        )
    return checker
