from datetime import datetime, timedelta, timezone
from typing import Optional
from app.core.config import settings
from app.utils.audit import log_action
from app.ws import notify_update


def get_presence_cutoff(now: Optional[datetime] = None) -> datetime:
    ref = now or datetime.now(timezone.utc)
    return ref - timedelta(seconds=settings.PRESENCE_TIMEOUT_SECONDS)


async def create_user_session(db, user: dict, session_id: str) -> None:
    """Create a new active presence session on login and record audit event."""
    now = datetime.now(timezone.utc)
    user_id = str(user["_id"])
    expires_at = now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

    await db.user_sessions.insert_one({
        "session_id": session_id,
        "user_id": user_id,
        "user_name": user.get("full_name", ""),
        "is_active": True,
        "created_at": now,
        "last_seen": now,
        "expires_at": expires_at,
    })
    await db.users.update_one(
        {"_id": user["_id"]},
        {"$set": {"last_login": now, "last_seen": now}},
    )
    await log_action(
        db,
        user_id,
        user.get("full_name", ""),
        "LOGIN",
        "auth",
        f"Connexion de {user.get('email', '')}",
        entity_id=session_id,
    )
    await notify_update("presence")


async def touch_session_heartbeat(db, user: dict, session_id: Optional[str]) -> datetime:
    """Update last_seen for the active session and user."""
    now = datetime.now(timezone.utc)
    user_id = str(user["_id"])
    cutoff = get_presence_cutoff(now)

    had_recent_session = await db.user_sessions.find_one({
        "user_id": user_id,
        "is_active": True,
        "last_seen": {"$gte": cutoff},
    })

    effective_sid = session_id or f"legacy_{user_id}"
    existing = await db.user_sessions.find_one({"session_id": effective_sid, "user_id": user_id})
    if existing:
        if existing.get("is_active", True):
            await db.user_sessions.update_one(
                {"session_id": effective_sid},
                {"$set": {"last_seen": now}},
            )
    else:
        await db.user_sessions.insert_one({
            "session_id": effective_sid,
            "user_id": user_id,
            "user_name": user.get("full_name", ""),
            "is_active": True,
            "created_at": now,
            "last_seen": now,
            "expires_at": now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        })

    await db.users.update_one({"_id": user["_id"]}, {"$set": {"last_seen": now}})

    if not had_recent_session:
        await notify_update("presence")

    return now


async def end_user_session(
    db,
    session_id: str,
    user_id: str,
    user_name: str,
    action: str = "LOGOUT",
    description: str = "Déconnexion",
) -> None:
    """Close a specific session and broadcast presence update."""
    now = datetime.now(timezone.utc)
    existing = await db.user_sessions.find_one({"session_id": session_id, "is_active": True})
    if not existing:
        return

    await db.user_sessions.update_one(
        {"session_id": session_id},
        {"$set": {"is_active": False, "ended_at": now, "end_reason": action}},
    )
    await log_action(
        db,
        user_id,
        user_name,
        action,
        "auth",
        description,
        entity_id=session_id,
    )
    await notify_update("presence")


async def revoke_all_user_sessions(db, user_id: str, reason: str = "ACCOUNT_SUSPENDED") -> None:
    """Immediately revoke all active sessions for a user (e.g. on account suspension)."""
    now = datetime.now(timezone.utc)
    cursor = db.user_sessions.find({"user_id": user_id, "is_active": True})
    active_sessions = await cursor.to_list(length=200)
    if not active_sessions:
        return

    for sess in active_sessions:
        await db.user_sessions.update_one(
            {"session_id": sess["session_id"]},
            {"$set": {"is_active": False, "ended_at": now, "end_reason": reason}},
        )
    await notify_update("presence")


async def expire_stale_sessions(db) -> int:
    """Mark timed-out sessions as inactive and log SESSION_EXPIRED events."""
    now = datetime.now(timezone.utc)
    cutoff = get_presence_cutoff(now)
    stale = await db.user_sessions.find({
        "is_active": True,
        "last_seen": {"$lt": cutoff},
    }).to_list(length=200)

    if not stale:
        return 0

    for sess in stale:
        await db.user_sessions.update_one(
            {"session_id": sess["session_id"]},
            {"$set": {"is_active": False, "ended_at": now, "end_reason": "SESSION_EXPIRED"}},
        )
        await log_action(
            db,
            sess.get("user_id", ""),
            sess.get("user_name", ""),
            "SESSION_EXPIRED",
            "auth",
            "Session expirée ou déconnexion détectée (timeout)",
            entity_id=sess["session_id"],
        )

    await notify_update("presence")
    return len(stale)


async def get_users_presence_map(db, users: list[dict]) -> dict[str, dict]:
    """Compute real-time online status and last_seen for a list of user documents."""
    now = datetime.now(timezone.utc)
    cutoff = get_presence_cutoff(now)
    user_ids = [str(u["_id"]) for u in users]

    active_sessions = await db.user_sessions.find({
        "user_id": {"$in": user_ids},
        "is_active": True,
        "last_seen": {"$gte": cutoff},
    }).to_list(length=1000)

    counts: dict[str, int] = {}
    latest_seen: dict[str, datetime] = {}
    for sess in active_sessions:
        uid = sess.get("user_id")
        if not uid:
            continue
        counts[uid] = counts.get(uid, 0) + 1
        ls = sess.get("last_seen")
        if isinstance(ls, datetime):
            if ls.tzinfo is None:
                ls = ls.replace(tzinfo=timezone.utc)
            if uid not in latest_seen or ls > latest_seen[uid]:
                latest_seen[uid] = ls

    result: dict[str, dict] = {}
    for u in users:
        uid = str(u["_id"])
        account_active = u.get("is_active", True)
        active_count = counts.get(uid, 0) if account_active else 0
        is_online = account_active and active_count > 0
        last_seen_dt = latest_seen.get(uid) or u.get("last_seen") or u.get("last_login")
        last_seen_iso = last_seen_dt.isoformat() if isinstance(last_seen_dt, datetime) else last_seen_dt
        result[uid] = {
            "is_online": is_online,
            "last_seen": last_seen_iso,
            "active_sessions_count": active_count,
        }
    return result

