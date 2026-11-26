from bson import ObjectId
from datetime import datetime, timezone
from typing import Iterable, Optional
import random
import string


def serialize_doc(doc) -> dict:
    """Convert MongoDB document to JSON-serializable dict."""
    if doc is None:
        return None
    result = {}
    for key, value in doc.items():
        if key == "_id":
            result["id"] = str(value)
        elif isinstance(value, ObjectId):
            result[key] = str(value)
        elif isinstance(value, datetime):
            result[key] = value.isoformat()
        elif isinstance(value, list):
            result[key] = [serialize_doc(item) if isinstance(item, dict) else (str(item) if isinstance(item, ObjectId) else item) for item in value]
        elif isinstance(value, dict):
            result[key] = serialize_doc(value)
        else:
            result[key] = value
    return result


def generate_order_number() -> str:
    """Generate unique order number."""
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    suffix = ''.join(random.choices(string.ascii_uppercase + string.digits, k=4))
    return f"DFL-{timestamp}-{suffix}"


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def normalize_quartiers(
    quartiers: Optional[Iterable[str]] = None,
    quartier: Optional[str] = None,
) -> list[str]:
    """Normalize and deduplicate quartier names while preserving order and casing."""
    raw_items: list[str] = []
    if quartiers is not None:
        for item in quartiers:
            if isinstance(item, str):
                raw_items.extend(item.split(","))
    elif isinstance(quartier, str):
        raw_items.extend(quartier.split(","))

    result: list[str] = []
    seen: set[str] = set()
    for item in raw_items:
        cleaned = " ".join(item.strip().split())
        if not cleaned:
            continue
        key = cleaned.lower()
        if key not in seen:
            seen.add(key)
            result.append(cleaned)
    return result


def extract_user_quartiers(user: Optional[dict]) -> list[str]:
    """Extract normalized assigned quartiers from a user document (supports list and legacy string)."""
    if not user:
        return []
    raw_list = user.get("quartiers")
    if isinstance(raw_list, list):
        return normalize_quartiers(quartiers=raw_list)
    return normalize_quartiers(quartier=user.get("quartier"))


def extract_user_cities(user: Optional[dict]) -> list[str]:
    """Extract normalized assigned cities from a user document."""
    if not user:
        return []
    raw_cities = user.get("cities")
    if isinstance(raw_cities, list):
        return normalize_quartiers(quartiers=raw_cities)
    raw_cq = user.get("city_quartiers")
    if isinstance(raw_cq, dict):
        return normalize_quartiers(quartiers=list(raw_cq.keys()))
    return []


def extract_user_city_quartiers(user: Optional[dict]) -> dict[str, list[str]]:
    """Extract normalized {city: [quartiers]} mapping from a user document."""
    if not user:
        return {}
    raw_cq = user.get("city_quartiers")
    if not isinstance(raw_cq, dict):
        return {}
    result: dict[str, list[str]] = {}
    for city, q_list in raw_cq.items():
        if not isinstance(city, str):
            continue
        cleaned_city = " ".join(city.strip().split())
        if not cleaned_city:
            continue
        result[cleaned_city] = normalize_quartiers(quartiers=q_list if isinstance(q_list, list) else [])
    return result


def match_assigned_quartier(requested: str, assigned: list[str]) -> Optional[str]:
    """Return the canonical assigned quartier matching requested (case-insensitive), or None."""
    cleaned = " ".join((requested or "").strip().split()).lower()
    if not cleaned:
        return None
    for q in assigned:
        if q.lower() == cleaned:
            return q
    return None
