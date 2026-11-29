from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Tuple


def get_period_start(period: str, now: datetime | None = None) -> datetime:
    """Return the UTC start datetime for a standardized period key."""
    ref = now or datetime.now(timezone.utc)
    if period == "today":
        return ref.replace(hour=0, minute=0, second=0, microsecond=0)
    if period == "week":
        return ref - timedelta(days=7)
    if period in ("month", "30d"):
        return ref - timedelta(days=30)
    if period in ("year", "365d"):
        return ref - timedelta(days=365)
    return ref - timedelta(days=30)


async def get_delivered_revenue_summary(db: Any, start: datetime) -> Tuple[float, int]:
    """Single source of truth for delivered orders revenue and count since `start`."""
    pipeline = [
        {"$match": {"status": "livree", "created_at": {"$gte": start}}},
        {"$group": {"_id": None, "revenue": {"$sum": "$total"}, "count": {"$sum": 1}}},
    ]
    result = await db.orders.aggregate(pipeline).to_list(1)
    if not result:
        return 0.0, 0
    revenue = round(float(result[0].get("revenue") or 0), 2)
    count = int(result[0].get("count") or 0)
    return revenue, count


async def get_daily_revenue_chart(db: Any, days: int = 30) -> List[Dict[str, Any]]:
    """Single source of truth for daily delivered revenue chart points."""
    start = datetime.now(timezone.utc) - timedelta(days=days)
    pipeline = [
        {"$match": {"status": "livree", "created_at": {"$gte": start}}},
        {
            "$group": {
                "_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$created_at"}},
                "revenue": {"$sum": "$total"},
                "orders": {"$sum": 1},
            }
        },
        {"$sort": {"_id": 1}},
    ]
    result = await db.orders.aggregate(pipeline).to_list(100)
    return [
        {
            "date": r["_id"],
            "revenue": round(float(r.get("revenue") or 0), 2),
            "orders": int(r.get("orders") or 0),
        }
        for r in result
    ]

