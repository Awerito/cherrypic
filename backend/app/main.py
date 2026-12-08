import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from starlette.middleware.sessions import SessionMiddleware

from app.core import config, database
from app.routers import (
    announcements,
    auth,
    folders,
    gallery,
    orders,
    photos,
    prices,
    shares,
    storefront,
)
from app.services import folders as folders_service
from app.services import storage, upgrades


async def sweep_hourly():
    """Clear the leftovers of interrupted uploads, now and every hour."""
    while True:
        await folders_service.sweep_abandoned()
        await asyncio.sleep(3600)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await database.ensure_indexes()
    # before serving anything: the application reads only the current shape
    # of each document. If an upgrade fails, the backend does not start
    await upgrades.run()
    await asyncio.to_thread(storage.allow_browser_access)
    sweeper = asyncio.create_task(sweep_hourly())
    yield
    sweeper.cancel()


app = FastAPI(lifespan=lifespan)
# session data lives in a cookie signed with SESSION_SECRET. https_only keeps
# the browser from sending it over plain HTTP, except to localhost
app.add_middleware(SessionMiddleware, secret_key=config.SESSION_SECRET, https_only=True)

for router in (
    auth.router,
    folders.router,
    photos.router,
    shares.router,
    announcements.router,
    prices.router,
    orders.router,
    storefront.router,
    gallery.router,
):
    app.include_router(router, prefix="/api")
