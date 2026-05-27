import asyncio
import difflib
import json
import logging
import uuid
from enum import Enum

from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse, JSONResponse
from starlette.responses import Response, StreamingResponse

from strudel_hub.auth import get_auth_method, get_current_user_id
from strudel_hub.models.session import (
    VALID_AGENT_MODE,
    VALID_VISIBILITY,
    session_store,
)

logger = logging.getLogger(__name__)
router = APIRouter()


# --- Auth guards ---


class Permission(Enum):
    READ = "read"
    WRITE = "write"
    AGENT_WRITE = "agent_write"
    OWNER_ONLY = "owner_only"


def _parse_session_id(session_id: str) -> uuid.UUID | None:
    try:
        return uuid.UUID(session_id)
    except ValueError:
        return None


async def _load_and_authorize(
    session_id: str,
    permission: Permission,
    require_cookie: bool = False,
    require_api_key: bool = False,
):
    """Load a session and check access based on visibility and permission.

    Returns (session, None) on success or (None, error_response) on failure.
    """
    sid = _parse_session_id(session_id)
    if sid is None:
        return None, JSONResponse({"error": "Invalid session ID"}, status_code=400)

    session = await session_store.get(sid)
    if not session:
        return None, JSONResponse({"error": "Session not found"}, status_code=404)

    # Enforce credential type if required
    if require_cookie and get_auth_method() != "cookie":
        return None, JSONResponse(
            {"error": "Authentication required"}, status_code=401,
        )
    if require_api_key and get_auth_method() != "api_key":
        return None, JSONResponse(
            {"error": "API key required"}, status_code=401,
        )

    caller_id = get_current_user_id()
    is_owner = (
        caller_id is not None
        and session.owner_id is not None
        and caller_id == session.owner_id
    )

    if permission == Permission.OWNER_ONLY:
        if not is_owner:
            return None, JSONResponse({"error": "Forbidden"}, status_code=403)
        return session, None

    if permission == Permission.AGENT_WRITE:
        if session.visibility == "public_all":
            return session, None
        if get_auth_method() != "api_key":
            return None, JSONResponse(
                {"error": "API key required"}, status_code=401,
            )
        if not is_owner:
            return None, JSONResponse({"error": "Forbidden"}, status_code=403)
        return session, None

    if permission == Permission.READ:
        if session.visibility in ("public_read", "public_all"):
            return session, None
        if not caller_id:
            return None, JSONResponse(
                {"error": "Authentication required"}, status_code=401,
            )
        if not is_owner:
            return None, JSONResponse({"error": "Forbidden"}, status_code=403)
        return session, None

    if permission == Permission.WRITE:
        if session.visibility == "public_all":
            return session, None
        if session.visibility == "public_read":
            if not is_owner:
                return None, JSONResponse({"error": "Forbidden"}, status_code=403)
            return session, None
        # private
        if not caller_id:
            return None, JSONResponse(
                {"error": "Authentication required"}, status_code=401,
            )
        if not is_owner:
            return None, JSONResponse({"error": "Forbidden"}, status_code=403)
        return session, None

    return None, JSONResponse({"error": "Forbidden"}, status_code=403)


# --- Session lifecycle ---


@router.get("/sessions")
async def list_sessions(limit: int = 50, offset: int = 0, q: str = ""):
    """List sessions owned by the current user."""
    if get_auth_method() != "cookie":
        return JSONResponse(
            {"error": "Authentication required"}, status_code=401,
        )

    user_id = get_current_user_id()
    repo = session_store._repository
    search = q.strip() or None

    sessions = await repo.list_sessions_by_owner(
        user_id, limit=min(limit, 100), offset=offset, search=search
    )
    total = await repo.count_sessions_by_owner(user_id, search=search)

    # Batch-check which sessions have published pieces
    session_ids = [s.id for s in sessions]
    published_ids = await repo.get_published_session_ids(session_ids)

    return JSONResponse({
        "sessions": [
            {
                "id": str(s.id),
                "name": s.name,
                "code": s.code,
                "is_playing": s.is_playing,
                "visibility": s.visibility,
                "agent_mode": s.agent_mode,
                "published": s.id in published_ids,
                "created_at": s.created_at.isoformat(),
                "updated_at": s.updated_at.isoformat(),
            }
            for s in sessions
        ],
        "total": total,
    })


@router.post("/sessions")
async def create_session(request: Request):
    user_id = get_current_user_id()

    # Check for optional piece_id to fork code from a gallery piece
    initial_code = None
    try:
        body = await request.json()
        piece_id_str = body.get("piece_id")
        if piece_id_str:
            try:
                piece_id = uuid.UUID(piece_id_str)
            except ValueError:
                return JSONResponse(
                    {"error": "Invalid piece_id"}, status_code=400
                )
            code = await session_store._repository.get_piece_code(piece_id)
            if code is None:
                return JSONResponse(
                    {"error": "Piece not found"}, status_code=404
                )
            initial_code = code
    except Exception:
        pass  # No body or invalid JSON — proceed without piece_id

    if user_id:
        session = await session_store.create(
            owner_id=user_id, initial_code=initial_code
        )
    else:
        session = await session_store.create(
            visibility="public_all", initial_code=initial_code
        )
    return JSONResponse(
        {"id": str(session.id), "visibility": session.visibility},
        status_code=201,
    )


@router.get("/sessions/{session_id}")
async def get_session_detail(session_id: str):
    """Get session metadata."""
    session, err = await _load_and_authorize(session_id, Permission.READ)
    if err:
        return err

    return JSONResponse({
        "id": str(session.id),
        "name": session.name,
        "owner_id": str(session.owner_id) if session.owner_id else None,
        "visibility": session.visibility,
        "agent_mode": session.agent_mode,
        "draft_code": session.draft_code,
        "draft_created_at": (
            session.draft_created_at.isoformat()
            if session.draft_created_at else None
        ),
        "created_at": session.created_at.isoformat(),
    })


@router.patch("/sessions/{session_id}")
async def update_session(request: Request, session_id: str):
    """Update session settings (name and/or visibility). Owner only."""
    session, err = await _load_and_authorize(
        session_id, Permission.OWNER_ONLY, require_cookie=True,
    )
    if err:
        return err

    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON body"}, status_code=400)

    # Handle name
    if "name" in body:
        name = (body.get("name") or "").strip()
        if not name:
            name = "Untitled Session"
        if len(name) > 100:
            name = name[:100]
        await session_store.rename(session, session.owner_id, name)

    # Handle visibility
    if "visibility" in body:
        visibility = body["visibility"]
        if visibility not in VALID_VISIBILITY:
            return JSONResponse(
                {"error": "Invalid visibility value"}, status_code=400,
            )
        await session_store.update_visibility(
            session, session.owner_id, visibility,
        )

    # Handle agent_mode
    if "agent_mode" in body:
        agent_mode = body["agent_mode"]
        if agent_mode not in VALID_AGENT_MODE:
            return JSONResponse(
                {"error": "Invalid agent_mode value"}, status_code=400,
            )
        await session_store.update_agent_mode(
            session, session.owner_id, agent_mode,
        )
        # Switching to "auto" with a pending draft: clear the draft
        if agent_mode == "auto" and session.draft_code is not None:
            await session_store.clear_draft(session)

    return JSONResponse({
        "id": str(session.id),
        "name": session.name,
        "owner_id": str(session.owner_id) if session.owner_id else None,
        "visibility": session.visibility,
        "agent_mode": session.agent_mode,
    })


@router.delete("/sessions/{session_id}")
async def delete_session(session_id: str):
    """Delete a session. Owner only."""
    session, err = await _load_and_authorize(
        session_id, Permission.OWNER_ONLY, require_cookie=True,
    )
    if err:
        return err

    deleted = await session_store.delete(session, session.owner_id)
    if not deleted:
        return JSONResponse({"error": "Session not found"}, status_code=404)

    return Response(status_code=204)


@router.get("/sessions/{session_id}/status")
async def get_session_status(session_id: str):
    session, err = await _load_and_authorize(
        session_id, Permission.READ, require_api_key=True,
    )
    if err:
        return err

    agent_ver = await session_store._repository.get_latest_agent_version(
        session.id,
    )

    diff = None
    if agent_ver and agent_ver.code != session.code:
        raw = "".join(difflib.unified_diff(
            agent_ver.code.splitlines(keepends=True),
            session.code.splitlines(keepends=True),
            fromfile=f"agent (v{agent_ver.version})",
            tofile="current",
        ))
        diff = raw or None

    return JSONResponse({
        "code": session.code,
        "isPlaying": session.is_playing,
        "diff": diff,
        "agentMode": session.agent_mode,
        "hasDraft": session.draft_code is not None,
        "draftCreatedAt": (
            session.draft_created_at.isoformat()
            if session.draft_created_at else None
        ),
    })


# --- SSE ---


@router.get("/sessions/{session_id}/events")
async def get_session_events(request: Request, session_id: str):
    session, err = await _load_and_authorize(session_id, Permission.READ)
    if err:
        return err

    async def event_generator():
        queue: asyncio.Queue = asyncio.Queue()
        session.subscribers.append(queue)
        try:
            # Send initial state
            initial = json.dumps({
                "type": "update",
                "code": session.code,
                "isPlaying": session.is_playing,
            })
            yield f"data: {initial}\n\n"

            # Send pending draft if any
            if session.draft_code is not None:
                draft_event = json.dumps({
                    "type": "draft",
                    "draftCode": session.draft_code,
                    "draftCreatedAt": (
                        session.draft_created_at.isoformat()
                        if session.draft_created_at else None
                    ),
                })
                yield f"data: {draft_event}\n\n"

            while True:
                if await request.is_disconnected():
                    break
                try:
                    data = await asyncio.wait_for(queue.get(), timeout=30)
                    yield f"data: {data}\n\n"
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        except asyncio.CancelledError:
            pass
        finally:
            if queue in session.subscribers:
                session.subscribers.remove(queue)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


# --- Code updates ---


@router.post("/sessions/{session_id}/code")
async def update_session_code(request: Request, session_id: str):
    session, err = await _load_and_authorize(session_id, Permission.AGENT_WRITE)
    if err:
        return err

    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON body"}, status_code=400)

    code = body.get("code")
    if code is None:
        return JSONResponse({"error": "Missing 'code' field"}, status_code=400)

    if session.agent_mode == "review":
        ts = await session_store.set_draft(session, code)
        return JSONResponse({
            "status": "pending_review",
            "draftCode": code,
            "draftCreatedAt": ts.isoformat(),
        })

    version = await session_store.update_code(session, code, "agent")

    return JSONResponse({
        "status": "accepted",
        "code": session.code,
        "isPlaying": session.is_playing,
        "version": version,
    })


@router.post("/sessions/{session_id}/sync")
async def sync_session_from_browser(request: Request, session_id: str):
    """Browser sync endpoint."""
    session, err = await _load_and_authorize(session_id, Permission.WRITE)
    if err:
        return err

    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "Invalid JSON body"}, status_code=400)

    code = body.get("code")
    is_playing = body.get("isPlaying")

    if code is not None:
        await session_store.update_code(session, code, "browser", notify=False)
    if is_playing is not None:
        await session_store.update_playing(session, is_playing, notify=False)

    return Response(status_code=204)


# --- Draft review ---


@router.post("/sessions/{session_id}/draft/accept")
async def accept_draft(request: Request, session_id: str):
    """Accept the pending draft. Owner only (cookie auth).

    Optional JSON body: ``{"code": "..."}`` to override the draft code
    (user edited the proposed code before accepting).
    """
    session, err = await _load_and_authorize(
        session_id, Permission.OWNER_ONLY, require_cookie=True,
    )
    if err:
        return err

    if session.draft_code is None:
        return JSONResponse(
            {"error": "No pending draft"}, status_code=404,
        )

    code_override = None
    if request.headers.get("content-type", "").startswith("application/json"):
        body = await request.json()
        code_override = body.get("code")

    try:
        version = await session_store.accept_draft(
            session, code_override=code_override,
        )
    except ValueError:
        return JSONResponse(
            {"error": "No pending draft"}, status_code=404,
        )

    return JSONResponse({
        "code": session.code,
        "version": version,
    })


@router.post("/sessions/{session_id}/draft/decline")
async def decline_draft(session_id: str):
    """Decline the pending draft. Owner only (cookie auth)."""
    session, err = await _load_and_authorize(
        session_id, Permission.OWNER_ONLY, require_cookie=True,
    )
    if err:
        return err

    if session.draft_code is None:
        return JSONResponse(
            {"error": "No pending draft"}, status_code=404,
        )

    await session_store.clear_draft(session)

    return Response(status_code=204)


# --- Playback control ---


@router.post("/sessions/{session_id}/play")
async def play_session(session_id: str):
    session, err = await _load_and_authorize(session_id, Permission.AGENT_WRITE)
    if err:
        return err

    await session_store.update_playing(session, True)
    return JSONResponse({"isPlaying": True})


@router.post("/sessions/{session_id}/stop")
async def stop_session(session_id: str):
    session, err = await _load_and_authorize(session_id, Permission.AGENT_WRITE)
    if err:
        return err

    await session_store.update_playing(session, False)
    return JSONResponse({"isPlaying": False})


# --- Version history ---


@router.get("/sessions/{session_id}/versions")
async def list_versions(session_id: str, limit: int = 20, offset: int = 0):
    session, err = await _load_and_authorize(session_id, Permission.READ)
    if err:
        return err

    versions = await session_store._repository.list_versions(
        session.id, limit=min(limit, 100), offset=offset
    )
    total = await session_store._repository.get_version_count(session.id)

    return JSONResponse({
        "versions": [
            {
                "version": v.version,
                "source": v.source,
                "created_at": v.created_at.isoformat(),
            }
            for v in versions
        ],
        "total": total,
    })


@router.get("/sessions/{session_id}/versions/{version}")
async def get_version(session_id: str, version: int):
    session, err = await _load_and_authorize(session_id, Permission.READ)
    if err:
        return err

    v = await session_store._repository.get_version(session.id, version)
    if not v:
        return JSONResponse({"error": "Version not found"}, status_code=404)

    return JSONResponse({
        "version": v.version,
        "code": v.code,
        "source": v.source,
        "created_at": v.created_at.isoformat(),
    })


@router.post("/sessions/{session_id}/versions/{version}/revert")
async def revert_to_version(session_id: str, version: int):
    session, err = await _load_and_authorize(session_id, Permission.AGENT_WRITE)
    if err:
        return err

    v = await session_store._repository.get_version(session.id, version)
    if not v:
        return JSONResponse({"error": "Version not found"}, status_code=404)

    new_version = await session_store.update_code(session, v.code, "agent")

    return JSONResponse({
        "code": v.code,
        "revertedFrom": version,
        "newVersion": new_version,
    })


# --- Recorder iframe ---

_RECORDER_HTML = """\
<!DOCTYPE html>
<html><head>
<script>
(function(){
  var chunks=[], streamDest=null, recorder=null;
  // Force singleton AudioContext — prevents cross-context errors.
  var sharedCtx=null;
  var OrigAC=window.AudioContext;
  window.AudioContext=function(opts){
    if(!sharedCtx||sharedCtx.state==='closed'){sharedCtx=new OrigAC(opts);}
    return sharedCtx;
  };
  window.AudioContext.prototype=OrigAC.prototype;
  var origResume=OrigAC.prototype.resume;
  var origConnect=AudioNode.prototype.connect;
  function startRec(ctx){
    streamDest=ctx.createMediaStreamDestination();
    var mime=MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ?"audio/webm;codecs=opus":"audio/webm";
    if(recorder&&recorder.state!=="inactive")try{recorder.stop();}catch(x){}
    chunks=[];
    recorder=new MediaRecorder(streamDest.stream,{mimeType:mime});
    recorder.ondataavailable=function(e){if(e.data.size>0)chunks.push(e.data);};
    recorder.start(250);
  }
  function ensureRec(ctx){
    if(streamDest&&streamDest.context===ctx)return;
    startRec(ctx);
  }
  OrigAC.prototype.resume=function(){
    try{ensureRec(this);}catch(e){}
    return origResume.call(this);
  };
  AudioNode.prototype.connect=function(dest){
    if(dest instanceof AudioDestinationNode){
      try{ensureRec(this.context);}catch(e){}
      if(streamDest&&streamDest.context===this.context)
        return origConnect.call(this,streamDest);
    }
    return origConnect.apply(this,arguments);
  };
  // Forward console messages to parent for loading detection
  var origLog=console.log;
  console.log=function(){
    origLog.apply(console,arguments);
    try{
      var text=Array.prototype.join.call(arguments," ");
      parent.postMessage({type:"console",text:text},"*");
    }catch(e){}
  };
  // Strudel gates AudioWorklet init on first mousedown (initAudioOnFirstClick).
  // Dispatch synthetic mousedown to trigger it, then wait for modules to load.
  var audioReady=new Promise(function(resolve){
    var origAdd=AudioWorklet.prototype.addModule;
    var pending=[];
    AudioWorklet.prototype.addModule=function(url,opts){
      var p=origAdd.call(this,url,opts);
      pending.push(p);
      return p;
    };
    // Wait for strudel-editor to register its mousedown listener
    setTimeout(function(){
      document.dispatchEvent(new MouseEvent("mousedown",{bubbles:true}));
      // Poll until modules start loading, then wait for all
      var poll=setInterval(function(){
        if(pending.length>0){
          clearInterval(poll);
          Promise.all(pending.map(function(p){return p.catch(function(){});}))
            .then(resolve);
        }
      },50);
      // Fallback: resolve after 3s even if no modules loaded (sample-only code)
      setTimeout(function(){clearInterval(poll);resolve();},3000);
    },200);
  });
  window.addEventListener("message",function(e){
    var ed=document.getElementById("rec-editor");
    if(e.data.type==="evaluate"){
      var check=setInterval(function(){
        if(ed&&ed.editor){
          clearInterval(check);
          audioReady.then(function(){
            ed.editor.setCode(e.data.code);
            ed.editor.evaluate();
            parent.postMessage({type:"rec-ready"},"*");
          });
        }
      },100);
    }
    if(e.data.type==="stop"||e.data.type==="cancel"){
      if(ed&&ed.editor)try{ed.editor.stop();}catch(x){}
      if(e.data.type==="cancel"){
        chunks=[];
        parent.postMessage({type:"rec-cancelled"},"*");
        return;
      }
      if(recorder&&recorder.state!=="inactive"){
        recorder.onstop=function(){
          var blob=new Blob(chunks,{type:"audio/webm"});
          var r=new FileReader();
          r.onloadend=function(){
            parent.postMessage({type:"rec-done",dataUrl:r.result},"*");
          };
          r.readAsDataURL(blob);
        };
        recorder.stop();
      } else {
        parent.postMessage({type:"rec-done",dataUrl:null},"*");
      }
    }
  });
})();
</script>
<script src="https://unpkg.com/@strudel/repl@1.3.0"></script>
</head><body style="margin:0;overflow:hidden">
<strudel-editor id="rec-editor"><!-- --></strudel-editor>
</body></html>
"""


@router.get("/recorder")
async def get_recorder():
    return HTMLResponse(_RECORDER_HTML)
