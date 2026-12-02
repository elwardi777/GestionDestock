import os
import re
import uuid
from typing import Optional
import aiofiles
from bson import ObjectId
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.core.config import settings
from app.core.jwt import require_permission
from app.database.connection import get_database
from app.schemas.achats import ConfirmReceptionRequest, PurchaseCreateRequest
from app.utils.achats_service import (
    build_procurement_needs,
    compute_purchase_costs,
    confirm_purchase_reception,
    generate_purchase_number,
)
from app.utils.audit import log_action
from app.utils.helpers import now_utc, serialize_doc
from app.ws import notify_update

router = APIRouter()

ALLOWED_INVOICE_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png", ".webp"}


@router.get("/summary")
async def get_achats_summary(
    current_user=Depends(require_permission("achats", "view")),
    db=Depends(get_database),
):
    data = await build_procurement_needs(db)
    return data["summary"]


@router.get("/needs")
async def get_procurement_needs(
    search: Optional[str] = None,
    only_missing: bool = False,
    current_user=Depends(require_permission("achats", "view")),
    db=Depends(get_database),
):
    return await build_procurement_needs(db, search=search, only_missing=only_missing)


@router.post("/upload-invoice")
async def upload_purchase_invoice(
    file: UploadFile = File(...),
    current_user=Depends(require_permission("achats", "create")),
):
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_INVOICE_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Format de facture non supporté (autorisés : PDF, JPG, PNG, WEBP)",
        )

    content = await file.read()
    if len(content) > settings.MAX_UPLOAD_SIZE:
        raise HTTPException(
            status_code=400,
            detail="Le fichier dépasse la taille maximale autorisée (5 Mo)",
        )

    invoice_dir = os.path.join(settings.UPLOAD_DIR, "invoices")
    os.makedirs(invoice_dir, exist_ok=True)
    filename = f"inv_{uuid.uuid4()}{ext}"
    filepath = os.path.join(invoice_dir, filename)

    async with aiofiles.open(filepath, "wb") as out_file:
        await out_file.write(content)

    return {
        "invoice_url": f"/uploads/invoices/{filename}",
        "filename": file.filename or filename,
    }


@router.get("/")
async def list_purchases(
    status: Optional[str] = None,
    supplier_id: Optional[str] = None,
    product_id: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    limit: int = 50,
    current_user=Depends(require_permission("achats", "view")),
    db=Depends(get_database),
):
    query: dict = {}
    if status:
        query["status"] = status
    if supplier_id:
        query["supplier_id"] = supplier_id
    if product_id:
        query["product_id"] = product_id
    if search and search.strip():
        pat = re.escape(search.strip())
        query["$or"] = [
            {"purchase_number": {"$regex": pat, "$options": "i"}},
            {"product_name": {"$regex": pat, "$options": "i"}},
            {"supplier_name": {"$regex": pat, "$options": "i"}},
            {"invoice_number": {"$regex": pat, "$options": "i"}},
        ]

    safe_page = max(1, page)
    safe_limit = min(max(1, limit), 200)
    skip = (safe_page - 1) * safe_limit

    total = await db.purchases.count_documents(query)
    purchases = (
        await db.purchases.find(query)
        .skip(skip)
        .limit(safe_limit)
        .sort("created_at", -1)
        .to_list(length=safe_limit)
    )

    return {
        "total": total,
        "page": safe_page,
        "limit": safe_limit,
        "purchases": [serialize_doc(p) for p in purchases],
    }


@router.get("/{purchase_id}")
async def get_purchase_detail(
    purchase_id: str,
    current_user=Depends(require_permission("achats", "view")),
    db=Depends(get_database),
):
    if not ObjectId.is_valid(purchase_id):
        raise HTTPException(status_code=400, detail="Identifiant d'achat invalide")

    purchase = await db.purchases.find_one({"_id": ObjectId(purchase_id)})
    if not purchase:
        raise HTTPException(status_code=404, detail="Achat introuvable")
    return serialize_doc(purchase)


@router.post("/")
async def create_purchase(
    request: PurchaseCreateRequest,
    current_user=Depends(require_permission("achats", "create")),
    db=Depends(get_database),
):
    """
    Record a procurement purchase with optional expenses.
    IMPORTANT: Does NOT modify product stock; stock increases only on confirmed reception.
    """
    if not ObjectId.is_valid(request.product_id):
        raise HTTPException(status_code=400, detail="Identifiant produit invalide")
    if not ObjectId.is_valid(request.supplier_id):
        raise HTTPException(status_code=400, detail="Identifiant fournisseur invalide")

    product = await db.products.find_one({"_id": ObjectId(request.product_id)})
    if not product:
        raise HTTPException(status_code=404, detail="Produit introuvable")

    supplier = await db.suppliers.find_one({"_id": ObjectId(request.supplier_id)})
    if not supplier:
        raise HTTPException(status_code=404, detail="Fournisseur introuvable")
    if not supplier.get("is_active", True):
        raise HTTPException(status_code=400, detail="Ce fournisseur est désactivé")

    charges = [
        {
            "id": str(uuid.uuid4()),
            "type": c.type.value,
            "amount": round(float(c.amount), 2),
            "description": (c.description or "").strip(),
            "allocable": bool(c.allocable),
        }
        for c in request.charges
    ]

    qty_ordered = round(float(request.quantity_ordered), 4)
    unit_price = round(float(request.unit_price), 2)
    subtotal, total_charges, allocable_charges, total_cost, effective_unit_cost = (
        compute_purchase_costs(qty_ordered, unit_price, charges)
    )

    now = now_utc()
    doc = {
        "purchase_number": generate_purchase_number(),
        "product_id": str(product["_id"]),
        "product_name": product.get("name_fr", ""),
        "unit": (product.get("unit") or "kg").strip() or "kg",
        "image_url": product.get("image_url"),
        "quantity_ordered": qty_ordered,
        "quantity_received": 0.0,
        "quantity_remaining": qty_ordered,
        "unit_price": unit_price,
        "subtotal": subtotal,
        "charges": charges,
        "total_charges": total_charges,
        "allocable_charges": allocable_charges,
        "total_cost": total_cost,
        "effective_unit_cost": effective_unit_cost,
        "supplier_id": str(supplier["_id"]),
        "supplier_name": supplier.get("name", ""),
        "purchase_date": request.purchase_date.strip(),
        "invoice_number": (request.invoice_number or "").strip(),
        "invoice_url": request.invoice_url,
        "notes": (request.notes or "").strip(),
        "linked_need_ids": list(dict.fromkeys(request.linked_need_ids or [])),
        "status": "en_cours",
        "receptions": [],
        "created_by": str(current_user["_id"]),
        "created_by_name": current_user.get("full_name", ""),
        "created_at": now,
        "updated_at": now,
    }

    res = await db.purchases.insert_one(doc)
    doc["_id"] = res.inserted_id
    pid = str(res.inserted_id)

    await log_action(
        db,
        str(current_user["_id"]),
        current_user.get("full_name", ""),
        "CREATE",
        "achats",
        (
            f"Achat enregistré {doc['purchase_number']}: {qty_ordered} {doc['unit']} "
            f"{doc['product_name']} chez {doc['supplier_name']} ({total_cost:.2f} DH)"
        ),
        entity_id=pid,
    )
    await notify_update(
        "achats",
        event="purchase.created",
        entity_id=pid,
        roles=["administrator", "admin", "acheteur"],
    )
    await notify_update(
        "fournisseurs",
        event="supplier.updated",
        entity_id=str(supplier["_id"]),
        roles=["administrator", "admin", "acheteur"],
    )

    return serialize_doc(doc)


@router.post("/{purchase_id}/receive")
async def receive_purchase(
    purchase_id: str,
    request: ConfirmReceptionRequest,
    current_user=Depends(require_permission("achats", "update")),
    db=Depends(get_database),
):
    purchase, movement, needs_updated = await confirm_purchase_reception(
        db=db,
        purchase_id=purchase_id,
        quantity_received=request.quantity_received,
        notes=request.notes or "",
        idempotency_key=request.idempotency_key,
        performer_id=str(current_user["_id"]),
        performer_name=current_user.get("full_name", ""),
    )

    if movement is not None:
        await notify_update(
            "achats",
            event="purchase.received",
            entity_id=purchase_id,
            roles=["administrator", "admin", "acheteur"],
        )
        await notify_update("stock", event="stock.updated")
        await notify_update("products", event="product.updated")
        await notify_update("dashboard", event="dashboard.updated")
        if needs_updated > 0:
            await notify_update("clients", event="need.updated")

    return {
        "purchase": purchase,
        "movement": movement,
        "needs_updated": needs_updated,
        "message": "Réception confirmée et stock mis à jour"
        if movement is not None
        else "Réception déjà enregistrée",
    }


@router.patch("/{purchase_id}/cancel")
async def cancel_purchase(
    purchase_id: str,
    current_user=Depends(require_permission("achats", "update")),
    db=Depends(get_database),
):
    if not ObjectId.is_valid(purchase_id):
        raise HTTPException(status_code=400, detail="Identifiant d'achat invalide")

    oid = ObjectId(purchase_id)
    purchase = await db.purchases.find_one({"_id": oid})
    if not purchase:
        raise HTTPException(status_code=404, detail="Achat introuvable")

    if float(purchase.get("quantity_received", 0) or 0) > 0:
        raise HTTPException(
            status_code=400,
            detail="Impossible d'annuler un achat dont une quantité a déjà été réceptionnée en stock",
        )
    if purchase.get("status") == "annulee":
        return serialize_doc(purchase)

    now = now_utc()
    await db.purchases.update_one(
        {"_id": oid},
        {"$set": {"status": "annulee", "quantity_remaining": 0.0, "updated_at": now}},
    )
    updated = await db.purchases.find_one({"_id": oid})

    await log_action(
        db,
        str(current_user["_id"]),
        current_user.get("full_name", ""),
        "CANCEL",
        "achats",
        f"Annulation achat {purchase['purchase_number']}",
        entity_id=purchase_id,
    )
    await notify_update(
        "achats",
        event="purchase.cancelled",
        entity_id=purchase_id,
        roles=["administrator", "admin", "acheteur"],
    )
    return serialize_doc(updated)


@router.delete("/{purchase_id}")
async def delete_purchase(
    purchase_id: str,
    current_user=Depends(require_permission("achats", "delete")),
    db=Depends(get_database),
):
    if not ObjectId.is_valid(purchase_id):
        raise HTTPException(status_code=400, detail="Identifiant d'achat invalide")

    oid = ObjectId(purchase_id)
    purchase = await db.purchases.find_one({"_id": oid})
    if not purchase:
        raise HTTPException(status_code=404, detail="Achat introuvable")

    if float(purchase.get("quantity_received", 0) or 0) > 0:
        raise HTTPException(
            status_code=400,
            detail="Impossible de supprimer un achat ayant déjà généré une entrée en stock",
        )

    await db.purchases.delete_one({"_id": oid})
    await log_action(
        db,
        str(current_user["_id"]),
        current_user.get("full_name", ""),
        "DELETE",
        "achats",
        f"Suppression achat {purchase['purchase_number']}",
        entity_id=purchase_id,
    )
    await notify_update(
        "achats",
        event="purchase.deleted",
        entity_id=purchase_id,
        roles=["administrator", "admin", "acheteur"],
    )
    return {"message": "Achat supprimé"}
