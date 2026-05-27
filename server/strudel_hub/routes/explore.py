import logging
import uuid

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse

from strudel_hub.auth import get_auth_method, get_current_user_id
from strudel_hub.config import avatar_url
from strudel_hub.models.session import session_store

logger = logging.getLogger(__name__)
router = APIRouter()


def _parse_uuid(value: str) -> uuid.UUID | None:
    try:
        return uuid.UUID(value)
    except ValueError:
        return None


def _piece_list_response(piece) -> dict:
    """Serialize a PieceListRow for list endpoints (no code)."""
    return {
        "id": str(piece.id),
        "session_id": str(piece.session_id),
        "title": piece.title,
        "description": piece.description,
        "tags": piece.tags,
        "play_count": piece.play_count,
        "like_count": piece.like_count,
        "featured": piece.featured,
        "published_at": piece.published_at.isoformat(),
        "updated_at": piece.updated_at.isoformat(),
        "author": {
            "id": str(piece.user_id),
            "username": piece.author_username,
            "avatar": avatar_url(piece.author_avatar),
        },
        "viewer_has_liked": piece.viewer_has_liked,
    }


# --- Publish / Unpublish (session owner endpoints) ---


@router.post("/sessions/{session_id}/publish")
async def publish_session(request: Request, session_id: str):
    """Publish or re-publish a session's code as a gallery piece."""
    if get_auth_method() != "cookie":
        return JSONResponse(
            {"error": "Authentication required"}, status_code=401
        )

    sid = _parse_uuid(session_id)
    if sid is None:
        return JSONResponse(
            {"error": "Invalid session ID"}, status_code=400
        )

    session = await session_store.get(sid)
    if not session:
        return JSONResponse(
            {"error": "Session not found"}, status_code=404
        )

    caller_id = get_current_user_id()
    if not caller_id or caller_id != session.owner_id:
        return JSONResponse({"error": "Forbidden"}, status_code=403)

    try:
        body = await request.json()
    except Exception:
        return JSONResponse(
            {"error": "Invalid JSON body"}, status_code=400
        )

    title = (body.get("title") or "").strip()
    if not title:
        return JSONResponse(
            {"error": "Title is required"}, status_code=400
        )
    if len(title) > 200:
        title = title[:200]

    description = (body.get("description") or "").strip() or None
    if description and len(description) > 5000:
        description = description[:5000]

    raw_tags = body.get("tags", [])
    if not isinstance(raw_tags, list):
        return JSONResponse(
            {"error": "Tags must be a list"}, status_code=400
        )
    tags = []
    for t in raw_tags[:10]:
        if isinstance(t, str):
            tag = t.strip().lower()
            if tag and len(tag) <= 30:
                tags.append(tag)
    # Deduplicate while preserving order
    seen = set()
    tags = [t for t in tags if not (t in seen or seen.add(t))]

    repo = session_store._repository
    piece = await repo.upsert_piece(
        piece_id=uuid.uuid4(),
        session_id=session.id,
        user_id=caller_id,
        title=title,
        description=description,
        code=session.code,
        tags=tags,
    )

    return JSONResponse({
        "id": str(piece.id),
        "session_id": str(piece.session_id),
        "title": piece.title,
        "description": piece.description,
        "code": piece.code,
        "tags": piece.tags,
        "play_count": piece.play_count,
        "is_published": piece.is_published,
        "published_at": piece.published_at.isoformat(),
        "updated_at": piece.updated_at.isoformat(),
    })


@router.delete("/sessions/{session_id}/publish")
async def unpublish_session(session_id: str):
    """Remove the published piece for a session."""
    if get_auth_method() != "cookie":
        return JSONResponse(
            {"error": "Authentication required"}, status_code=401
        )

    sid = _parse_uuid(session_id)
    if sid is None:
        return JSONResponse(
            {"error": "Invalid session ID"}, status_code=400
        )

    session = await session_store.get(sid)
    if not session:
        return JSONResponse(
            {"error": "Session not found"}, status_code=404
        )

    caller_id = get_current_user_id()
    if not caller_id or caller_id != session.owner_id:
        return JSONResponse({"error": "Forbidden"}, status_code=403)

    repo = session_store._repository
    deleted = await repo.unpublish_piece(session.id, caller_id)
    if not deleted:
        return JSONResponse(
            {"error": "No published piece found"}, status_code=404
        )

    return JSONResponse(status_code=204, content=None)


@router.get("/sessions/{session_id}/piece")
async def get_session_piece(session_id: str):
    """Get the published piece for a session (owner only)."""
    if get_auth_method() != "cookie":
        return JSONResponse(
            {"error": "Authentication required"}, status_code=401
        )

    sid = _parse_uuid(session_id)
    if sid is None:
        return JSONResponse(
            {"error": "Invalid session ID"}, status_code=400
        )

    session = await session_store.get(sid)
    if not session:
        return JSONResponse(
            {"error": "Session not found"}, status_code=404
        )

    caller_id = get_current_user_id()
    if not caller_id or caller_id != session.owner_id:
        return JSONResponse({"error": "Forbidden"}, status_code=403)

    repo = session_store._repository
    piece = await repo.get_piece_by_session_id(session.id)
    if not piece:
        return JSONResponse(
            {"error": "No piece found"}, status_code=404
        )

    return JSONResponse({
        "id": str(piece.id),
        "title": piece.title,
        "description": piece.description,
        "tags": piece.tags,
        "play_count": piece.play_count,
        "is_published": piece.is_published,
        "published_at": piece.published_at.isoformat(),
    })


# --- Gallery browse endpoints (public) ---


@router.get("/explore")
async def list_pieces(
    sort: str = "recent",
    tag: list[str] = Query(default=[]),
    q: str = "",
    page: int = 1,
    limit: int = 20,
):
    """Browse published pieces."""
    limit = min(max(limit, 1), 50)
    page = max(page, 1)
    offset = (page - 1) * limit
    sort = sort if sort in ("recent", "liked", "played") else "recent"

    repo = session_store._repository
    tags_filter = [t.strip().lower() for t in tag if t.strip()]
    search = q.strip() or None
    viewer_id = get_current_user_id()

    pieces = await repo.list_pieces(
        sort=sort, tags=tags_filter, search=search,
        limit=limit, offset=offset, viewer_id=viewer_id,
    )
    total = await repo.count_pieces(tags=tags_filter, search=search)

    return JSONResponse({
        "pieces": [_piece_list_response(p) for p in pieces],
        "total": total,
        "page": page,
    })


@router.get("/explore/featured")
async def list_featured_pieces(limit: int = 8):
    """Get featured pieces."""
    repo = session_store._repository
    viewer_id = get_current_user_id()
    pieces = await repo.list_featured_pieces(
        limit=min(limit, 20), viewer_id=viewer_id
    )
    return JSONResponse({
        "pieces": [_piece_list_response(p) for p in pieces],
    })


@router.get("/explore/tags")
async def list_popular_tags(limit: int = 30):
    """Get popular tags."""
    repo = session_store._repository
    tags = await repo.list_popular_tags(limit=min(limit, 50))
    return JSONResponse({"tags": tags})


# --- Piece detail endpoints (public) ---


@router.get("/pieces/{piece_id}")
async def get_piece_detail(piece_id: str):
    """Get full piece detail including code."""
    pid = _parse_uuid(piece_id)
    if pid is None:
        return JSONResponse(
            {"error": "Invalid piece ID"}, status_code=400
        )

    repo = session_store._repository
    viewer_id = get_current_user_id()
    piece = await repo.get_piece_by_id(pid, viewer_id=viewer_id)
    if not piece:
        return JSONResponse(
            {"error": "Piece not found"}, status_code=404
        )

    return JSONResponse({
        "id": str(piece.id),
        "session_id": str(piece.session_id),
        "title": piece.title,
        "description": piece.description,
        "code": piece.code,
        "tags": piece.tags,
        "play_count": piece.play_count,
        "like_count": piece.like_count,
        "featured": piece.featured,
        "published_at": piece.published_at.isoformat(),
        "updated_at": piece.updated_at.isoformat(),
        "author": {
            "id": str(piece.user_id),
            "username": piece.author_username,
            "avatar": avatar_url(piece.author_avatar),
        },
        "viewer_has_liked": piece.viewer_has_liked,
    })


@router.post("/pieces/{piece_id}/play")
async def increment_piece_play(piece_id: str):
    """Increment play count for a piece."""
    pid = _parse_uuid(piece_id)
    if pid is None:
        return JSONResponse(
            {"error": "Invalid piece ID"}, status_code=400
        )

    repo = session_store._repository
    ok = await repo.increment_play_count(pid)
    if not ok:
        return JSONResponse(
            {"error": "Piece not found"}, status_code=404
        )
    return JSONResponse(status_code=204, content=None)


@router.post("/pieces/{piece_id}/like")
async def like_piece(piece_id: str):
    """Like a piece (authenticated users only)."""
    if get_auth_method() != "cookie":
        return JSONResponse(
            {"error": "Authentication required"}, status_code=401
        )

    pid = _parse_uuid(piece_id)
    if pid is None:
        return JSONResponse(
            {"error": "Invalid piece ID"}, status_code=400
        )

    user_id = get_current_user_id()
    repo = session_store._repository
    ok = await repo.toggle_like(pid, user_id, liked=True)
    if not ok:
        return JSONResponse(
            {"error": "Piece not found"}, status_code=404
        )
    return JSONResponse(status_code=204, content=None)


@router.delete("/pieces/{piece_id}/like")
async def unlike_piece(piece_id: str):
    """Unlike a piece (authenticated users only)."""
    if get_auth_method() != "cookie":
        return JSONResponse(
            {"error": "Authentication required"}, status_code=401
        )

    pid = _parse_uuid(piece_id)
    if pid is None:
        return JSONResponse(
            {"error": "Invalid piece ID"}, status_code=400
        )

    user_id = get_current_user_id()
    repo = session_store._repository
    ok = await repo.toggle_like(pid, user_id, liked=False)
    if not ok:
        return JSONResponse(
            {"error": "Piece not found"}, status_code=404
        )
    return JSONResponse(status_code=204, content=None)
