from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from app.database.connection import get_database
from app.core.jwt import get_current_user, get_current_user_optional, require_permission
from app.utils.helpers import serialize_doc, now_utc
from app.utils.audit import log_action
from app.core.config import settings
from app.ws import notify_update
from bson import ObjectId
from typing import List, Optional
import json, os, uuid, aiofiles

router = APIRouter()

ALLOWED_IMAGE_EXTS = {'.jpg', '.jpeg', '.png', '.webp'}


async def _save_product_image(file: UploadFile) -> str:
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        raise HTTPException(
            status_code=400,
            detail="Format d'image non supporté. Utilisez JPG, JPEG, PNG ou WEBP.",
        )
    content = await file.read()
    if len(content) > settings.MAX_UPLOAD_SIZE:
        raise HTTPException(
            status_code=400,
            detail="L'image dépasse la taille maximale autorisée (5 Mo).",
        )
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    filename = f"{uuid.uuid4()}{ext}"
    filepath = os.path.join(settings.UPLOAD_DIR, filename)
    async with aiofiles.open(filepath, "wb") as f:
        await f.write(content)
    return f"/uploads/{filename}"


def _delete_local_upload(url: Optional[str]) -> None:
    if not url or not url.startswith("/uploads/"):
        return
    filename = url.replace("/uploads/", "", 1)
    if "/" in filename or "\\" in filename or ".." in filename:
        return
    filepath = os.path.join(settings.UPLOAD_DIR, filename)
    try:
        if os.path.isfile(filepath):
            os.remove(filepath)
    except OSError:
        pass


def _normalize_product_images(doc: dict) -> dict:
    imgs = doc.get("images")
    if isinstance(imgs, list) and len(imgs) > 0:
        primary = next((i for i in imgs if i.get("isPrimary")), imgs[0])
        if primary and primary.get("url"):
            doc["image_url"] = primary["url"]
    elif doc.get("image_url"):
        doc["images"] = [{"url": doc["image_url"], "isPrimary": True, "order": 0}]
    else:
        doc["images"] = []
    return doc


async def _build_gallery(
    gallery_meta: Optional[str],
    images: Optional[List[UploadFile]],
    single_image: Optional[UploadFile],
    existing_images: Optional[list] = None,
):
    uploaded_urls: List[str] = []
    if images:
        for f in images:
            if f and f.filename:
                uploaded_urls.append(await _save_product_image(f))

    if gallery_meta:
        try:
            meta_items = json.loads(gallery_meta)
        except Exception:
            raise HTTPException(status_code=400, detail="Métadonnées de galerie invalides")

        result = []
        for idx, item in enumerate(meta_items):
            url = item.get("url")
            upload_idx = item.get("uploadIndex")
            if upload_idx is not None and 0 <= int(upload_idx) < len(uploaded_urls):
                url = uploaded_urls[int(upload_idx)]
            if url:
                result.append({
                    "url": url,
                    "isPrimary": bool(item.get("isPrimary", False)),
                    "order": int(item.get("order", idx)),
                })

        result.sort(key=lambda x: x["order"])
        for i, img in enumerate(result):
            img["order"] = i

        if result:
            has_primary = any(img["isPrimary"] for img in result)
            if not has_primary:
                result[0]["isPrimary"] = True
            else:
                found = False
                for img in result:
                    if img["isPrimary"] and not found:
                        found = True
                    elif img["isPrimary"]:
                        img["isPrimary"] = False
        return result

    # Fallback: no gallery_meta provided
    if uploaded_urls:
        return [
            {"url": u, "isPrimary": i == 0, "order": i}
            for i, u in enumerate(uploaded_urls)
        ]

    if single_image and single_image.filename:
        url = await _save_product_image(single_image)
        return [{"url": url, "isPrimary": True, "order": 0}]

    return existing_images if existing_images is not None else []


def get_stock_status(quantity: float, threshold: float) -> str:
    if quantity <= 0:
        return "rupture"
    elif quantity <= threshold:
        return "faible"
    return "en_stock"


def _can_view_purchase_price(current_user: Optional[dict]) -> bool:
    if not current_user:
        return False
    role = (current_user.get("role") or "").lower().strip()
    if role in ("administrator", "admin", "acheteur", "gestionnaire"):
        return True
    perms = current_user.get("permissions") or {}
    return bool((perms.get("achats") or {}).get("view") or (perms.get("products") or {}).get("update"))


@router.get("/")
async def list_products(
    category_id: Optional[str] = None,
    search: Optional[str] = None,
    status: Optional[str] = None,
    is_visible: Optional[bool] = None,
    page: int = 1,
    limit: int = 20,
    current_user=Depends(get_current_user_optional),
    db=Depends(get_database)
):
    query = {}
    if category_id:
        query["category_id"] = category_id
    if search:
        query["$or"] = [
            {"name_fr": {"$regex": search, "$options": "i"}},
            {"name_ar": {"$regex": search, "$options": "i"}},
        ]
    if is_visible is not None:
        query["is_visible"] = is_visible
    if status == "en_stock":
        query["quantity"] = {"$gt": 0}
    elif status == "rupture":
        query["quantity"] = {"$lte": 0}
    elif status == "faible":
        query["$expr"] = {"$and": [{"$gt": ["$quantity", 0]}, {"$lte": ["$quantity", "$stock_threshold"]}]}
    
    skip = (page - 1) * limit
    total = await db.products.count_documents(query)
    products = await db.products.find(query).skip(skip).limit(limit).sort("created_at", -1).to_list(length=limit)
    
    show_purchase_price = _can_view_purchase_price(current_user)
    result = []
    for p in products:
        p_dict = _normalize_product_images(serialize_doc(p))
        if not show_purchase_price:
            p_dict.pop("purchase_price", None)
        p_dict["unit"] = "kg"
        p_dict["kg_per_unit"] = float(p.get("kg_per_unit") or 0)
        p_dict["quantity_kg"] = float(p.get("quantity", 0) or 0)
        p_dict["quantity_caisse"] = (p_dict["quantity_kg"] / p_dict["kg_per_unit"]) if p_dict["kg_per_unit"] > 0 else None
        p_dict["stock_status"] = get_stock_status(p.get("quantity", 0), p.get("stock_threshold", 5))
        if p.get("category_id"):
            try:
                cat = await db.categories.find_one({"_id": ObjectId(p["category_id"])})
                p_dict["category_name"] = cat["name"] if cat else ""
            except Exception:
                p_dict["category_name"] = ""
        result.append(p_dict)
    
    return {"total": total, "page": page, "limit": limit, "products": result}


@router.get("/public")
async def list_public_products(
    category_id: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    limit: int = 20,
    db=Depends(get_database)
):
    query = {"is_visible": True, "is_active": True, "quantity": {"$gt": 0}}
    if category_id:
        # Support filtering by slug or id
        cat = await db.categories.find_one({"slug": category_id})
        if cat:
            query["category_id"] = str(cat["_id"])
        else:
            query["category_id"] = category_id
    if search:
        query["$or"] = [
            {"name_fr": {"$regex": search, "$options": "i"}},
            {"name_ar": {"$regex": search, "$options": "i"}},
        ]
    total = await db.products.count_documents(query)
    cursor = db.products.find(query)
    if limit > 0:
        skip = (page - 1) * limit
        products = await cursor.skip(skip).limit(limit).to_list(length=limit)
    else:
        products = await cursor.to_list(length=None)
    result = []
    for p in products:
        p_dict = _normalize_product_images(serialize_doc(p))
        p_dict.pop("purchase_price", None)
        p_dict["unit"] = "kg"
        p_dict["kg_per_unit"] = float(p.get("kg_per_unit") or 0)
        p_dict["quantity_kg"] = float(p.get("quantity", 0) or 0)
        p_dict["quantity_caisse"] = (p_dict["quantity_kg"] / p_dict["kg_per_unit"]) if p_dict["kg_per_unit"] > 0 else None
        p_dict["stock_status"] = get_stock_status(p.get("quantity", 0), p.get("stock_threshold", 5))
        result.append(p_dict)
    return {"total": total, "page": page, "limit": limit, "products": result}


@router.get("/{product_id}")
async def get_product(
    product_id: str,
    current_user=Depends(get_current_user_optional),
    db=Depends(get_database)
):
    product = None
    if ObjectId.is_valid(product_id):
        product = await db.products.find_one({"_id": ObjectId(product_id)})
    if not product:
        product = await db.products.find_one({"slug": product_id})
    if not product:
        raise HTTPException(status_code=404, detail="Produit introuvable")
    p_dict = _normalize_product_images(serialize_doc(product))
    if not _can_view_purchase_price(current_user):
        p_dict.pop("purchase_price", None)
    p_dict["unit"] = "kg"
    p_dict["kg_per_unit"] = float(product.get("kg_per_unit") or 0)
    p_dict["quantity_kg"] = float(product.get("quantity", 0) or 0)
    p_dict["quantity_caisse"] = (p_dict["quantity_kg"] / p_dict["kg_per_unit"]) if p_dict["kg_per_unit"] > 0 else None
    p_dict["stock_status"] = get_stock_status(product.get("quantity", 0), product.get("stock_threshold", 5))
    if product.get("category_id"):
        try:
            cat = await db.categories.find_one({"_id": ObjectId(product["category_id"])})
            if cat:
                p_dict["category_name"] = cat.get("name", "")
                p_dict["category_slug"] = cat.get("slug", "")
        except Exception:
            pass
    return p_dict


@router.post("/")
async def create_product(
    name_fr: str = Form(...),
    name_ar: str = Form(""),
    description: str = Form(""),
    category_id: str = Form(...),
    purchase_price: float = Form(...),
    selling_price: float = Form(...),
    unit: str = Form("kg"),
    kg_per_unit: Optional[float] = Form(None),
    quantity: float = Form(0),
    stock_threshold: float = Form(5),
    is_active: bool = Form(True),
    is_visible: bool = Form(True),
    image: Optional[UploadFile] = File(None),
    images: Optional[List[UploadFile]] = File(None),
    gallery_meta: Optional[str] = Form(None),
    current_user=Depends(require_permission("products", "create")),
    db=Depends(get_database)
):
    gallery = await _build_gallery(gallery_meta, images, image)
    primary = next((i for i in gallery if i.get("isPrimary")), gallery[0] if gallery else None)
    image_url = primary["url"] if primary else None

    doc = {
        "name_fr": name_fr,
        "name_ar": name_ar,
        "description": description,
        "category_id": category_id,
        "purchase_price": purchase_price,
        "selling_price": selling_price,
        # Canonical stock unit is always kg. Caisse is only a conversion unit.
        "unit": "kg",
        "kg_per_unit": float(kg_per_unit) if kg_per_unit and kg_per_unit > 0 else None,
        "quantity": quantity,
        "stock_threshold": stock_threshold,
        "is_active": is_active,
        "is_visible": is_visible,
        "image_url": image_url,
        "images": gallery,
        "created_by": str(current_user["_id"]),
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    result = await db.products.insert_one(doc)
    doc["_id"] = result.inserted_id
    
    await log_action(db, str(current_user["_id"]), current_user["full_name"],
                     "CREATE", "products", f"Création du produit: {name_fr}", entity_id=str(result.inserted_id))

    await notify_update("products")
    await notify_update("stock")

    return serialize_doc(doc)


@router.put("/{product_id}")
async def update_product(
    product_id: str,
    name_fr: Optional[str] = Form(None),
    name_ar: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    category_id: Optional[str] = Form(None),
    purchase_price: Optional[float] = Form(None),
    selling_price: Optional[float] = Form(None),
    unit: Optional[str] = Form(None),
    kg_per_unit: Optional[float] = Form(None),
    quantity: Optional[float] = Form(None),
    stock_threshold: Optional[float] = Form(None),
    is_active: Optional[bool] = Form(None),
    is_visible: Optional[bool] = Form(None),
    image: Optional[UploadFile] = File(None),
    images: Optional[List[UploadFile]] = File(None),
    gallery_meta: Optional[str] = Form(None),
    current_user=Depends(require_permission("products", "update")),
    db=Depends(get_database)
):
    if not ObjectId.is_valid(product_id):
        raise HTTPException(status_code=400, detail="Identifiant produit invalide")
    product = await db.products.find_one({"_id": ObjectId(product_id)})
    if not product:
        raise HTTPException(status_code=404, detail="Produit introuvable")
    
    update_data = {}
    for field in ["name_fr", "name_ar", "description", "category_id", "purchase_price", "selling_price", "quantity", "stock_threshold", "is_active", "is_visible"]:
        val = locals().get(field)
        if val is not None:
            update_data[field] = val
    
    if gallery_meta is not None or (images and any(f.filename for f in images)) or (image and image.filename):
        old_urls = {img.get("url") for img in (product.get("images") or []) if img.get("url")}
        if product.get("image_url"):
            old_urls.add(product["image_url"])

        existing_imgs = product.get("images") or (
            [{"url": product["image_url"], "isPrimary": True, "order": 0}]
            if product.get("image_url")
            else []
        )
        new_gallery = await _build_gallery(gallery_meta, images, image, existing_imgs)
        primary = next((i for i in new_gallery if i.get("isPrimary")), new_gallery[0] if new_gallery else None)
        update_data["images"] = new_gallery
        update_data["image_url"] = primary["url"] if primary else None

        new_urls = {img.get("url") for img in new_gallery if img.get("url")}
        for removed_url in old_urls - new_urls:
            _delete_local_upload(removed_url)
    
    if kg_per_unit is not None:
        if kg_per_unit < 0:
            raise HTTPException(status_code=400, detail="Le poids par caisse doit être positif")
        update_data["kg_per_unit"] = float(kg_per_unit) if kg_per_unit > 0 else None
    # All product stock quantities are maintained in kg.
    update_data["unit"] = "kg"

    if "selling_price" in update_data or "purchase_price" in update_data:
        price_history = product.get("price_history", [])
        price_history.append({
            "purchase_price": product.get("purchase_price"),
            "selling_price": product.get("selling_price"),
            "changed_at": now_utc().isoformat(),
            "changed_by": str(current_user["_id"]),
        })
        update_data["price_history"] = price_history[-10:]
    
    update_data["updated_at"] = now_utc()
    await db.products.update_one({"_id": ObjectId(product_id)}, {"$set": update_data})
    
    await log_action(db, str(current_user["_id"]), current_user["full_name"],
                     "UPDATE", "products", f"Modification: {product['name_fr']}", entity_id=product_id)

    await notify_update("products")
    await notify_update("stock")

    updated = await db.products.find_one({"_id": ObjectId(product_id)})
    return _normalize_product_images(serialize_doc(updated))


@router.delete("/{product_id}")
async def delete_product(
    product_id: str,
    current_user=Depends(require_permission("products", "delete")),
    db=Depends(get_database)
):
    if not ObjectId.is_valid(product_id):
        raise HTTPException(status_code=400, detail="Identifiant produit invalide")
    product = await db.products.find_one({"_id": ObjectId(product_id)})
    if not product:
        raise HTTPException(status_code=404, detail="Produit introuvable")
    await db.products.delete_one({"_id": ObjectId(product_id)})
    await log_action(db, str(current_user["_id"]), current_user["full_name"],
                     "DELETE", "products", f"Suppression: {product['name_fr']}", entity_id=product_id)
    await notify_update("products")
    await notify_update("stock")
    return {"message": "Produit supprimé"}


@router.patch("/{product_id}/toggle-visibility")
async def toggle_visibility(
    product_id: str,
    current_user=Depends(require_permission("products", "update")),
    db=Depends(get_database)
):
    if not ObjectId.is_valid(product_id):
        raise HTTPException(status_code=400, detail="Identifiant produit invalide")
    product = await db.products.find_one({"_id": ObjectId(product_id)})
    if not product:
        raise HTTPException(status_code=404, detail="Produit introuvable")
    new_visibility = not product.get("is_visible", True)
    await db.products.update_one({"_id": ObjectId(product_id)}, {"$set": {"is_visible": new_visibility, "updated_at": now_utc()}})
    await notify_update("products")
    await notify_update("stock")
    return {"is_visible": new_visibility}

