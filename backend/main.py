import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from starlette.middleware.sessions import SessionMiddleware

import auth
import folders
import settings
import storage


@asynccontextmanager
async def lifespan(app: FastAPI):
    await asyncio.to_thread(storage.allow_browser_uploads)
    yield


app = FastAPI(lifespan=lifespan)
# session data lives in a cookie signed with SESSION_SECRET
app.add_middleware(SessionMiddleware, secret_key=settings.SESSION_SECRET)
app.include_router(auth.router)
app.include_router(folders.router)
