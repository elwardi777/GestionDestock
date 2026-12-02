from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from app.database.connection import get_database
from app.core.jwt import require_permission
from app.core.config import settings
from app.schemas.products import CreateCategoryRequest
from app.utils.helpers import serialize_doc, now_utc
from app.ws import notify_update
from bson import ObjectId
import os
import uuid
import aiofiles

router = APIRouter()


async def _get_product_counts_map(db) -> dict[str, int]:
    """Return a mapping of category_id -> number of associated products."""
    pipeline = [
        {"$match": {"category_id": {"$exists": True, "$ne": None, "$ne": ""}}},
        {"$group": {"_id": "$category_id", "count": {"$sum": 1}}},
    ]
    rows = await db.products.aggregate(pipeline).to_list(length=500)
    return {str(r["_id"]): int(r["count"]) for r in rows}


def _enrich_categories(cats: list[dict], counts: dict[str, int]) -> list[dict]:
    enriched = []
    for c in cats:
        doc = serialize_doc(c)
        doc["product_count"] = counts.get(doc["id"], 0)
        enriched.append(doc)
    return enriched


@router.get("/")
async def list_categories(db=Depends(get_database)):
    cats = await db.categories.find({"is_active": True}).sort("order", 1).to_list(length=100)
    if not cats:
        # Fallback to all categories if none are explicitly marked is_active
        cats = await db.categories.find().sort("order", 1).to_list(length=100)
    counts = await _get_product_counts_map(db)
    return _enrich_categories(cats, counts)


@router.get("/all")
async def list_all_categories(
    current_user=Depends(require_permission("categories", "view")),
    db=Depends(get_database)
):
    cats = await db.categories.find().sort("order", 1).to_list(length=100)
    counts = await _get_product_counts_map(db)
    return _enrich_categories(cats, counts)


@router.post("/upload-image")
async def upload_category_image(
    image: UploadFile = File(...),
    current_user=Depends(require_permission("categories", "create")),
):
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    ext = os.path.splitext(image.filename or "")[1] or ".webp"
    filename = f"cat_{uuid.uuid4()}{ext}"
    filepath = os.path.join(settings.UPLOAD_DIR, filename)
    async with aiofiles.open(filepath, "wb") as f:
        content = await image.read()
        await f.write(content)
    return {"image_url": f"/uploads/{filename}"}


@router.post("/")
async def create_category(
    request: CreateCategoryRequest,
    current_user=Depends(require_permission("categories", "create")),
    db=Depends(get_database)
):
    existing = await db.categories.find_one({"slug": request.slug})
    if existing:
        raise HTTPException(status_code=400, detail="Ce slug existe déjà")
    doc = request.model_dump()
    doc["created_at"] = now_utc()
    result = await db.categories.insert_one(doc)
    doc["_id"] = result.inserted_id
    await notify_update("products")
    serialized = serialize_doc(doc)
    serialized["product_count"] = 0
    return serialized


@router.put("/{cat_id}")
async def update_category(
    cat_id: str,
    request: CreateCategoryRequest,
    current_user=Depends(require_permission("categories", "update")),
    db=Depends(get_database)
):
    if not ObjectId.is_valid(cat_id):
        raise HTTPException(status_code=400, detail="Identifiant catégorie invalide")
    update_data = request.model_dump()
    update_data["updated_at"] = now_utc()
    result = await db.categories.update_one({"_id": ObjectId(cat_id)}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Catégorie introuvable")
    updated = await db.categories.find_one({"_id": ObjectId(cat_id)})
    await notify_update("products")
    serialized = serialize_doc(updated)
    serialized["product_count"] = await db.products.count_documents({"category_id": cat_id})
    return serialized


@router.delete("/{cat_id}")
async def delete_category(
    cat_id: str,
    current_user=Depends(require_permission("categories", "delete")),
    db=Depends(get_database)
):
    if not ObjectId.is_valid(cat_id):
        raise HTTPException(status_code=400, detail="Identifiant catégorie invalide")
    result = await db.categories.delete_one({"_id": ObjectId(cat_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Catégorie introuvable")
    await notify_update("products")
    return {"message": "Catégorie supprimée"}
