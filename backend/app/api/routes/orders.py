from fastapi import APIRouter, Depends, HTTPException
from app.database.connection import get_database
from app.core.jwt import get_current_user, require_permission
from app.schemas.orders import CreateOrderRequest, UpdateOrderStatusRequest, AssignDeliveryRequest
from app.utils.helpers import serialize_doc, now_utc, generate_order_number
from app.utils.audit import log_action
from app.api.routes.notifications import create_notification
from app.ws import notify_update
from bson import ObjectId
from typing import Optional

router = APIRouter()


@router.post("/")
async def create_order(
    request: CreateOrderRequest,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    if not request.items:
        raise HTTPException(status_code=400, detail="La commande doit contenir au moins un produit")

    items = []
    total = 0
    
    for item in request.items:
        if not ObjectId.is_valid(item.product_id):
            raise HTTPException(status_code=400, detail=f"Identifiant produit invalide: {item.product_id}")
        product = await db.products.find_one({"_id": ObjectId(item.product_id)})
        if not product:
            raise HTTPException(status_code=404, detail=f"Produit introuvable: {item.product_id}")
        if not product.get("is_active") or not product.get("is_visible"):
            raise HTTPException(status_code=400, detail=f"Produit non disponible: {product['name_fr']}")
        if product.get("quantity", 0) < item.quantity:
            raise HTTPException(status_code=400, detail=f"Stock insuffisant pour {product['name_fr']}")
        
        line_total = product["selling_price"] * item.quantity
        total += line_total
        items.append({
            "product_id": item.product_id,
            "product_name": product["name_fr"],
            "unit": product.get("unit", "kg"),
            "quantity": item.quantity,
            "unit_price": product["selling_price"],
            "line_total": line_total,
            "image_url": product.get("image_url"),
        })
    
    app_settings = await db.settings.find_one({"key": "app_settings"})
    min_order_amount = float(app_settings.get("min_order_amount", 50) if app_settings else 50)
    threshold = float(app_settings.get("free_delivery_threshold", 200) if app_settings else 200)
    fee = float(app_settings.get("delivery_fee", 15) if app_settings else 15)

    subtotal = round(total, 2)
    if min_order_amount > 0 and subtotal < min_order_amount:
        raise HTTPException(
            status_code=400,
            detail=f"Le montant minimum de commande est de {min_order_amount:.2f} DH"
        )

    delivery_fee = 0.0 if (threshold > 0 and subtotal >= threshold) else round(fee, 2)
    grand_total = round(subtotal + delivery_fee, 2)

    order_doc = {
        "order_number": generate_order_number(),
        "customer_id": str(current_user["_id"]),
        "customer_name": current_user["full_name"],
        "customer_phone": request.delivery_phone,
        "items": items,
        "subtotal": subtotal,
        "delivery_fee": delivery_fee,
        "applied_free_delivery_threshold": threshold,
        "applied_min_order_amount": min_order_amount,
        "total": grand_total,
        "delivery_address": request.delivery_address,
        "delivery_city": request.delivery_city,
        "delivery_time_slot": request.delivery_time_slot,
        "payment_method": request.payment_method,
        "notes": request.notes,
        "status": "en_attente",
        "livreur_id": None,
        "livreur_name": None,
        "status_history": [{"status": "en_attente", "timestamp": now_utc().isoformat(), "note": "Commande créée"}],
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    
    deducted_items = []
    for item in request.items:
        res = await db.products.update_one(
            {"_id": ObjectId(item.product_id), "quantity": {"$gte": item.quantity}},
            {"$inc": {"quantity": -item.quantity}, "$set": {"updated_at": now_utc()}}
        )
        if res.matched_count == 0:
            for prev in deducted_items:
                await db.products.update_one(
                    {"_id": ObjectId(prev.product_id)},
                    {"$inc": {"quantity": prev.quantity}, "$set": {"updated_at": now_utc()}}
                )
            raise HTTPException(status_code=400, detail="Stock insuffisant pour finaliser la commande")
        deducted_items.append(item)
    
    result = await db.orders.insert_one(order_doc)
    order_doc["_id"] = result.inserted_id
    oid = str(result.inserted_id)

    staff_users = await db.users.find(
        {"role": {"$in": ["administrator", "admin", "gestionnaire"]}, "is_active": True},
        {"_id": 1},
    ).to_list(length=50)
    for su in staff_users:
        await create_notification(
            db,
            str(su["_id"]),
            "Nouvelle commande",
            f"Commande {order_doc['order_number']} ({grand_total} DH) créée par {current_user['full_name']}.",
            notif_type="info",
            entity_id=oid,
        )

    await notify_update(
        "orders",
        event="order.created",
        entity_id=oid,
        target_user_ids=[str(current_user["_id"])],
        roles=["administrator", "admin", "gestionnaire"],
    )
    await notify_update("stock", event="stock.updated")
    await notify_update("livraisons", event="delivery.updated", entity_id=oid, roles=["administrator", "admin", "gestionnaire"])
    await notify_update("dashboard", event="dashboard.updated", roles=["administrator", "admin", "gestionnaire"])
    return serialize_doc(order_doc)


@router.get("/")
async def list_orders(
    status: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    limit: int = 20,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    role = current_user.get("role")
    query = {}
    
    if role == "client":
        query["customer_id"] = str(current_user["_id"])
    elif role == "livreur":
        query["livreur_id"] = str(current_user["_id"])
    
    if status:
        query["status"] = status
    if search:
        query["$or"] = [
            {"order_number": {"$regex": search, "$options": "i"}},
            {"customer_name": {"$regex": search, "$options": "i"}},
        ]
    
    skip = (page - 1) * limit
    total = await db.orders.count_documents(query)
    orders = await db.orders.find(query).skip(skip).limit(limit).sort("created_at", -1).to_list(length=limit)
    
    return {"total": total, "page": page, "limit": limit, "orders": [serialize_doc(o) for o in orders]}


@router.get("/my-stats")
async def get_my_order_stats(
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    customer_id = str(current_user["_id"])
    orders = await db.orders.find(
        {"customer_id": customer_id},
        {"status": 1, "total": 1}
    ).to_list(length=5000)

    total = len(orders)
    delivered = sum(1 for o in orders if o.get("status") == "livree")
    cancelled_statuses = {"annulee", "rejetee", "non_livree"}
    in_progress = sum(
        1 for o in orders
        if o.get("status") not in (cancelled_statuses | {"livree"})
    )
    total_spent = round(
        sum(float(o.get("total") or 0) for o in orders if o.get("status") not in cancelled_statuses),
        2
    )
    return {
        "total": total,
        "delivered": delivered,
        "inProgress": in_progress,
        "totalSpent": total_spent,
    }


@router.get("/{order_id}")
async def get_order(order_id: str, current_user=Depends(get_current_user), db=Depends(get_database)):
    if not ObjectId.is_valid(order_id):
        raise HTTPException(status_code=400, detail="Identifiant commande invalide")
    order = await db.orders.find_one({"_id": ObjectId(order_id)})
    if not order:
        raise HTTPException(status_code=404, detail="Commande introuvable")
    role = current_user.get("role")
    if role == "client" and order.get("customer_id") != str(current_user["_id"]):
        raise HTTPException(status_code=403, detail="Accès refusé")
    if role == "livreur" and order.get("livreur_id") != str(current_user["_id"]):
        raise HTTPException(status_code=403, detail="Accès refusé")
    return serialize_doc(order)


@router.patch("/{order_id}/status")
async def update_order_status(
    order_id: str,
    request: UpdateOrderStatusRequest,
    current_user=Depends(get_current_user),
    db=Depends(get_database)
):
    if not ObjectId.is_valid(order_id):
        raise HTTPException(status_code=400, detail="Identifiant commande invalide")
    order = await db.orders.find_one({"_id": ObjectId(order_id)})
    if not order:
        raise HTTPException(status_code=404, detail="Commande introuvable")
    
    role = current_user.get("role")
    if role == "client":
        if order.get("customer_id") != str(current_user["_id"]):
            raise HTTPException(status_code=403, detail="Accès refusé")
        if request.status != "annulee" or order.get("status") != "en_attente":
            raise HTTPException(status_code=403, detail="Action non autorisée sur cette commande")
    elif role == "livreur" and order.get("livreur_id") != str(current_user["_id"]):
        raise HTTPException(status_code=403, detail="Accès refusé")
    
    old_status = order["status"]
    status_history = order.get("status_history", [])
    status_history.append({
        "status": request.status,
        "timestamp": now_utc().isoformat(),
        "note": request.notes,
        "updated_by": str(current_user["_id"]),
    })
    
    update_data = {
        "status": request.status,
        "status_history": status_history,
        "updated_at": now_utc(),
    }
    
    if request.status == "annulee" and old_status not in ["annulee", "non_livree"]:
        for item in order.get("items", []):
            await db.products.update_one(
                {"_id": ObjectId(item["product_id"])},
                {"$inc": {"quantity": item["quantity"]}}
            )
    
    await db.orders.update_one({"_id": ObjectId(order_id)}, {"$set": update_data})
    await log_action(db, str(current_user["_id"]), current_user["full_name"],
                     "STATUS_UPDATE", "orders", f"Statut commande {order['order_number']}: {old_status} -> {request.status}",
                     entity_id=order_id)

    targets = [u for u in (order.get("customer_id"), order.get("livreur_id")) if u]
    if order.get("customer_id"):
        await create_notification(
            db,
            order["customer_id"],
            "Statut de commande mis à jour",
            f"Votre commande {order['order_number']} est désormais : {request.status.value}.",
            notif_type="success" if request.status == "livree" else "info",
            entity_id=order_id,
        )

    await notify_update(
        "orders",
        event="order.status_changed",
        entity_id=order_id,
        target_user_ids=targets,
        roles=["administrator", "admin", "gestionnaire"],
    )
    await notify_update(
        "livraisons",
        event="delivery.updated",
        entity_id=order_id,
        target_user_ids=targets,
        roles=["administrator", "admin", "gestionnaire"],
    )
    await notify_update("dashboard", event="dashboard.updated", roles=["administrator", "admin", "gestionnaire"])
    if request.status == "annulee" and old_status not in ["annulee", "non_livree"]:
        await notify_update("stock", event="stock.updated")
    return {"message": "Statut mis à jour"}


@router.patch("/{order_id}/assign-livreur")
async def assign_livreur(
    order_id: str,
    request: AssignDeliveryRequest,
    current_user=Depends(require_permission("orders", "update")),
    db=Depends(get_database)
):
    if not ObjectId.is_valid(order_id) or not ObjectId.is_valid(request.livreur_id):
        raise HTTPException(status_code=400, detail="Identifiant invalide")
    livreur = await db.users.find_one({"_id": ObjectId(request.livreur_id), "role": "livreur"})
    if not livreur:
        raise HTTPException(status_code=404, detail="Livreur introuvable")
    
    await db.orders.update_one(
        {"_id": ObjectId(order_id)},
        {"$set": {"livreur_id": request.livreur_id, "livreur_name": livreur["full_name"], "updated_at": now_utc()}}
    )

    await create_notification(
        db,
        request.livreur_id,
        "Nouvelle livraison assignée",
        f"La commande #{order_id[-6:]} vous a été assignée.",
        notif_type="info",
        entity_id=order_id,
    )
    await notify_update(
        "orders",
        event="delivery.assigned",
        entity_id=order_id,
        target_user_ids=[request.livreur_id],
        roles=["administrator", "admin", "gestionnaire"],
    )
    await notify_update(
        "livraisons",
        event="delivery.assigned",
        entity_id=order_id,
        target_user_ids=[request.livreur_id],
        roles=["administrator", "admin", "gestionnaire"],
    )
    return {"message": f"Commande assignée à {livreur['full_name']}"}

