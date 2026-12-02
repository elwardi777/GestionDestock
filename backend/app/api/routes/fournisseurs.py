import re
from typing import Optional
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException

from app.core.jwt import require_permission
from app.database.connection import get_database
from app.schemas.achats import SupplierCreateRequest, SupplierUpdateRequest
from app.utils.audit import log_action
from app.utils.helpers import now_utc, serialize_doc
from app.ws import notify_update

router = APIRouter()


@router.get("/")
async def list_fournisseurs(
    search: Optional[str] = None,
    is_active: Optional[bool] = None,
    current_user=Depends(require_permission("fournisseurs", "view")),
    db=Depends(get_database),
):
    query: dict = {}
    if is_active is not None:
        query["is_active"] = is_active
    if search and search.strip():
        pat = re.escape(search.strip())
        query["$or"] = [
            {"name": {"$regex": pat, "$options": "i"}},
            {"phone": {"$regex": pat, "$options": "i"}},
            {"address": {"$regex": pat, "$options": "i"}},
            {"contact_info": {"$regex": pat, "$options": "i"}},
        ]

    suppliers = await db.suppliers.find(query).sort("name", 1).to_list(length=500)

    # Aggregate purchase statistics per supplier
    stats_pipeline = [
        {"$match": {"status": {"$ne": "annulee"}}},
        {
            "$group": {
                "_id": "$supplier_id",
                "purchase_count": {"$sum": 1},
                "total_spent": {"$sum": "$total_cost"},
                "open_count": {
                    "$sum": {
                        "$cond": [
                            {"$in": ["$status", ["en_cours", "partiellement_recue"]]},
                            1,
                            0,
                        ]
                    }
                },
            }
        },
    ]
    stats_rows = await db.purchases.aggregate(stats_pipeline).to_list(length=1000)
    stats_map = {str(r["_id"]): r for r in stats_rows}

    result = []
    for s in suppliers:
        item = serialize_doc(s)
        st = stats_map.get(item["id"], {})
        item["purchase_count"] = int(st.get("purchase_count", 0))
        item["open_purchase_count"] = int(st.get("open_count", 0))
        item["total_spent"] = round(float(st.get("total_spent", 0) or 0), 2)
        result.append(item)

    return {"total": len(result), "suppliers": result}


@router.post("/")
async def create_fournisseur(
    request: SupplierCreateRequest,
    current_user=Depends(require_permission("fournisseurs", "create")),
    db=Depends(get_database),
):
    existing = await db.suppliers.find_one(
        {"name": {"$regex": f"^{re.escape(request.name)}$", "$options": "i"}}
    )
    if existing:
        raise HTTPException(status_code=409, detail="Un fournisseur avec ce nom existe déjà")

    now = now_utc()
    doc = {
        "name": request.name,
        "phone": request.phone.strip(),
        "address": request.address.strip(),
        "contact_info": request.contact_info.strip(),
        "notes": request.notes.strip(),
        "is_active": request.is_active,
        "created_by": str(current_user["_id"]),
        "created_by_name": current_user.get("full_name", ""),
        "created_at": now,
        "updated_at": now,
    }
    res = await db.suppliers.insert_one(doc)
    doc["_id"] = res.inserted_id

    await log_action(
        db,
        str(current_user["_id"]),
        current_user.get("full_name", ""),
        "CREATE",
        "fournisseurs",
        f"Création fournisseur: {doc['name']}",
        entity_id=str(res.inserted_id),
    )
    await notify_update(
        "fournisseurs",
        event="supplier.created",
        entity_id=str(res.inserted_id),
        roles=["administrator", "admin", "acheteur"],
    )

    out = serialize_doc(doc)
    out["purchase_count"] = 0
    out["open_purchase_count"] = 0
    out["total_spent"] = 0.0
    return out


@router.put("/{supplier_id}")
async def update_fournisseur(
    supplier_id: str,
    request: SupplierUpdateRequest,
    current_user=Depends(require_permission("fournisseurs", "update")),
    db=Depends(get_database),
):
    if not ObjectId.is_valid(supplier_id):
        raise HTTPException(status_code=400, detail="Identifiant fournisseur invalide")

    oid = ObjectId(supplier_id)
    supplier = await db.suppliers.find_one({"_id": oid})
    if not supplier:
        raise HTTPException(status_code=404, detail="Fournisseur introuvable")

    update_data = {}
    if request.name is not None:
        dup = await db.suppliers.find_one(
            {
                "_id": {"$ne": oid},
                "name": {"$regex": f"^{re.escape(request.name)}$", "$options": "i"},
            }
        )
        if dup:
            raise HTTPException(status_code=409, detail="Un fournisseur avec ce nom existe déjà")
        update_data["name"] = request.name

    for field in ("phone", "address", "contact_info", "notes"):
        val = getattr(request, field)
        if val is not None:
            update_data[field] = val.strip()

    if request.is_active is not None:
        update_data["is_active"] = request.is_active

    if not update_data:
        return serialize_doc(supplier)

    update_data["updated_at"] = now_utc()
    await db.suppliers.update_one({"_id": oid}, {"$set": update_data})
    updated = await db.suppliers.find_one({"_id": oid})

    await log_action(
        db,
        str(current_user["_id"]),
        current_user.get("full_name", ""),
        "UPDATE",
        "fournisseurs",
        f"Modification fournisseur: {updated['name']}",
        entity_id=supplier_id,
    )
    await notify_update(
        "fournisseurs",
        event="supplier.updated",
        entity_id=supplier_id,
        roles=["administrator", "admin", "acheteur"],
    )
    return serialize_doc(updated)


@router.delete("/{supplier_id}")
async def delete_fournisseur(
    supplier_id: str,
    current_user=Depends(require_permission("fournisseurs", "delete")),
    db=Depends(get_database),
):
    if not ObjectId.is_valid(supplier_id):
        raise HTTPException(status_code=400, detail="Identifiant fournisseur invalide")

    oid = ObjectId(supplier_id)
    supplier = await db.suppliers.find_one({"_id": oid})
    if not supplier:
        raise HTTPException(status_code=404, detail="Fournisseur introuvable")

    linked_purchases = await db.purchases.count_documents({"supplier_id": supplier_id})
    if linked_purchases > 0:
        raise HTTPException(
            status_code=409,
            detail="Ce fournisseur possède des achats enregistrés et ne peut pas être supprimé. Vous pouvez le désactiver.",
        )

    await db.suppliers.delete_one({"_id": oid})
    await log_action(
        db,
        str(current_user["_id"]),
        current_user.get("full_name", ""),
        "DELETE",
        "fournisseurs",
        f"Suppression fournisseur: {supplier['name']}",
        entity_id=supplier_id,
    )
    await notify_update(
        "fournisseurs",
        event="supplier.deleted",
        entity_id=supplier_id,
        roles=["administrator", "admin", "acheteur"],
    )
    return {"message": "Fournisseur supprimé"}
