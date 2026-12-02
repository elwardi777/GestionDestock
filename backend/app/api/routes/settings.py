from fastapi import APIRouter, Depends, HTTPException
from app.database.connection import get_database
from app.core.jwt import require_permission
from app.utils.helpers import serialize_doc, now_utc
from app.ws import notify_update

router = APIRouter()

DEFAULT_SETTINGS = {
    "key": "app_settings",
    "company_name": "DFL Fresh",
    "email": "contact@dflfresh.ma",
    "phone": "+212 522 00 00 00",
    "address": "Casablanca, Maroc",
    "delivery_fee": 15.0,
    "min_order_amount": 50.0,
    "free_delivery_threshold": 200.0,
}


@router.get("/")
async def get_settings(db=Depends(get_database)):
    settings = await db.settings.find_one({"key": "app_settings"})
    if not settings:
        return {**DEFAULT_SETTINGS}
    merged = {**DEFAULT_SETTINGS, **serialize_doc(settings)}
    return merged


@router.put("/")
async def update_settings(
    data: dict,
    current_user=Depends(require_permission("settings", "update")),
    db=Depends(get_database)
):
    allowed_keys = {
        "company_name",
        "email",
        "phone",
        "address",
        "company_email",
        "company_phone",
        "company_address",
        "delivery_fee",
        "min_order_amount",
        "free_delivery_threshold",
    }
    clean_data = {k: v for k, v in data.items() if k in allowed_keys}
    if "company_email" in clean_data and "email" not in clean_data:
        clean_data["email"] = clean_data["company_email"]
    if "company_phone" in clean_data and "phone" not in clean_data:
        clean_data["phone"] = clean_data["company_phone"]
    if "company_address" in clean_data and "address" not in clean_data:
        clean_data["address"] = clean_data["company_address"]

    for num_field in ("delivery_fee", "min_order_amount", "free_delivery_threshold"):
        if num_field in clean_data:
            try:
                val = float(clean_data[num_field])
            except (TypeError, ValueError):
                raise HTTPException(status_code=400, detail=f"Valeur invalide pour {num_field}")
            if val < 0:
                raise HTTPException(status_code=400, detail=f"{num_field} ne peut pas être négatif")
            clean_data[num_field] = round(val, 2)

    clean_data["updated_at"] = now_utc()
    clean_data["updated_by"] = str(current_user["_id"])

    await db.settings.update_one(
        {"key": "app_settings"},
        {"$set": clean_data, "$setOnInsert": {"key": "app_settings"}},
        upsert=True
    )
    updated = await db.settings.find_one({"key": "app_settings"})
    await notify_update("settings", event="settings.updated")
    return {**DEFAULT_SETTINGS, **serialize_doc(updated)}

