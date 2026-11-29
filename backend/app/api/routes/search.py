import re
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, Query
from app.core.jwt import get_current_user
from app.database.connection import get_database

router = APIRouter()


def _can_view(user: Dict[str, Any], module: str) -> bool:
    role = (user.get("role") or "").lower().strip()
    if role in ("administrator", "admin"):
        return True
    perms = user.get("permissions") or {}
    mod_perms = perms.get(module) or {}
    return bool(mod_perms.get("view"))


@router.get("")
async def universal_search(
    q: str = Query("", min_length=0, max_length=120),
    limit: int = Query(5, ge=1, le=20),
    current_user=Depends(get_current_user),
    db=Depends(get_database),
):
    term = q.strip()
    if not term:
        return {
            "query": "",
            "products": [],
            "clients": [],
            "users": [],
            "orders": [],
            "categories": [],
        }

    pattern = re.escape(term)
    regex = {"$regex": pattern, "$options": "i"}

    products: List[Dict[str, Any]] = []
    if _can_view(current_user, "products"):
        cursor = db.products.find(
            {
                "$or": [
                    {"name_fr": regex},
                    {"name_ar": regex},
                    {"name": regex},
                    {"reference": regex},
                    {"sku": regex},
                    {"category_name": regex},
                    {"description": regex},
                ]
            },
            {"name_fr": 1, "name_ar": 1, "name": 1, "reference": 1, "sku": 1, "selling_price": 1, "price": 1, "quantity": 1, "unit": 1, "category_name": 1},
        ).limit(limit)
        async for doc in cursor:
            product_name = doc.get("name_fr") or doc.get("name_ar") or doc.get("name") or "Produit"
            product_price = float(doc.get("selling_price") or doc.get("price") or 0)
            unit = f" / {doc['unit']}" if doc.get("unit") else ""
            products.append(
                {
                    "id": str(doc["_id"]),
                    "title": product_name,
                    "subtitle": f"{doc.get('category_name') or 'Catalogue'} • {product_price:.2f} DH{unit}",
                    "ref": doc.get("reference") or doc.get("sku") or "",
                    "path": "/admin/products",
                }
            )

    categories: List[Dict[str, Any]] = []
    if _can_view(current_user, "products"):
        cursor = db.categories.find(
            {"$or": [{"name": regex}, {"description": regex}]},
            {"name": 1, "description": 1},
        ).limit(limit)
        async for doc in cursor:
            categories.append(
                {
                    "id": str(doc["_id"]),
                    "title": doc.get("name") or "Catégorie",
                    "subtitle": doc.get("description") or "Catégorie produit",
                    "ref": "",
                    "path": "/admin/products?tab=categories",
                }
            )

    clients: List[Dict[str, Any]] = []
    if _can_view(current_user, "clients"):
        cursor = db.users.find(
            {
                "role": "client",
                "$or": [
                    {"full_name": regex},
                    {"email": regex},
                    {"phone": regex},
                    {"city": regex},
                    {"quartier": regex},
                ],
            },
            {"full_name": 1, "email": 1, "phone": 1, "city": 1},
        ).limit(limit)
        async for doc in cursor:
            clients.append(
                {
                    "id": str(doc["_id"]),
                    "title": doc.get("full_name") or "Client",
                    "subtitle": doc.get("email") or doc.get("phone") or "",
                    "ref": doc.get("phone") or doc.get("city") or "",
                    "path": "/admin/clients",
                }
            )

    users: List[Dict[str, Any]] = []
    if _can_view(current_user, "users"):
        cursor = db.users.find(
            {
                "$or": [
                    {"full_name": regex},
                    {"email": regex},
                    {"phone": regex},
                    {"role": regex},
                ]
            },
            {"full_name": 1, "email": 1, "phone": 1, "role": 1},
        ).limit(limit)
        async for doc in cursor:
            users.append(
                {
                    "id": str(doc["_id"]),
                    "title": doc.get("full_name") or "Utilisateur",
                    "subtitle": doc.get("email") or "",
                    "ref": doc.get("role") or "",
                    "path": "/admin/users",
                }
            )

    orders: List[Dict[str, Any]] = []
    if _can_view(current_user, "orders"):
        cursor = db.orders.find(
            {
                "$or": [
                    {"order_number": regex},
                    {"client_name": regex},
                    {"client_phone": regex},
                    {"status": regex},
                ]
            },
            {"order_number": 1, "client_name": 1, "total": 1, "status": 1},
        ).limit(limit)
        async for doc in cursor:
            orders.append(
                {
                    "id": str(doc["_id"]),
                    "title": doc.get("order_number") or f"Commande #{str(doc['_id'])[-6:]}",
                    "subtitle": f"{doc.get('client_name') or 'Client'} • {float(doc.get('total') or 0):.2f} DH",
                    "ref": doc.get("status") or "",
                    "path": "/admin/orders",
                }
            )

    return {
        "query": term,
        "products": products,
        "categories": categories,
        "clients": clients,
        "users": users,
        "orders": orders,
    }

