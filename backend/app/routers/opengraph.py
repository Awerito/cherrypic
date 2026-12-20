import asyncio

from botocore.exceptions import ClientError
from fastapi import APIRouter, Response
from fastapi.responses import HTMLResponse, RedirectResponse

from app.services import opengraph, shares

# reachable by anyone: what chat and social apps ask for to show a page that
# was sent through them
router = APIRouter(prefix="/og")


@router.get("/tags/{path:path}")
async def get_tags(path: str) -> HTMLResponse:
    """Return the tags of the page at a path of the site, as HTML.

    The frontend puts them in the page it serves. The home page and the page
    of a valid link have tags of their own, and every other path the default
    ones.
    """
    if path == "":
        return HTMLResponse(await opengraph.home_tags())
    share = path.startswith("s/") and await shares.get_valid(path.removeprefix("s/"))
    if share:
        return HTMLResponse(await opengraph.link_tags(share))
    return HTMLResponse(opengraph.default_tags())


@router.get("/{token}.jpg")
async def get_picture(token: str) -> Response:
    """Return the picture of a link, made of the photos of its cover.

    Sends to the default picture instead when the link is gone or expired,
    has no photo free to be shown by, or its picture cannot be built.
    """
    share = await shares.get_valid(token)
    cover = share and await opengraph.cover(share)
    if not cover:
        return RedirectResponse(opengraph.DEFAULT_PICTURE)
    try:
        picture = await asyncio.to_thread(opengraph.picture, cover)
    # a file missing from the bucket, or one that is not an image
    except ClientError, OSError:
        return RedirectResponse(opengraph.DEFAULT_PICTURE)
    return Response(picture.getvalue(), media_type="image/jpeg")
