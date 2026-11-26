import re
from datetime import datetime, timezone
from typing import Optional
from bson import ObjectId
from fastapi import HTTPException
from pymongo import ReturnDocument
from app.utils.audit import log_action


async def deduct_stock_for_delivered_need(
    db,
    client_doc: dict,
    need_item: dict,
    performed_by_id: str,
    performer_name: str,
) -> Optional[dict]:
    """
    Atomically and idempotently deduct product stock when a client need becomes LIVRE.
    Returns the created stock_movement dict, or None if already deducted.
    """
    need_id = need_item.get("id")
    if not need_id:
        raise HTTPException(status_code=400, detail="Identifiant du besoin manquant")

    # Idempotency guard 1: flag on the need item itself
    if need_item.get("stock_deducted"):
        return None

    # Idempotency guard 2: existing stock_movement record for this need_id
    existing_movement = await db.stock_movements.find_one({"need_id": need_id})
    if existing_movement:
        need_item["stock_deducted"] = True
        return None

    qty_to_deduct = float(need_item.get("quantite_kg", 0) or 0)
    if qty_to_deduct <= 0:
        raise HTTPException(status_code=400, detail="La quantité à livrer doit être supérieure à 0")

    product = None
    product_id = need_item.get("product_id")
    if product_id and ObjectId.is_valid(str(product_id)):
        product = await db.products.find_one({"_id": ObjectId(str(product_id))})

    if not product and need_item.get("produit"):
        name_pattern = f"^{re.escape(need_item['produit'].strip())}$"
        product = await db.products.find_one({"name_fr": {"$regex": name_pattern, "$options": "i"}})

    if not product:
        raise HTTPException(
            status_code=404,
            detail=f"Produit introuvable dans l'inventaire : {need_item.get('produit', '')}",
        )

    prod_oid = product["_id"]
    prod_name = product.get("name_fr", need_item.get("produit", ""))
    unit = (product.get("unit") or need_item.get("unit") or "kg").strip() or "kg"
    now = datetime.now(timezone.utc)

    # Atomic conditional deduction: only succeeds if current quantity >= qty_to_deduct
    updated_product = await db.products.find_one_and_update(
        {"_id": prod_oid, "quantity": {"$gte": qty_to_deduct}},
        {"$inc": {"quantity": -qty_to_deduct}, "$set": {"updated_at": now}},
        return_document=ReturnDocument.AFTER,
    )

    if not updated_product:
        fresh = await db.products.find_one({"_id": prod_oid})
        available = float((fresh or product).get("quantity", 0) or 0)
        raise HTTPException(
            status_code=400,
            detail=f"Stock insuffisant pour {prod_name} : disponible {available} {unit}, demandé {qty_to_deduct} {unit}",
        )

    new_qty = float(updated_product.get("quantity", 0) or 0)
    old_qty = round(new_qty + qty_to_deduct, 4)
    new_qty = round(new_qty, 4)

    movement = {
        "product_id": str(prod_oid),
        "product_name": prod_name,
        "type": "out",
        "movement_label": "Sortie",
        "quantity_change": qty_to_deduct,
        "unit": unit,
        "quantity_before": old_qty,
        "quantity_after": new_qty,
        "reason": "Livraison client",
        "client_id": str(client_doc["_id"]),
        "client_name": client_doc.get("name", ""),
        "need_id": need_id,
        "performed_by": performed_by_id,
        "performer_name": performer_name,
        "created_at": now,
    }

    try:
        await db.stock_movements.insert_one(movement)
        await log_action(
            db,
            performed_by_id,
            performer_name,
            "STOCK_OUT_DELIVERY",
            "stock",
            f"Livraison client {client_doc.get('name', '')}: -{qty_to_deduct} {unit} {prod_name} ({old_qty} -> {new_qty})",
            old_value=old_qty,
            new_value=new_qty,
            entity_id=str(prod_oid),
        )
    except Exception:
        # Rollback atomic product deduction if movement/audit insertion fails
        await db.products.update_one(
            {"_id": prod_oid},
            {"$inc": {"quantity": qty_to_deduct}, "$set": {"updated_at": datetime.now(timezone.utc)}},
        )
        raise

    need_item["product_id"] = str(prod_oid)
    need_item["unit"] = unit
    need_item["stock_deducted"] = True
    need_item["stock_deducted_at"] = now
    return movement

