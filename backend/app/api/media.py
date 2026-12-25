"""`/api/media/poster/{folder}/{name}`: the poster frame of a stored video (UI/UX revamp B-2), and
`/api/media/small/{folder}/{name}`: a stored picture at most 720 px wide (B-6, UX-031).

Read-only. The path is the video's own relative path (`12/<32 hex>.mp4`), as in its `/media/`
address, so every payload that lists a video gives `poster_url` from the same stored path
(`services/posters.poster_url`). The first request makes the picture with FFmpeg (one frame from
early in the video, at most 640 px wide) and keeps it on disk beside the video; later requests
read it from there. The browser may keep it a day, and asks again with the ETag after that: an
unchanged video answers 304 without reading anything but the video's size and time.

The small picture works the same way (`services/small_pictures.py`): a WebP made with Pillow on
the first request, kept beside the picture. Cards and gallery thumbnails ask for it; the Lightbox
shows the full picture.
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request, Response, status
from fastapi.responses import FileResponse

from app.api.errors import ErrorResponse
from app.services import posters, small_pictures
from app.services.storage import FilesFolderUnavailable, get_storage

router = APIRouter()

_CACHE_CONTROL = "private, max-age=86400"


@router.get(
    "/media/poster/{folder}/{name}",
    response_class=FileResponse,
    responses={
        200: {"content": {"image/jpeg": {}}, "description": "The poster, a JPEG."},
        304: {"description": "The poster the browser holds is still the right one."},
        404: {
            "model": ErrorResponse,
            "description": "Not a stored video, the video is gone, or it has no picture FFmpeg "
            "can read.",
        },
        503: {"model": ErrorResponse, "description": "The files folder is not available."},
    },
)
async def get_poster(folder: str, name: str, request: Request) -> Response:
    """The poster frame of one stored video, made on the first request and cached on disk."""
    relative_path = f"{folder}/{name}"
    storage = get_storage()
    try:
        etag = posters.poster_etag(storage, relative_path)
        headers = {"ETag": etag, "Cache-Control": _CACHE_CONTROL}
        if request.headers.get("if-none-match") == etag:
            return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=headers)
        poster = await posters.get_poster(storage, relative_path)
    except posters.PosterError as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "There is no poster for this file.") from exc
    except FilesFolderUnavailable as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc)) from exc
    return FileResponse(
        poster.path,
        media_type="image/jpeg",
        headers={"ETag": poster.etag, "Cache-Control": _CACHE_CONTROL},
    )


@router.get(
    "/media/small/{folder}/{name}",
    response_class=FileResponse,
    responses={
        200: {"content": {"image/webp": {}}, "description": "The small picture, a WebP."},
        304: {"description": "The small picture the browser holds is still the right one."},
        404: {
            "model": ErrorResponse,
            "description": "Not a stored picture, the picture is gone, or it cannot be read.",
        },
        503: {"model": ErrorResponse, "description": "The files folder is not available."},
    },
)
async def get_small_picture(folder: str, name: str, request: Request) -> Response:
    """A stored picture at most 720 px wide, made on the first request and cached on disk."""
    relative_path = f"{folder}/{name}"
    storage = get_storage()
    try:
        etag = small_pictures.small_etag(storage, relative_path)
        headers = {"ETag": etag, "Cache-Control": _CACHE_CONTROL}
        if request.headers.get("if-none-match") == etag:
            return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=headers)
        small = await small_pictures.get_small(storage, relative_path)
    except small_pictures.SmallPictureError as exc:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND, "There is no small picture for this file."
        ) from exc
    except FilesFolderUnavailable as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc)) from exc
    return FileResponse(
        small.path,
        media_type="image/webp",
        headers={"ETag": small.etag, "Cache-Control": _CACHE_CONTROL},
    )
