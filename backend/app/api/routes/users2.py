from fastapi import APIRouter, Depends, HTTPException
from app.database.connection import get_database
from app.core.jwt import get_current_user, require_role
from app.core.security import get_password_hash
from app.schemas.users import CreateUserRequest, UpdateUserRequest, UpdatePermissionsRequest
from app.utils.helpers import (
    serialize_doc,
    now_utc,
    normalize_quartiers,
    extract_user_quartiers,
    extract_user_cities,
    extract_user_city_quartiers,
)
from app.utils.geography import build_geography_catalog, normalize_str_list
from app.utils.audit import log_action
from app.utils.presence import get_users_presence_map, revoke_all_user_sessions
from app.ws import notify_update
from bson import ObjectId
from typing import Optional

router = APIRouter()


def user_safe(user):
    u = serialize_doc(user)
    u.pop("password_hash", None)
    quartiers = extract_user_quartiers(user)
    u["quartiers"] = quartiers
    u["quartier"] = ", ".join(quartiers)
    u["cities"] = extract_user_cities(user)
    u["city_quartiers"] = extract_user_city_quartiers(user)
    return u


def _resolve_geo_fields(
    role_value: str,
    cities: Optional[list[str]],
    quartiers: Optional[list[str]],
    quartier: Optional[str],
    city_quartiers: Optional[dict[str, list[str]]],
) -> dict:
    if role_value not in ("commercial", "administrator", "admin"):
        return {
            "cities": [],
            "quartiers": [],
            "quartier": "",
            "city_quartiers": {},
        }

    cq_clean: dict[str, list[str]] = {}
    if city_quartiers is not None:
        for raw_city, raw_qs in city_quartiers.items():
            c_list = normalize_str_list([raw_city])
            if not c_list:
                continue
            cq_clean[c_list[0]] = normalize_str_list(raw_qs)

    cities_clean = normalize_str_list([*(cities or []), *list(cq_clean.keys())])
    if cq_clean:
        flat_from_cq = [q for q_list in cq_clean.values() for q in q_list]
        quartiers_clean = normalize_str_list([*flat_from_cq, *(quartiers or [])])
    else:
        quartiers_clean = normalize_quartiers(quartiers=quartiers, quartier=quartier)
        if len(cities_clean) == 1 and quartiers_clean:
            cq_clean = {cities_clean[0]: quartiers_clean}

    return {
        "cities": cities_clean,
        "quartiers": quartiers_clean,
        "quartier": ", ".join(quartiers_clean),
        "city_quartiers": cq_clean,
    }


@router.get("/geography")
async def get_geography_catalog(
    current_user=Depends(require_role("administrator", "gestionnaire")),
    db=Depends(get_database),
):
    extra: dict[str, list[str]] = {}
    user_docs = await db.users.find(
        {"$or": [{"cities": {"$exists": True, "$ne": []}}, {"city_quartiers": {"$exists": True}}]},
        {"city_quartiers": 1, "cities": 1, "quartiers": 1},
    ).to_list(length=200)
    for u in user_docs:
        for c, qs in extract_user_city_quartiers(u).items():
            extra[c] = [*extra.get(c, []), *qs]
    client_docs = await db.clients.find(
        {"city": {"$exists": True, "$ne": ""}},
        {"city": 1, "quartier": 1},
    ).to_list(length=500)
    for cl in client_docs:
        c = (cl.get("city") or "").strip()
        q = (cl.get("quartier") or "").strip()
        if c:
            extra[c] = [*extra.get(c, []), *([q] if q else [])]
    return {"geography": build_geography_catalog(extra)}


@router.get("/")
async def list_users(
    role: Optional[str] = None,
    is_active: Optional[bool] = None,
    search: Optional[str] = None,
    page: int = 1,
    limit: int = 20,
    current_user=Depends(require_role("administrator", "gestionnaire")),
    db=Depends(get_database)
):
    query = {}
    if role:
        query["role"] = role
    if is_active is not None:
        query["is_active"] = is_active
    if search:
        query["$or"] = [
            {"full_name": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}},
        ]
    
    skip = (page - 1) * limit
    total = await db.users.count_documents(query)
    users = await db.users.find(query).skip(skip).limit(limit).sort("created_at", -1).to_list(length=limit)
    presence_map = await get_users_presence_map(db, users)

    serialized_users = []
    for u in users:
        item = user_safe(u)
        item.update(presence_map.get(item["id"], {"is_online": False, "last_seen": None, "active_sessions_count": 0}))
        serialized_users.append(item)

    return {
        "total": total,
        "page": page,
        "limit": limit,
        "users": serialized_users
    }


@router.post("/")
async def create_user(
    request: CreateUserRequest,
    current_user=Depends(require_role("administrator")),
    db=Depends(get_database)
):
    existing = await db.users.find_one({"email": request.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="Cet email est déjà utilisé")
    
    geo = _resolve_geo_fields(
        request.role.value,
        request.cities,
        request.quartiers,
        request.quartier,
        request.city_quartiers,
    )

    user_doc = {
        "full_name": request.full_name,
        "email": request.email.lower(),
        "phone": request.phone,
        "password_hash": get_password_hash(request.password),
        "role": request.role.value,
        "permissions": request.permissions or {},
        "is_active": request.is_active,
        "cities": geo["cities"],
        "quartiers": geo["quartiers"],
        "quartier": geo["quartier"],
        "city_quartiers": geo["city_quartiers"],
        "visibility_mode": (
            request.visibility_mode.value if request.visibility_mode else "own_only"
        ),
        "created_by": str(current_user["_id"]),
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    result = await db.users.insert_one(user_doc)
    user_doc["_id"] = result.inserted_id
    
    await log_action(db, str(current_user["_id"]), current_user["full_name"],
                     "CREATE", "users", f"Création du compte {request.email}", 
                     entity_id=str(result.inserted_id))

    await notify_update("users")
    if request.role == "livreur":
        await notify_update("livraisons")
    if request.role == "commercial":
        await notify_update("clients")

    return user_safe(user_doc)


@router.get("/{user_id}")
async def get_user(
    user_id: str,
    current_user=Depends(require_role("administrator", "gestionnaire")),
    db=Depends(get_database)
):
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    presence_map = await get_users_presence_map(db, [user])
    item = user_safe(user)
    item.update(presence_map.get(item["id"], {"is_online": False, "last_seen": None, "active_sessions_count": 0}))
    return item


@router.put("/{user_id}")
async def update_user(
    user_id: str,
    request: UpdateUserRequest,
    current_user=Depends(require_role("administrator")),
    db=Depends(get_database)
):
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    
    update_data = request.model_dump(mode="json", exclude_none=True)
    target_role = (update_data.get("role") or user.get("role") or "").lower().strip()
    if target_role not in ("commercial", "administrator", "admin"):
        update_data["cities"] = []
        update_data["quartiers"] = []
        update_data["quartier"] = ""
        update_data["city_quartiers"] = {}
    elif any(k in update_data for k in ("cities", "quartiers", "quartier", "city_quartiers")):
        geo = _resolve_geo_fields(
            target_role,
            request.cities if "cities" in update_data else extract_user_cities(user),
            request.quartiers,
            request.quartier,
            request.city_quartiers,
        )
        update_data["cities"] = geo["cities"]
        update_data["quartiers"] = geo["quartiers"]
        update_data["quartier"] = geo["quartier"]
        update_data["city_quartiers"] = geo["city_quartiers"]
    update_data["updated_at"] = now_utc()
    
    await db.users.update_one({"_id": ObjectId(user_id)}, {"$set": update_data})
    if update_data.get("is_active") is False:
        await revoke_all_user_sessions(db, user_id, reason="ACCOUNT_SUSPENDED")
    await log_action(db, str(current_user["_id"]), current_user["full_name"],
                     "UPDATE", "users", f"Modification du compte {user['email']}", 
                     entity_id=user_id)

    await notify_update("users")
    if user.get("role") == "livreur" or request.role == "livreur":
        await notify_update("livraisons")
    if user.get("role") == "commercial" or request.role == "commercial":
        await notify_update("clients")

    updated = await db.users.find_one({"_id": ObjectId(user_id)})
    return user_safe(updated)


@router.put("/{user_id}/permissions")
async def update_permissions(
    user_id: str,
    request: UpdatePermissionsRequest,
    current_user=Depends(require_role("administrator")),
    db=Depends(get_database)
):
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    if user["role"] == "administrator":
        raise HTTPException(status_code=400, detail="Impossible de modifier les permissions d'un administrateur")
    
    old_perms = user.get("permissions", {})
    await db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"permissions": request.permissions, "updated_at": now_utc()}}
    )
    await log_action(db, str(current_user["_id"]), current_user["full_name"],
                     "UPDATE_PERMISSIONS", "users", f"Modification permissions de {user['email']}",
                     old_value=old_perms, new_value=request.permissions, entity_id=user_id)

    await notify_update("users")

    return {"message": "Permissions mises à jour"}


@router.delete("/{user_id}")
async def delete_user(
    user_id: str,
    current_user=Depends(require_role("administrator")),
    db=Depends(get_database)
):
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    if str(user["_id"]) == str(current_user["_id"]):
        raise HTTPException(status_code=400, detail="Vous ne pouvez pas supprimer votre propre compte")
    
    await db.users.delete_one({"_id": ObjectId(user_id)})
    await log_action(db, str(current_user["_id"]), current_user["full_name"],
                     "DELETE", "users", f"Suppression du compte {user['email']}", entity_id=user_id)
    await notify_update("users")
    if user.get("role") == "livreur":
        await notify_update("livraisons")
    return {"message": "Utilisateur supprimé"}


@router.patch("/{user_id}/toggle-status")
async def toggle_user_status(
    user_id: str,
    current_user=Depends(require_role("administrator")),
    db=Depends(get_database)
):
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    
    new_status = not user.get("is_active", True)
    await db.users.update_one({"_id": ObjectId(user_id)}, {"$set": {"is_active": new_status, "updated_at": now_utc()}})
    if not new_status:
        await revoke_all_user_sessions(db, user_id, reason="ACCOUNT_SUSPENDED")
    action = "ACTIVATE" if new_status else "SUSPEND"
    await log_action(db, str(current_user["_id"]), current_user["full_name"],
                     action, "users", f"Statut compte {user['email']} -> {'actif' if new_status else 'suspendu'}", entity_id=user_id)
    await notify_update("users")
    if user.get("role") == "livreur":
        await notify_update("livraisons")
    return {"message": f"Compte {'activé' if new_status else 'suspendu'}", "is_active": new_status}
