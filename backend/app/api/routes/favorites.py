from fastapi import APIRouter, Depends, HTTPException
from bson import ObjectId

from app.core.jwt import get_current_user
from app.database.connection import get_database
from app.utils.helpers import serialize_doc, now_utc

router = APIRouter()


@router.get("/")
async def list_favorites(
    current_user=Depends(get_current_user),
    db=Depends(get_database),
):
    user_id = str(current_user["_id"])
    fav_docs = await db.favorites.find({"user_id": user_id}).sort("created_at", -1).to_list(length=500)

    product_oids = []
    for doc in fav_docs:
        pid = doc.get("product_id")
        if pid and ObjectId.is_valid(pid):
            product_oids.append(ObjectId(pid))

    if not product_oids:
        return {"favorites": [], "favorite_ids": []}

    products_cursor = db.products.find({"_id": {"$in": product_oids}})
    products_raw = await products_cursor.to_list(length=500)
    products_map = {str(p["_id"]): serialize_doc(p) for p in products_raw}

    ordered_products = []
    for doc in fav_docs:
        pid = doc.get("product_id")
        if pid in products_map:
            ordered_products.append(products_map[pid])

    return {
        "favorites": ordered_products,
        "favorite_ids": [p["id"] for p in ordered_products],
    }


@router.post("/toggle/{product_id}")
async def toggle_favorite(
    product_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_database),
):
    if not ObjectId.is_valid(product_id):
        raise HTTPException(status_code=400, detail="Identifiant produit invalide")

    product = await db.products.find_one({"_id": ObjectId(product_id)})
    if not product:
        raise HTTPException(status_code=404, detail="Produit introuvable")

    user_id = str(current_user["_id"])
    existing = await db.favorites.find_one({"user_id": user_id, "product_id": product_id})

    if existing:
        await db.favorites.delete_one({"_id": existing["_id"]})
        return {"is_favorite": False, "product_id": product_id}

    await db.favorites.insert_one({
        "user_id": user_id,
        "product_id": product_id,
        "created_at": now_utc(),
    })
    return {"is_favorite": True, "product_id": product_id}


@router.post("/{product_id}")
async def add_favorite(
    product_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_database),
):
    if not ObjectId.is_valid(product_id):
        raise HTTPException(status_code=400, detail="Identifiant produit invalide")

    product = await db.products.find_one({"_id": ObjectId(product_id)})
    if not product:
        raise HTTPException(status_code=404, detail="Produit introuvable")

    user_id = str(current_user["_id"])
    existing = await db.favorites.find_one({"user_id": user_id, "product_id": product_id})
    if not existing:
        await db.favorites.insert_one({
            "user_id": user_id,
            "product_id": product_id,
            "created_at": now_utc(),
        })
    return {"is_favorite": True, "product_id": product_id}


@router.delete("/{product_id}")
async def remove_favorite(
    product_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_database),
):
    user_id = str(current_user["_id"])
    await db.favorites.delete_many({"user_id": user_id, "product_id": product_id})
    return {"is_favorite": False, "product_id": product_id}

