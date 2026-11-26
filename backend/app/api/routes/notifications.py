from fastapi import APIRouter, Depends, HTTPException
from bson import ObjectId
from app.database.connection import get_database
from app.core.jwt import get_current_user
from app.utils.helpers import serialize_doc, now_utc
from app.ws import notify_update

router = APIRouter()


async def create_notification(
    db,
    user_id: str,
    title: str,
    message: str,
    notif_type: str = "info",
    entity_id: str | None = None,
) -> dict:
    doc = {
        "user_id": str(user_id),
        "title": title,
        "message": message,
        "type": notif_type,
        "entity_id": entity_id,
        "is_read": False,
        "created_at": now_utc(),
    }
    res = await db.notifications.insert_one(doc)
    doc["_id"] = res.inserted_id
    await notify_update(
        "notifications",
        event="notification.created",
        entity_id=str(res.inserted_id),
        target_user_ids=[str(user_id)],
    )
    return serialize_doc(doc)


@router.get("/")
async def get_notifications(
    current_user=Depends(get_current_user),
    db=Depends(get_database),
):
    notifs = await db.notifications.find(
        {"user_id": str(current_user["_id"])}
    ).sort("created_at", -1).limit(30).to_list(30)
    return [serialize_doc(n) for n in notifs]


@router.patch("/read-all")
async def mark_all_notifications_read(
    current_user=Depends(get_current_user),
    db=Depends(get_database),
):
    uid = str(current_user["_id"])
    await db.notifications.update_many(
        {"user_id": uid, "is_read": False},
        {"$set": {"is_read": True, "read_at": now_utc()}},
    )
    await notify_update(
        "notifications",
        event="notification.read_all",
        target_user_ids=[uid],
    )
    return {"message": "Toutes les notifications ont été marquées comme lues"}


@router.patch("/{notif_id}/read")
async def mark_notification_read(
    notif_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_database),
):
    if not ObjectId.is_valid(notif_id):
        raise HTTPException(status_code=400, detail="Identifiant notification invalide")
    uid = str(current_user["_id"])
    res = await db.notifications.update_one(
        {"_id": ObjectId(notif_id), "user_id": uid},
        {"$set": {"is_read": True, "read_at": now_utc()}},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Notification introuvable")
    await notify_update(
        "notifications",
        event="notification.read",
        entity_id=notif_id,
        target_user_ids=[uid],
    )
    return {"message": "Notification marquée comme lue"}
