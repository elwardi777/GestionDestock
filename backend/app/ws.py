from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Iterable, Optional
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.core.security import decode_token

router = APIRouter()

PUBLIC_TOPICS = {"products", "promotions"}

ROLE_ALLOWED_TOPICS: dict[str, set[str]] = {
    "administrator": {
        "users", "presence", "clients", "products", "stock",
        "orders", "livraisons", "promotions", "notifications",
        "audit", "dashboard", "settings", "achats", "fournisseurs",
    },
    "admin": {
        "users", "presence", "clients", "products", "stock",
        "orders", "livraisons", "promotions", "notifications",
        "audit", "dashboard", "settings", "achats", "fournisseurs",
    },
    "acheteur": {
        "achats", "fournisseurs", "clients", "products", "stock",
        "notifications", "dashboard",
    },
    "gestionnaire": {
        "clients", "products", "stock", "orders", "livraisons",
        "promotions", "notifications", "dashboard",
    },
    "commercial": {
        "clients", "products", "stock", "promotions", "notifications",
    },
    "livreur": {
        "livraisons", "orders", "notifications",
    },
    "client": {
        "products", "promotions", "orders", "notifications",
    },
}


@dataclass
class ConnectedClient:
    ws: WebSocket
    user_id: Optional[str] = None
    role: Optional[str] = None


class ConnectionManager:
    def __init__(self) -> None:
        self._connections: list[ConnectedClient] = []

    async def connect(
        self,
        ws: WebSocket,
        user_id: Optional[str] = None,
        role: Optional[str] = None,
    ) -> ConnectedClient:
        await ws.accept()
        client = ConnectedClient(
            ws=ws,
            user_id=user_id,
            role=role.lower().strip() if role else None,
        )
        self._connections.append(client)
        return client

    def disconnect(self, client: ConnectedClient) -> None:
        if client in self._connections:
            self._connections.remove(client)

    def _is_authorized(
        self,
        client: ConnectedClient,
        topic: str,
        target_user_ids: Optional[set[str]],
        roles: Optional[set[str]],
    ) -> bool:
        # Unauthenticated storefront sockets only receive public catalog/promo topics
        if not client.user_id or not client.role:
            return topic in PUBLIC_TOPICS and not target_user_ids and not roles

        allowed_topics = ROLE_ALLOWED_TOPICS.get(client.role, PUBLIC_TOPICS)
        if topic not in allowed_topics:
            return False

        # Admins always see global admin/operational updates unless explicitly excluded
        is_admin = client.role in ("administrator", "admin")

        if roles is not None and client.role not in roles:
            if not (target_user_ids and client.user_id in target_user_ids):
                return False

        if target_user_ids is not None:
            if client.user_id in target_user_ids:
                return True
            if is_admin and (roles is None or client.role in roles):
                return True
            if roles is not None and client.role in roles:
                return True
            return False

        return True

    async def broadcast(
        self,
        message: dict[str, Any],
        target_user_ids: Optional[Iterable[str]] = None,
        roles: Optional[Iterable[str]] = None,
    ) -> None:
        topic = str(message.get("topic") or "")
        uid_set = {str(u) for u in target_user_ids if u} if target_user_ids else None
        role_set = {str(r).lower().strip() for r in roles if r} if roles else None

        dead: list[ConnectedClient] = []
        for client in self._connections[:]:
            if not self._is_authorized(client, topic, uid_set, role_set):
                continue
            try:
                await client.ws.send_json(message)
            except Exception:
                dead.append(client)
        for client in dead:
            self.disconnect(client)


manager = ConnectionManager()


@router.websocket("/ws")
async def websocket_endpoint(ws: WebSocket, token: Optional[str] = None) -> None:
    user_id: Optional[str] = None
    role: Optional[str] = None
    if token:
        payload = decode_token(token)
        if payload and payload.get("type") == "access":
            user_id = payload.get("sub")
            role = payload.get("role")

    client = await manager.connect(ws, user_id=user_id, role=role)
    try:
        while True:
            raw = await ws.receive_text()
            # Optional lightweight ping/pong keepalive
            if raw == "ping":
                await ws.send_json({"topic": "pong"})
    except WebSocketDisconnect:
        manager.disconnect(client)
    except Exception:
        manager.disconnect(client)


async def notify_update(
    topic: str,
    event: Optional[str] = None,
    entity_id: Optional[str] = None,
    target_user_ids: Optional[Iterable[str]] = None,
    roles: Optional[Iterable[str]] = None,
    data: Optional[dict[str, Any]] = None,
) -> None:
    payload: dict[str, Any] = {
        "topic": topic,
        "event": event or f"{topic}.updated",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    if entity_id is not None:
        payload["entity_id"] = str(entity_id)
    if data is not None:
        payload["data"] = data
    await manager.broadcast(payload, target_user_ids=target_user_ids, roles=roles)
