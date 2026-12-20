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
    opengraph,
    orders,
    photos,
    prices,
    purchases,
    shares,
    storefront,
)
from app.services import orders as orders_service
from app.services import storage, upgrades


@asynccontextmanager
async def lifespan(app: FastAPI):
    await database.ensure_indexes()
    # before serving anything: the application reads only the current shape
    # of each document. If an upgrade fails, the backend does not start
    await upgrades.run()
    await asyncio.to_thread(storage.allow_browser_access)
    await asyncio.to_thread(storage.expire_pending_zips)
    await orders_service.resume()
    yield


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
    purchases.router,
    storefront.router,
    opengraph.router,
    gallery.router,
):
    app.include_router(router, prefix="/api")
