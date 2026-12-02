from fastapi import APIRouter, Depends, HTTPException
from app.database.connection import get_database
from app.core.jwt import require_permission
from app.schemas.clients import (
    CreateClientRequest,
    CreateClientNeedRequest,
    CreateClientNeedsBatchRequest,
    UpdateClientNeedRequest,
)
from app.utils.helpers import (
    serialize_doc,
    now_utc,
    extract_user_quartiers,
    extract_user_cities,
    extract_user_city_quartiers,
    match_assigned_quartier,
    normalize_quartiers,
)
from app.utils.geography import build_geography_catalog, infer_city_for_quartier
from app.utils.stock_service import deduct_stock_for_delivered_need
from app.utils.audit import log_action
from app.ws import notify_update
from bson import ObjectId
from typing import Optional
import re
import uuid

router = APIRouter()


def _is_own_only_commercial(current_user: dict) -> bool:
    role = (current_user.get("role") or "").lower().strip()
    visibility = current_user.get("visibility_mode") or "own_only"
    return role == "commercial" and visibility == "own_only"


def _assert_client_access(client: dict, current_user: dict) -> None:
    if not _is_own_only_commercial(current_user):
        return
    user_id = str(current_user["_id"])
    owner_id = client.get("commercial_id") or client.get("created_by")
    if owner_id != user_id:
        raise HTTPException(status_code=403, detail="Accès refusé à ce client")


@router.get("/products-catalog")
async def get_products_catalog_for_needs(
    current_user=Depends(require_permission("clients", "view")),
    db=Depends(get_database),
):
    """Return active products with real-time stock quantities and categories for client needs selection."""
    categories_docs = await db.categories.find({"is_active": {"$ne": False}}).sort("order", 1).to_list(length=100)
    cat_map = {str(c["_id"]): c.get("name", "") for c in categories_docs}

    role = (current_user.get("role") or "").lower().strip()
    perms = current_user.get("permissions") or {}
    can_see_purchase_price = (
        role in ("administrator", "admin", "acheteur", "gestionnaire")
        or bool((perms.get("achats") or {}).get("view"))
    )

    product_docs = await db.products.find({"is_active": {"$ne": False}}).sort("name_fr", 1).to_list(length=500)
    products = []
    for p in product_docs:
        qty = float(p.get("quantity", 0) or 0)
        threshold = float(p.get("stock_threshold", 5) or 5)
        if qty <= 0:
            stock_status = "rupture"
        elif qty <= threshold:
            stock_status = "faible"
        else:
            stock_status = "en_stock"

        p_dict = serialize_doc(p)
        if not can_see_purchase_price:
            p_dict.pop("purchase_price", None)
        # Canonical stock is kg; caisse count is derived, never stored separately.
        factor = float(p.get("kg_per_unit") or 0)
        p_dict["unit"] = "kg"
        p_dict["quantity"] = qty
        p_dict["quantity_kg"] = qty
        p_dict["kg_per_unit"] = factor
        p_dict["quantity_caisse"] = (qty / factor) if factor > 0 else None
        p_dict["stock_threshold"] = threshold
        p_dict["stock_status"] = stock_status
        p_dict["category_name"] = cat_map.get(str(p.get("category_id", "")), "")
        products.append(p_dict)

    return {
        "products": products,
        "categories": [serialize_doc(c) for c in categories_docs],
    }


@router.get("/my-quartiers")
async def get_my_quartiers(
    current_user=Depends(require_permission("clients", "view")),
):
    role = (current_user.get("role") or "").lower().strip()
    is_commercial = role == "commercial"
    quartiers = extract_user_quartiers(current_user) if (is_commercial or role in ("administrator", "admin")) else []
    cities = extract_user_cities(current_user) if (is_commercial or role in ("administrator", "admin")) else []
    city_quartiers = extract_user_city_quartiers(current_user) if (is_commercial or role in ("administrator", "admin")) else {}
    return {
        "role": role,
        "cities": cities,
        "quartiers": quartiers,
        "city_quartiers": city_quartiers,
    }


@router.get("/")
async def list_clients(
    search: Optional[str] = None,
    activity_type: Optional[str] = None,
    quartier: Optional[str] = None,
    commercial_id: Optional[str] = None,
    mine_only: Optional[bool] = None,
    current_user=Depends(require_permission("clients", "view")),
    db=Depends(get_database),
):
    query: dict = {}
    and_filters: list[dict] = []
    role = (current_user.get("role") or "").lower().strip()
    is_commercial = role == "commercial"
    own_only = _is_own_only_commercial(current_user)
    user_id = str(current_user["_id"])
    assigned_quartiers = extract_user_quartiers(current_user) if (is_commercial or role in ("administrator", "admin")) else []
    assigned_cities = extract_user_cities(current_user) if (is_commercial or role in ("administrator", "admin")) else []
    assigned_city_quartiers = extract_user_city_quartiers(current_user) if (is_commercial or role in ("administrator", "admin")) else {}

    if own_only:
        and_filters.append({"$or": [{"commercial_id": user_id}, {"created_by": user_id}]})
    else:
        if mine_only:
            and_filters.append({"$or": [{"commercial_id": user_id}, {"created_by": user_id}]})
        elif commercial_id:
            and_filters.append({"$or": [{"commercial_id": commercial_id}, {"created_by": commercial_id}]})

    if quartier and quartier.strip():
        and_filters.append(
            {"quartier": {"$regex": f"^{re.escape(quartier.strip())}$", "$options": "i"}}
        )

    if activity_type:
        query["activity_type"] = activity_type
    if search and search.strip():
        s = re.escape(search.strip())
        and_filters.append(
            {
                "$or": [
                    {"name": {"$regex": s, "$options": "i"}},
                    {"phone": {"$regex": s, "$options": "i"}},
                    {"address": {"$regex": s, "$options": "i"}},
                    {"quartier": {"$regex": s, "$options": "i"}},
                    {"activity_type": {"$regex": s, "$options": "i"}},
                ]
            }
        )

    if and_filters:
        query["$and"] = and_filters

    clients = await db.clients.find(query).sort("created_at", -1).to_list(length=200)

    commercials = []
    quartiers: list[str] = assigned_quartiers if is_commercial else []
    if not own_only:
        comm_docs = await db.users.find(
            {"role": "commercial", "is_active": True},
            {"full_name": 1, "quartier": 1, "quartiers": 1, "cities": 1, "city_quartiers": 1},
        ).sort("full_name", 1).to_list(length=100)
        commercials = []
        for c in comm_docs:
            comm_quartiers = extract_user_quartiers(c)
            comm_cities = extract_user_cities(c)
            commercials.append({
                "id": str(c["_id"]),
                "full_name": c.get("full_name", ""),
                "cities": comm_cities,
                "quartiers": comm_quartiers,
                "quartier": ", ".join(comm_quartiers),
                "city_quartiers": extract_user_city_quartiers(c),
            })
        if not is_commercial:
            distinct_q = await db.clients.distinct("quartier")
            all_comm_q = [q for c in commercials for q in c["quartiers"]]
            quartiers = sorted(
                normalize_quartiers(
                    quartiers=[
                        *[q for q in distinct_q if isinstance(q, str)],
                        *all_comm_q,
                    ]
                ),
                key=str.lower,
            )

    geography = {}
    if not is_commercial:
        extra_geo: dict[str, list[str]] = {}
        for c in commercials:
            for city_name, q_list in (c.get("city_quartiers") or {}).items():
                extra_geo[city_name] = [*extra_geo.get(city_name, []), *q_list]
        for cl in clients:
            c_name = (cl.get("city") or "").strip()
            q_name = (cl.get("quartier") or "").strip()
            if c_name:
                extra_geo[c_name] = [*extra_geo.get(c_name, []), *([q_name] if q_name else [])]
        geography = build_geography_catalog(extra_geo)

    return {
        "total": len(clients),
        "clients": [serialize_doc(c) for c in clients],
        "commercials": commercials,
        "quartiers": quartiers,
        "assigned_cities": assigned_cities,
        "assigned_quartiers": assigned_quartiers,
        "assigned_city_quartiers": assigned_city_quartiers,
        "geography": geography,
        "visibility_mode": "own_only" if own_only else "all_filtered",
    }


@router.post("/")
async def create_client(
    request: CreateClientRequest,
    current_user=Depends(require_permission("clients", "create")),
    db=Depends(get_database),
):
    now = now_utc()
    user_id = str(current_user["_id"])
    role = (current_user.get("role") or "").lower().strip()

    if role == "commercial":
        assigned_quartiers = extract_user_quartiers(current_user)
        assigned_cities = extract_user_cities(current_user)
        assigned_city_quartiers = extract_user_city_quartiers(current_user)
        if not assigned_quartiers:
            raise HTTPException(
                status_code=403,
                detail="Aucun quartier ne vous est attribué. Contactez votre administrateur.",
            )
        requested_quartier = (request.quartier or "").strip()
        if not requested_quartier:
            if len(assigned_quartiers) == 1:
                quartier = assigned_quartiers[0]
            else:
                raise HTTPException(
                    status_code=400,
                    detail="Veuillez sélectionner un quartier parmi vos quartiers assignés.",
                )
        else:
            matched = match_assigned_quartier(requested_quartier, assigned_quartiers)
            if not matched:
                raise HTTPException(
                    status_code=403,
                    detail="Quartier non autorisé. Vous ne pouvez créer des clients que dans vos quartiers assignés.",
                )
            quartier = matched

        requested_city = (request.city or "").strip()
        if requested_city and assigned_cities:
            matched_city = match_assigned_quartier(requested_city, assigned_cities)
            if not matched_city:
                raise HTTPException(
                    status_code=403,
                    detail="Ville non autorisée. Vous ne pouvez créer des clients que dans vos villes assignées.",
                )
            city = matched_city
        elif requested_city:
            city = requested_city
        else:
            inferred = infer_city_for_quartier(quartier, assigned_city_quartiers)
            city = inferred or (assigned_cities[0] if len(assigned_cities) == 1 else "")
    else:
        quartier = (request.quartier or "").strip()
        city = (request.city or "").strip() or infer_city_for_quartier(quartier)

    doc = {
        "name": request.name.strip(),
        "activity_type": request.activity_type.strip(),
        "phone": request.phone.strip(),
        "address": request.address.strip(),
        "city": city,
        "quartier": quartier,
        "commercial_id": user_id,
        "commercial_name": current_user.get("full_name", ""),
        "needs": [],
        "created_by": user_id,
        "created_at": now,
        "updated_at": now,
    }
    result = await db.clients.insert_one(doc)
    doc["_id"] = result.inserted_id

    await log_action(
        db,
        user_id,
        current_user["full_name"],
        "CREATE",
        "clients",
        f"Création du client commercial: {doc['name']} ({doc['activity_type']}, {quartier or 'sans quartier'})",
        entity_id=str(result.inserted_id),
    )
    await notify_update(
        "clients",
        event="client.created",
        entity_id=str(result.inserted_id),
        target_user_ids=[user_id],
        roles=["administrator", "admin", "gestionnaire"],
    )
    await notify_update("dashboard", event="dashboard.updated", roles=["administrator", "admin", "gestionnaire"])
    return serialize_doc(doc)


async def _validate_need_against_stock(
    db,
    product_id: Optional[str],
    requested_qty: float,
    fallback_name: str,
    fallback_unit: Optional[str] = None,
    require_stock: bool = False,
) -> dict:
    """Validate product & quantity for a client need; optionally require available stock (e.g. direct LIVRE)."""
    if requested_qty <= 0:
        raise HTTPException(status_code=400, detail="La quantité doit être strictement positive")

    if not product_id:
        return {
            "product_id": None,
            "produit": fallback_name.strip(),
            "unit": (fallback_unit or "kg").strip() or "kg",
            "image_url": None,
            "selling_price": None,
            "kg_per_unit": 1.0,
        }

    if not ObjectId.is_valid(product_id):
        raise HTTPException(status_code=400, detail="Identifiant produit invalide")

    product = await db.products.find_one({"_id": ObjectId(product_id)})
    if not product or not product.get("is_active", True):
        raise HTTPException(status_code=404, detail="Produit introuvable ou indisponible")

    available_qty = float(product.get("quantity", 0) or 0)
    unit = (product.get("unit") or fallback_unit or "kg").strip() or "kg"
    name = (product.get("name_fr") or fallback_name).strip()

    if require_stock:
        if available_qty <= 0:
            raise HTTPException(
                status_code=400,
                detail=f"Produit en rupture de stock : {name} (stock disponible : 0 {unit})",
            )
        if requested_qty > available_qty:
            raise HTTPException(
                status_code=400,
                detail=f"Quantité demandée ({requested_qty} {unit}) supérieure au stock disponible ({available_qty} {unit}) pour {name}",
            )

    return {
        "product_id": str(product["_id"]),
        "produit": name,
        "unit": unit,
        "image_url": product.get("image_url"),
        "selling_price": product.get("selling_price"),
        "kg_per_unit": float(product.get("kg_per_unit", 1) or 1),
    }


@router.post("/{client_id}/needs")
async def add_client_need(
    client_id: str,
    request: CreateClientNeedRequest,
    current_user=Depends(require_permission("clients", "update")),
    db=Depends(get_database),
):
    if not ObjectId.is_valid(client_id):
        raise HTTPException(status_code=400, detail="Identifiant client invalide")

    client = await db.clients.find_one({"_id": ObjectId(client_id)})
    if not client:
        raise HTTPException(status_code=404, detail="Client introuvable")
    _assert_client_access(client, current_user)

    meta = await _validate_need_against_stock(
        db,
        request.product_id,
        request.quantite_kg,
        request.produit,
        request.unit,
        require_stock=(request.status or "").strip().upper() == "LIVRE",
    )

    now = now_utc()
    need_item = {
        "id": str(uuid.uuid4()),
        "product_id": meta["product_id"],
        "produit": meta["produit"],
        "quantite_kg": request.quantite_kg,
        "unit": "kg",
        "product_unit": meta["unit"],
        "quantity_requested": request.quantity_requested or request.quantite_kg,
        "unit_requested": request.unit_requested or request.unit or "kg",
        "kg_per_unit_snapshot": float(request.kg_per_unit_snapshot or meta["kg_per_unit"]),
        "image_url": meta["image_url"],
        "selling_price": meta["selling_price"],
        "status": request.status or "EN_ATTENTE_ACHAT",
        "created_at": now,
        "updated_at": now,
    }

    await db.clients.update_one(
        {"_id": ObjectId(client_id)},
        {"$push": {"needs": need_item}, "$set": {"updated_at": now}},
    )

    await log_action(
        db,
        str(current_user["_id"]),
        current_user["full_name"],
        "ADD_NEED",
        "clients",
        f"Besoin ajouté pour {client['name']}: {need_item['quantite_kg']} {need_item['unit']} {need_item['produit']}",
        entity_id=client_id,
    )
    owner_id = client.get("commercial_id") or client.get("created_by")
    await notify_update(
        "clients",
        event="need.created",
        entity_id=client_id,
        target_user_ids=[u for u in (owner_id, str(current_user["_id"])) if u],
        roles=["administrator", "admin", "gestionnaire"],
    )
    await notify_update(
        "achats",
        event="need.created",
        entity_id=client_id,
        roles=["administrator", "admin", "acheteur"],
    )

    updated = await db.clients.find_one({"_id": ObjectId(client_id)})
    return serialize_doc(updated)


@router.post("/{client_id}/needs/batch")
async def add_client_needs_batch(
    client_id: str,
    request: CreateClientNeedsBatchRequest,
    current_user=Depends(require_permission("clients", "update")),
    db=Depends(get_database),
):
    if not ObjectId.is_valid(client_id):
        raise HTTPException(status_code=400, detail="Identifiant client invalide")

    client = await db.clients.find_one({"_id": ObjectId(client_id)})
    if not client:
        raise HTTPException(status_code=404, detail="Client introuvable")
    _assert_client_access(client, current_user)

    # Aggregate requested quantities per product_id to enforce cumulative stock limits
    totals_by_product: dict[str, float] = {}
    for item in request.items:
        if item.product_id:
            totals_by_product[item.product_id] = totals_by_product.get(item.product_id, 0.0) + item.quantite_kg

    now = now_utc()
    need_items = []
    for item in request.items:
        is_direct_livre = (item.status or "").strip().upper() == "LIVRE"
        check_qty = totals_by_product.get(item.product_id, item.quantite_kg) if (item.product_id and is_direct_livre) else item.quantite_kg
        meta = await _validate_need_against_stock(
            db,
            item.product_id,
            check_qty,
            item.produit,
            item.unit,
            require_stock=is_direct_livre,
        )
        need_items.append({
            "id": str(uuid.uuid4()),
            "product_id": meta["product_id"],
            "produit": meta["produit"],
            "quantite_kg": item.quantite_kg,
            "unit": "kg",
            "product_unit": meta["unit"],
            "quantity_requested": item.quantity_requested or item.quantite_kg,
            "unit_requested": item.unit_requested or item.unit or "kg",
            "kg_per_unit_snapshot": float(item.kg_per_unit_snapshot or meta["kg_per_unit"]),
            "image_url": meta["image_url"],
            "selling_price": meta["selling_price"],
            "status": item.status or "EN_ATTENTE_ACHAT",
            "created_at": now,
            "updated_at": now,
        })

    await db.clients.update_one(
        {"_id": ObjectId(client_id)},
        {"$push": {"needs": {"$each": need_items}}, "$set": {"updated_at": now}},
    )

    summary = ", ".join(f"{n['quantite_kg']} {n['unit']} {n['produit']}" for n in need_items)
    await log_action(
        db,
        str(current_user["_id"]),
        current_user["full_name"],
        "ADD_NEED",
        "clients",
        f"Besoins ajoutés pour {client['name']}: {summary}",
        entity_id=client_id,
    )
    owner_id = client.get("commercial_id") or client.get("created_by")
    await notify_update(
        "clients",
        event="need.created",
        entity_id=client_id,
        target_user_ids=[u for u in (owner_id, str(current_user["_id"])) if u],
        roles=["administrator", "admin", "gestionnaire"],
    )
    await notify_update(
        "achats",
        event="need.created",
        entity_id=client_id,
        roles=["administrator", "admin", "acheteur"],
    )

    updated = await db.clients.find_one({"_id": ObjectId(client_id)})
    return serialize_doc(updated)


@router.patch("/{client_id}/needs/{need_id}")
async def update_client_need(
    client_id: str,
    need_id: str,
    request: UpdateClientNeedRequest,
    current_user=Depends(require_permission("clients", "update")),
    db=Depends(get_database),
):
    if not ObjectId.is_valid(client_id):
        raise HTTPException(status_code=400, detail="Identifiant client invalide")

    client = await db.clients.find_one({"_id": ObjectId(client_id)})
    if not client:
        raise HTTPException(status_code=404, detail="Client introuvable")
    _assert_client_access(client, current_user)

    needs = client.get("needs", [])
    target = next((n for n in needs if n.get("id") == need_id), None)
    if not target:
        raise HTTPException(status_code=404, detail="Besoin introuvable")

    now = now_utc()
    old_status = (target.get("status") or "EN_ATTENTE_ACHAT").strip().upper()
    next_status = request.status.strip().upper() if request.status is not None else old_status

    if request.produit is not None:
        target["produit"] = request.produit.strip()
    if request.quantite_kg is not None:
        if old_status == "LIVRE" or target.get("stock_deducted"):
            raise HTTPException(
                status_code=400,
                detail="Impossible de modifier la quantité d'un besoin déjà livré",
            )
        if target.get("product_id"):
            await _validate_need_against_stock(
                db,
                target.get("product_id"),
                request.quantite_kg,
                target.get("produit", ""),
                target.get("unit"),
            )
        target["quantite_kg"] = request.quantite_kg

    movement = None
    if next_status == "LIVRE" and old_status != "LIVRE":
        movement = await deduct_stock_for_delivered_need(
            db,
            client,
            target,
            str(current_user["_id"]),
            current_user["full_name"],
        )

    if request.status is not None:
        target["status"] = request.status
    target["updated_at"] = now

    try:
        await db.clients.update_one(
            {"_id": ObjectId(client_id)},
            {"$set": {"needs": needs, "updated_at": now}},
        )
    except Exception:
        if movement is not None:
            await db.products.update_one(
                {"_id": ObjectId(movement["product_id"])},
                {"$inc": {"quantity": movement["quantity_change"]}},
            )
            await db.stock_movements.delete_one({"need_id": movement["need_id"]})
        raise

    await log_action(
        db,
        str(current_user["_id"]),
        current_user["full_name"],
        "UPDATE_NEED",
        "clients",
        f"Mise à jour besoin pour {client['name']}: {target['produit']} ({target['quantite_kg']} {target.get('unit', 'kg')}, {target['status']})",
        entity_id=client_id,
    )
    if movement is not None:
        await notify_update("stock")
        await notify_update("products")
    owner_id = client.get("commercial_id") or client.get("created_by")
    await notify_update(
        "clients",
        event="need.created",
        entity_id=client_id,
        target_user_ids=[u for u in (owner_id, str(current_user["_id"])) if u],
        roles=["administrator", "admin", "gestionnaire"],
    )
    await notify_update(
        "achats",
        event="need.updated",
        entity_id=client_id,
        roles=["administrator", "admin", "acheteur"],
    )

    updated = await db.clients.find_one({"_id": ObjectId(client_id)})
    return serialize_doc(updated)


@router.delete("/{client_id}/needs/{need_id}")
async def delete_client_need(
    client_id: str,
    need_id: str,
    current_user=Depends(require_permission("clients", "update")),
    db=Depends(get_database),
):
    if not ObjectId.is_valid(client_id):
        raise HTTPException(status_code=400, detail="Identifiant client invalide")

    client = await db.clients.find_one({"_id": ObjectId(client_id)})
    if not client:
        raise HTTPException(status_code=404, detail="Client introuvable")
    _assert_client_access(client, current_user)

    await db.clients.update_one(
        {"_id": ObjectId(client_id)},
        {"$pull": {"needs": {"id": need_id}}, "$set": {"updated_at": now_utc()}},
    )
    owner_id = client.get("commercial_id") or client.get("created_by")
    await notify_update(
        "clients",
        event="need.created",
        entity_id=client_id,
        target_user_ids=[u for u in (owner_id, str(current_user["_id"])) if u],
        roles=["administrator", "admin", "gestionnaire"],
    )
    await notify_update(
        "achats",
        event="need.deleted",
        entity_id=client_id,
        roles=["administrator", "admin", "acheteur"],
    )

    updated = await db.clients.find_one({"_id": ObjectId(client_id)})
    return serialize_doc(updated)
