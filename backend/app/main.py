from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager
import asyncio
import os

from app.core.config import settings
from app.database.connection import connect_db, close_db, get_database
from app.utils.presence import expire_stale_sessions
from app.api.routes import (
    auth, users, permissions, products, categories,
    stock, orders, deliveries, promotions, finance,
    reports, notifications, settings as settings_router,
    audit, dashboard, clients, search, achats, fournisseurs, favorites
)
from app.middleware.logging import LoggingMiddleware
from app.ws import router as ws_router


async def _presence_sweeper():
    """Periodically expire stale user sessions so offline transitions are pushed in real time."""
    while True:
        try:
            await asyncio.sleep(15)
            db = await get_database()
            if db is not None:
                await expire_stale_sessions(db)
        except asyncio.CancelledError:
            break
        except Exception:
            pass


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_db()
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    os.makedirs(os.path.join(settings.UPLOAD_DIR, "invoices"), exist_ok=True)
    sweeper_task = asyncio.create_task(_presence_sweeper())
    yield
    sweeper_task.cancel()
    try:
        await sweeper_task
    except asyncio.CancelledError:
        pass
    await close_db()


app = FastAPI(
    title="DFL Fresh API",
    description="API pour la plateforme DFL Fresh - Fruits & Légumes Frais",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(LoggingMiddleware)

# Static files for uploads
os.makedirs("uploads", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# Routes
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(users.router, prefix="/api/users", tags=["Users"])
app.include_router(permissions.router, prefix="/api/permissions", tags=["Permissions"])
app.include_router(products.router, prefix="/api/products", tags=["Products"])
app.include_router(categories.router, prefix="/api/categories", tags=["Categories"])
app.include_router(stock.router, prefix="/api/stock", tags=["Stock"])
app.include_router(orders.router, prefix="/api/orders", tags=["Orders"])
app.include_router(deliveries.router, prefix="/api/deliveries", tags=["Deliveries"])
app.include_router(promotions.router, prefix="/api/promotions", tags=["Promotions"])
app.include_router(finance.router, prefix="/api/finance", tags=["Finance"])
app.include_router(reports.router, prefix="/api/reports", tags=["Reports"])
app.include_router(notifications.router, prefix="/api/notifications", tags=["Notifications"])
app.include_router(settings_router.router, prefix="/api/settings", tags=["Settings"])
app.include_router(audit.router, prefix="/api/audit", tags=["Audit"])
app.include_router(dashboard.router, prefix="/api/dashboard", tags=["Dashboard"])
app.include_router(clients.router, prefix="/api/clients", tags=["Clients"])
app.include_router(achats.router, prefix="/api/achats", tags=["Achats"])
app.include_router(fournisseurs.router, prefix="/api/fournisseurs", tags=["Fournisseurs"])
app.include_router(favorites.router, prefix="/api/favorites", tags=["Favorites"])
app.include_router(search.router, prefix="/api/search", tags=["Search"])


# WebSocket
app.include_router(ws_router)


@app.get("/api/health")
async def health_check():
    return {"status": "ok", "app": "DFL Fresh API", "version": "1.0.0"}
