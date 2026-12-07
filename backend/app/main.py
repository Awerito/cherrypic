import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from starlette.middleware.sessions import SessionMiddleware

from app.core import config, database
from app.routers import auth, folders, gallery, photos, shares
from app.services import storage


@asynccontextmanager
async def lifespan(app: FastAPI):
    await database.ensure_indexes()
    await asyncio.to_thread(storage.allow_browser_uploads)
    yield


app = FastAPI(lifespan=lifespan)
# session data lives in a cookie signed with SESSION_SECRET
app.add_middleware(SessionMiddleware, secret_key=config.SESSION_SECRET)

for router in (auth, folders, photos, shares, gallery):
    app.include_router(router.router, prefix="/api")
