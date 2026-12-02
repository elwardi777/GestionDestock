from datetime import datetime, timezone
import random
import string
import uuid
from typing import Any, Dict, List, Optional, Tuple
from bson import ObjectId
from fastapi import HTTPException
from pymongo import ReturnDocument

from app.utils.audit import log_action
from app.utils.helpers import now_utc, serialize_doc


def generate_purchase_number() -> str:
    """Generate a unique purchase reference number."""
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    suffix = "".join(random.choices(string.ascii_uppercase + string.digits, k=4))
    return f"ACH-{timestamp}-{suffix}"


def compute_purchase_costs(
    quantity_ordered: float,
    unit_price: float,
    charges: List[Dict[str, Any]],
) -> Tuple[float, float, float, float, float]:
    """Return (subtotal, total_charges, allocable_charges, total_cost, effective_unit_cost)."""
    subtotal = round(float(quantity_ordered) * float(unit_price), 2)
    total_charges = round(sum(float(c.get("amount", 0) or 0) for c in charges), 2)
    allocable_charges = round(
        sum(float(c.get("amount", 0) or 0) for c in charges if c.get("allocable", True)),
        2,
    )
    total_cost = round(subtotal + total_charges, 2)
    effective_unit_cost = (
        round((subtotal + allocable_charges) / float(quantity_ordered), 4)
        if quantity_ordered > 0
        else round(float(unit_price), 4)
    )
    return subtotal, total_charges, allocable_charges, total_cost, effective_unit_cost


def _normalize_name(value: Optional[str]) -> str:
    return " ".join((value or "").strip().split()).lower()


async def compute_stock_snapshot(db) -> Dict[str, Any]:
    """
    Compute per-product physical, reserved, and available stock,
    plus pending EN_ATTENTE_ACHAT client needs and open purchase quantities.
    """
    products = await db.products.find({}).to_list(length=2000)
    product_by_id: Dict[str, dict] = {}
    product_by_name: Dict[str, dict] = {}
    for p in products:
        pid = str(p["_id"])
        product_by_id[pid] = p
        norm = _normalize_name(p.get("name_fr"))
        if norm and norm not in product_by_name:
            product_by_name[norm] = p

    reserved_by_pid: Dict[str, float] = {}
    reserved_by_name: Dict[str, float] = {}
    pending_groups: Dict[str, dict] = {}

    clients = await db.clients.find({"needs": {"$exists": True, "$ne": []}}).to_list(length=5000)
    for client in clients:
        client_id = str(client["_id"])
        client_name = client.get("name", "")
        for need in client.get("needs") or []:
            status = (need.get("status") or "EN_ATTENTE_ACHAT").strip().upper()
            qty = float(need.get("quantite_kg", 0) or 0)
            if qty <= 0:
                continue

            raw_pid = str(need.get("product_id")) if need.get("product_id") else None
            matched_product = product_by_id.get(raw_pid) if raw_pid else None
            if not matched_product:
                matched_product = product_by_name.get(_normalize_name(need.get("produit")))

            resolved_pid = str(matched_product["_id"]) if matched_product else raw_pid
            resolved_name = (
                matched_product.get("name_fr")
                if matched_product
                else (need.get("produit") or "Produit")
            )

            # Needs already marked ACHETE (not yet LIVRE / deducted) reserve physical inventory
            if status == "ACHETE" and not need.get("stock_deducted"):
                if resolved_pid:
                    reserved_by_pid[resolved_pid] = round(
                        reserved_by_pid.get(resolved_pid, 0.0) + qty, 4
                    )
                else:
                    nkey = _normalize_name(resolved_name)
                    reserved_by_name[nkey] = round(reserved_by_name.get(nkey, 0.0) + qty, 4)

            if status == "EN_ATTENTE_ACHAT":
                group_key = resolved_pid if resolved_pid else f"name:{_normalize_name(resolved_name)}"
                if group_key not in pending_groups:
                    pending_groups[group_key] = {
                        "key": group_key,
                        "product_id": resolved_pid,
                        "product_name": resolved_name,
                        "unit": (
                            (matched_product.get("unit") if matched_product else None)
                            or need.get("unit")
                            or "kg"
                        ),
                        "image_url": (
                            matched_product.get("image_url")
                            if matched_product
                            else need.get("image_url")
                        ),
                        "last_purchase_price": float(
                            (matched_product.get("purchase_price") if matched_product else 0) or 0
                        ),
                        "total_requested": 0.0,
                        "need_ids": [],
                        "clients": [],
                    }
                group = pending_groups[group_key]
                group["total_requested"] = round(group["total_requested"] + qty, 4)
                if need.get("id"):
                    group["need_ids"].append(need["id"])
                created_at = need.get("created_at")
                group["clients"].append(
                    {
                        "client_id": client_id,
                        "client_name": client_name,
                        "activity_type": client.get("activity_type", ""),
                        "quartier": client.get("quartier", ""),
                        "city": client.get("city", ""),
                        "phone": client.get("phone", ""),
                        "commercial_name": client.get("commercial_name", ""),
                        "need_id": need.get("id"),
                        "quantity": qty,
                        "unit": need.get("unit") or group["unit"],
                        "status": status,
                        "created_at": (
                            created_at.isoformat()
                            if isinstance(created_at, datetime)
                            else created_at
                        ),
                    }
                )

    # Open purchases awaiting full reception
    open_purchases_by_pid: Dict[str, float] = {}
    open_purchases = await db.purchases.find(
        {"status": {"$in": ["en_cours", "partiellement_recue"]}}
    ).to_list(length=2000)
    for po in open_purchases:
        pid = str(po.get("product_id") or "")
        rem = max(
            0.0,
            round(
                float(po.get("quantity_ordered", 0) or 0)
                - float(po.get("quantity_received", 0) or 0),
                4,
            ),
        )
        if pid and rem > 0:
            open_purchases_by_pid[pid] = round(open_purchases_by_pid.get(pid, 0.0) + rem, 4)

    # Compute rupture count across active products using available stock
    out_of_stock_count = 0
    for p in products:
        if not p.get("is_active", True):
            continue
        pid = str(p["_id"])
        phys = float(p.get("quantity", 0) or 0)
        res = float(p.get("reserved_quantity", 0) or 0) + reserved_by_pid.get(pid, 0.0)
        avail = max(0.0, round(phys - res, 4))
        if avail <= 0:
            out_of_stock_count += 1

    return {
        "product_by_id": product_by_id,
        "reserved_by_pid": reserved_by_pid,
        "reserved_by_name": reserved_by_name,
        "pending_groups": pending_groups,
        "open_purchases_by_pid": open_purchases_by_pid,
        "open_purchases_count": len(open_purchases),
        "out_of_stock_count": out_of_stock_count,
    }


async def build_procurement_needs(
    db,
    search: Optional[str] = None,
    only_missing: bool = False,
) -> Dict[str, Any]:
    """Build aggregated procurement needs and the 3 essential dashboard indicators."""
    snap = await compute_stock_snapshot(db)
    product_by_id = snap["product_by_id"]
    reserved_by_pid = snap["reserved_by_pid"]
    reserved_by_name = snap["reserved_by_name"]
    open_purchases_by_pid = snap["open_purchases_by_pid"]

    all_items: List[Dict[str, Any]] = []
    besoins_a_acheter_count = 0
    total_qty_to_purchase = 0.0

    for group in snap["pending_groups"].values():
        pid = group["product_id"]
        product = product_by_id.get(pid) if pid else None

        physical_stock = float(product.get("quantity", 0) or 0) if product else 0.0
        explicit_reserved = float(product.get("reserved_quantity", 0) or 0) if product else 0.0
        need_reserved = (
            reserved_by_pid.get(pid, 0.0)
            if pid
            else reserved_by_name.get(_normalize_name(group["product_name"]), 0.0)
        )
        reserved_stock = round(explicit_reserved + need_reserved, 4)
        available_stock = max(0.0, round(physical_stock - reserved_stock, 4))
        total_requested = round(group["total_requested"], 4)
        to_purchase = max(0.0, round(total_requested - available_stock, 4))
        ordered_pending = open_purchases_by_pid.get(pid, 0.0) if pid else 0.0

        if to_purchase > 0:
            besoins_a_acheter_count += 1
            total_qty_to_purchase = round(total_qty_to_purchase + to_purchase, 4)

        clients_sorted = sorted(
            group["clients"],
            key=lambda c: c.get("created_at") or "",
            reverse=True,
        )

        item = {
            "key": group["key"],
            "product_id": pid,
            "product_name": group["product_name"],
            "unit": group["unit"],
            "image_url": group["image_url"],
            "last_purchase_price": group["last_purchase_price"],
            "total_requested": total_requested,
            "physical_stock": round(physical_stock, 4),
            "reserved_stock": reserved_stock,
            "available_stock": available_stock,
            "to_purchase": to_purchase,
            "ordered_pending": ordered_pending,
            "clients_count": len({c["client_id"] for c in clients_sorted}),
            "needs_count": len(clients_sorted),
            "need_ids": group["need_ids"],
            "clients": clients_sorted,
        }
        all_items.append(item)

    filtered = all_items
    if only_missing:
        filtered = [i for i in filtered if i["to_purchase"] > 0]
    if search and search.strip():
        q = search.strip().lower()
        filtered = [
            i
            for i in filtered
            if q in (i["product_name"] or "").lower()
            or any(q in (c.get("client_name") or "").lower() for c in i["clients"])
        ]

    filtered.sort(key=lambda x: (-x["to_purchase"], -x["total_requested"], (x["product_name"] or "").lower()))

    return {
        "items": filtered,
        "summary": {
            "besoins_a_acheter": besoins_a_acheter_count,
            "produits_en_rupture": snap["out_of_stock_count"],
            "commandes_en_cours": snap["open_purchases_count"],
            "total_qty_to_purchase": total_qty_to_purchase,
        },
    }


async def _allocate_covered_needs_after_reception(
    db,
    product_id: str,
    purchase_id: str,
    linked_need_ids: List[str],
    now: datetime,
) -> int:
    """
    Transition covered EN_ATTENTE_ACHAT client needs to ACHETE once stock is physically received,
    bounded by actual available stock so we never over-allocate inventory.
    """
    product = await db.products.find_one({"_id": ObjectId(product_id)})
    if not product:
        return 0

    physical_stock = float(product.get("quantity", 0) or 0)
    explicit_reserved = float(product.get("reserved_quantity", 0) or 0)

    # Calculate already-reserved needs for this product
    clients = await db.clients.find({"needs": {"$exists": True, "$ne": []}}).to_list(length=5000)
    already_reserved_needs = 0.0
    candidate_needs: List[Tuple[dict, dict, int]] = []  # (client_doc, need_item, priority)

    linked_set = set(linked_need_ids or [])
    for client in clients:
        for need in client.get("needs") or []:
            if str(need.get("product_id") or "") != product_id:
                continue
            status = (need.get("status") or "EN_ATTENTE_ACHAT").strip().upper()
            qty = float(need.get("quantite_kg", 0) or 0)
            if status == "ACHETE" and not need.get("stock_deducted"):
                already_reserved_needs += qty
            elif status == "EN_ATTENTE_ACHAT" and qty > 0:
                priority = 0 if need.get("id") in linked_set else 1
                candidate_needs.append((client, need, priority))

    available_pool = max(0.0, round(physical_stock - explicit_reserved - already_reserved_needs, 4))
    if available_pool <= 0 or not candidate_needs:
        return 0

    candidate_needs.sort(
        key=lambda entry: (
            entry[2],
            entry[1].get("created_at").isoformat()
            if isinstance(entry[1].get("created_at"), datetime)
            else str(entry[1].get("created_at") or ""),
        )
    )

    updated_clients: Dict[str, dict] = {}
    transitioned = 0
    for client, need, _ in candidate_needs:
        qty = float(need.get("quantite_kg", 0) or 0)
        if qty <= available_pool + 1e-6:
            need["status"] = "ACHETE"
            need["purchase_id"] = purchase_id
            need["updated_at"] = now
            available_pool = max(0.0, round(available_pool - qty, 4))
            updated_clients[str(client["_id"])] = client
            transitioned += 1

    for cid, client in updated_clients.items():
        await db.clients.update_one(
            {"_id": ObjectId(cid)},
            {"$set": {"needs": client["needs"], "updated_at": now}},
        )

    return transitioned


async def confirm_purchase_reception(
    db,
    purchase_id: str,
    quantity_received: float,
    notes: str,
    idempotency_key: Optional[str],
    performer_id: str,
    performer_name: str,
) -> Tuple[dict, Optional[dict], int]:
    """
    Atomically record merchandise reception (full or partial), update product stock once,
    insert stock_movement, and transition covered needs to ACHETE.
    """
    if not ObjectId.is_valid(purchase_id):
        raise HTTPException(status_code=400, detail="Identifiant d'achat invalide")

    purchase_oid = ObjectId(purchase_id)
    purchase = await db.purchases.find_one({"_id": purchase_oid})
    if not purchase:
        raise HTTPException(status_code=404, detail="Achat introuvable")

    # Idempotency check before mutating anything
    if idempotency_key:
        for rec in purchase.get("receptions") or []:
            if rec.get("idempotency_key") == idempotency_key:
                return serialize_doc(purchase), None, 0

    current_status = (purchase.get("status") or "en_cours").strip().lower()
    if current_status == "annulee":
        raise HTTPException(status_code=400, detail="Impossible de réceptionner un achat annulé")
    if current_status == "recue":
        raise HTTPException(status_code=400, detail="Cet achat a déjà été entièrement reçu")

    qty_ordered = float(purchase.get("quantity_ordered", 0) or 0)
    already_received = float(purchase.get("quantity_received", 0) or 0)
    remaining = round(qty_ordered - already_received, 4)
    if remaining <= 0:
        raise HTTPException(status_code=400, detail="Aucune quantité restante à réceptionner")

    qty_to_receive = round(float(quantity_received), 4)
    if qty_to_receive <= 0:
        raise HTTPException(status_code=400, detail="La quantité reçue doit être supérieure à 0")
    if qty_to_receive > remaining + 1e-6:
        raise HTTPException(
            status_code=400,
            detail=f"La quantité reçue ({qty_to_receive}) dépasse le reste à recevoir ({remaining})",
        )
    qty_to_receive = min(qty_to_receive, remaining)

    product_id = str(purchase.get("product_id") or "")
    if not ObjectId.is_valid(product_id):
        raise HTTPException(status_code=400, detail="Produit associé invalide")
    product_oid = ObjectId(product_id)

    product = await db.products.find_one({"_id": product_oid})
    if not product:
        raise HTTPException(status_code=404, detail="Produit introuvable dans l'inventaire")

    now = now_utc()
    reception_id = str(uuid.uuid4())
    new_received = round(already_received + qty_to_receive, 4)
    new_remaining = max(0.0, round(qty_ordered - new_received, 4))
    new_status = "recue" if new_remaining <= 1e-6 else "partiellement_recue"
    if new_status == "recue":
        new_remaining = 0.0

    effective_unit_cost = float(
        purchase.get("effective_unit_cost") or purchase.get("unit_price") or 0
    )

    reception_entry = {
        "id": reception_id,
        "idempotency_key": idempotency_key,
        "quantity_received": qty_to_receive,
        "notes": (notes or "").strip(),
        "received_by": performer_id,
        "received_by_name": performer_name,
        "received_at": now,
    }

    filter_query: Dict[str, Any] = {
        "_id": purchase_oid,
        "status": {"$in": ["en_cours", "partiellement_recue"]},
        "$expr": {
            "$gte": [
                {"$subtract": ["$quantity_ordered", "$quantity_received"]},
                qty_to_receive - 1e-6,
            ]
        },
    }
    if idempotency_key:
        filter_query["receptions.idempotency_key"] = {"$ne": idempotency_key}

    updated_purchase = await db.purchases.find_one_and_update(
        filter_query,
        {
            "$inc": {"quantity_received": qty_to_receive},
            "$set": {
                "quantity_remaining": new_remaining,
                "status": new_status,
                "updated_at": now,
            },
            "$push": {"receptions": reception_entry},
        },
        return_document=ReturnDocument.AFTER,
    )

    if not updated_purchase:
        fresh = await db.purchases.find_one({"_id": purchase_oid})
        if fresh and idempotency_key:
            for rec in fresh.get("receptions") or []:
                if rec.get("idempotency_key") == idempotency_key:
                    return serialize_doc(fresh), None, 0
        raise HTTPException(
            status_code=409,
            detail="Conflit de réception : la quantité restante a changé. Veuillez actualiser.",
        )

    # Atomically update physical stock & unit purchase cost only after purchase lock succeeded
    product_set: Dict[str, Any] = {"updated_at": now}
    if effective_unit_cost > 0 and effective_unit_cost != float(product.get("purchase_price", 0) or 0):
        price_history = list(product.get("price_history") or [])
        price_history.append(
            {
                "purchase_price": product.get("purchase_price"),
                "selling_price": product.get("selling_price"),
                "changed_at": now.isoformat(),
                "changed_by": performer_id,
                "source": f"achat:{purchase['purchase_number']}",
            }
        )
        product_set["purchase_price"] = round(effective_unit_cost, 2)
        product_set["price_history"] = price_history[-10:]

    try:
        updated_product = await db.products.find_one_and_update(
            {"_id": product_oid},
            {"$inc": {"quantity": qty_to_receive}, "$set": product_set},
            return_document=ReturnDocument.AFTER,
        )
        if not updated_product:
            raise HTTPException(status_code=404, detail="Produit introuvable lors de la mise à jour du stock")

        new_qty = round(float(updated_product.get("quantity", 0) or 0), 4)
        old_qty = round(new_qty - qty_to_receive, 4)
        unit = (product.get("unit") or purchase.get("unit") or "kg").strip() or "kg"

        movement = {
            "product_id": product_id,
            "product_name": product.get("name_fr", purchase.get("product_name", "")),
            "type": "in",
            "movement_label": "Entrée",
            "quantity_change": qty_to_receive,
            "unit": unit,
            "quantity_before": old_qty,
            "quantity_after": new_qty,
            "reason": f"Réception achat {purchase['purchase_number']} ({purchase.get('supplier_name', '')})",
            "unit_cost": effective_unit_cost,
            "purchase_id": purchase_id,
            "purchase_number": purchase["purchase_number"],
            "purchase_reception_id": reception_id,
            "supplier_id": purchase.get("supplier_id"),
            "supplier_name": purchase.get("supplier_name"),
            "performed_by": performer_id,
            "performer_name": performer_name,
            "created_at": now,
        }
        mv_res = await db.stock_movements.insert_one(movement)
        movement["_id"] = mv_res.inserted_id

        # Enrich reception entry with stock before/after & movement id
        await db.purchases.update_one(
            {"_id": purchase_oid, "receptions.id": reception_id},
            {
                "$set": {
                    "receptions.$.stock_before": old_qty,
                    "receptions.$.stock_after": new_qty,
                    "receptions.$.stock_movement_id": str(mv_res.inserted_id),
                }
            },
        )
    except Exception:
        # Roll back purchase and product if stock movement creation failed
        await db.purchases.update_one(
            {"_id": purchase_oid},
            {
                "$inc": {"quantity_received": -qty_to_receive},
                "$set": {
                    "quantity_remaining": remaining,
                    "status": current_status,
                    "updated_at": now_utc(),
                },
                "$pull": {"receptions": {"id": reception_id}},
            },
        )
        await db.products.update_one(
            {"_id": product_oid},
            {"$inc": {"quantity": -qty_to_receive}, "$set": {"updated_at": now_utc()}},
        )
        raise

    await log_action(
        db,
        performer_id,
        performer_name,
        "ACHAT_RECEPTION",
        "achats",
        f"Réception {purchase['purchase_number']}: +{qty_to_receive} {unit} {product.get('name_fr', '')} ({old_qty} -> {new_qty})",
        old_value=old_qty,
        new_value=new_qty,
        entity_id=purchase_id,
    )
    await log_action(
        db,
        performer_id,
        performer_name,
        "STOCK_IN_PURCHASE",
        "stock",
        f"Entrée stock réception {purchase['purchase_number']}: +{qty_to_receive} {unit} {product.get('name_fr', '')} ({old_qty} -> {new_qty})",
        old_value=old_qty,
        new_value=new_qty,
        entity_id=product_id,
    )

    needs_updated = await _allocate_covered_needs_after_reception(
        db,
        product_id=product_id,
        purchase_id=purchase_id,
        linked_need_ids=purchase.get("linked_need_ids") or [],
        now=now,
    )

    final_purchase = await db.purchases.find_one({"_id": purchase_oid})
    return serialize_doc(final_purchase), serialize_doc(movement), needs_updated
