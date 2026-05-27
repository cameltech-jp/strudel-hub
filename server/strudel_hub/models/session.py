import asyncio
import json
import logging
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone

logger = logging.getLogger(__name__)

DEFAULT_CODE = """// Welcome to Strudel!
setcpm(120/4)
// Drums
$: s("bd*4, [~ cp]*2, hh*8").bank("RolandTR909")
// Bass
$: note("<c2 eb2 f2 g2>").s("sawtooth").lpf(400).lpenv(2)"""


VALID_VISIBILITY = ("private", "public_read", "public_all")


VALID_AGENT_MODE = ("auto", "review")


@dataclass
class StrudelSession:
    id: uuid.UUID
    owner_id: uuid.UUID | None = None
    name: str | None = None
    code: str = DEFAULT_CODE
    is_playing: bool = False
    visibility: str = "private"
    agent_mode: str = "auto"
    draft_code: str | None = None
    draft_created_at: datetime | None = None
    created_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    subscribers: list[asyncio.Queue] = field(default_factory=list)


class StrudelSessionStore:
    def __init__(self):
        self._sessions: dict[uuid.UUID, StrudelSession] = {}
        self._repository = None

    def set_repository(self, repository):
        self._repository = repository

    def _require_repository(self):
        if self._repository is None:
            raise RuntimeError(
                "StrudelSessionStore has no repository — "
                "call set_repository() first"
            )

    async def create(
        self,
        owner_id: uuid.UUID | None = None,
        visibility: str = "private",
        initial_code: str | None = None,
        agent_mode: str = "auto",
    ) -> StrudelSession:
        self._require_repository()
        session_id = uuid.uuid4()
        name = f"Session {str(session_id)[:8]}"
        code = initial_code if initial_code is not None else DEFAULT_CODE
        session = StrudelSession(
            id=session_id, owner_id=owner_id, name=name,
            code=code, visibility=visibility, agent_mode=agent_mode,
        )
        self._sessions[session_id] = session
        await self._repository.create_session(
            session_id, session.code, owner_id=owner_id, name=name,
            visibility=visibility, agent_mode=agent_mode,
        )
        return session

    async def get(self, session_id: uuid.UUID) -> StrudelSession | None:
        session = self._sessions.get(session_id)
        if session:
            return session

        # Cache miss — hydrate from DB
        self._require_repository()
        row = await self._repository.get_session(session_id)
        if row:
            session = StrudelSession(
                id=row.id,
                owner_id=row.owner_id,
                name=row.name,
                code=row.code,
                is_playing=row.is_playing,
                visibility=row.visibility,
                agent_mode=row.agent_mode,
                draft_code=row.draft_code,
                draft_created_at=row.draft_created_at,
                created_at=row.created_at,
            )
            self._sessions[session_id] = session
            return session

        return None

    async def delete(
        self, session: StrudelSession, owner_id: uuid.UUID,
    ) -> bool:
        self._require_repository()
        sentinel = json.dumps({"type": "deleted"})
        for queue in list(session.subscribers):
            try:
                await queue.put(sentinel)
            except Exception:
                pass
        session.subscribers.clear()
        self._sessions.pop(session.id, None)
        return await self._repository.delete_session(
            session.id, owner_id=owner_id,
        )

    async def update_code(
        self,
        session: StrudelSession,
        code: str,
        source: str = "agent",
        notify: bool = True,
    ) -> int:
        session.code = code
        version = await self._repository.update_code(
            session.id, code, source, notify=notify
        )
        return version

    async def update_playing(
        self,
        session: StrudelSession,
        is_playing: bool,
        notify: bool = True,
    ):
        session.is_playing = is_playing
        await self._repository.update_playing(
            session.id, is_playing, notify=notify
        )

    async def rename(
        self, session: StrudelSession, owner_id: uuid.UUID, name: str,
    ) -> bool:
        updated = await self._repository.rename_session(
            session.id, owner_id=owner_id, name=name,
        )
        if updated:
            session.name = name
        return updated

    async def update_visibility(
        self, session: StrudelSession, owner_id: uuid.UUID, visibility: str,
    ) -> bool:
        updated = await self._repository.update_visibility(
            session.id, owner_id=owner_id, visibility=visibility,
        )
        if updated:
            session.visibility = visibility
        return updated

    async def update_agent_mode(
        self, session: StrudelSession, owner_id: uuid.UUID, agent_mode: str,
    ) -> bool:
        updated = await self._repository.update_agent_mode(
            session.id, owner_id=owner_id, agent_mode=agent_mode,
        )
        if updated:
            session.agent_mode = agent_mode
        return updated

    async def set_draft(
        self, session: StrudelSession, draft_code: str,
    ) -> datetime:
        ts = await self._repository.set_draft(session.id, draft_code)
        session.draft_code = draft_code
        session.draft_created_at = ts
        await self.broadcast_draft(session)
        return ts

    async def clear_draft(self, session: StrudelSession) -> None:
        await self._repository.clear_draft(session.id)
        session.draft_code = None
        session.draft_created_at = None
        await self.broadcast_draft(session)

    async def accept_draft(
        self, session: StrudelSession, code_override: str | None = None,
    ) -> int:
        accepted_code, version = await self._repository.accept_draft(
            session.id, code_override=code_override,
        )
        session.code = accepted_code
        session.draft_code = None
        session.draft_created_at = None
        await self.broadcast(session)
        return version

    async def _enqueue(self, session: StrudelSession, data: str):
        for queue in list(session.subscribers):
            try:
                await queue.put(data)
            except Exception:
                pass

    async def broadcast(self, session: StrudelSession):
        data = json.dumps({
            "type": "update",
            "code": session.code,
            "isPlaying": session.is_playing,
        })
        await self._enqueue(session, data)

    async def broadcast_draft(self, session: StrudelSession):
        data = json.dumps({
            "type": "draft",
            "draftCode": session.draft_code,
            "draftCreatedAt": (
                session.draft_created_at.isoformat()
                if session.draft_created_at else None
            ),
        })
        await self._enqueue(session, data)

    async def handle_notification(self, payload: str):
        # Parse payload: either a plain UUID string (update) or JSON with
        # {"sid": "...", "event": "draft"} for draft notifications.
        event = "update"
        try:
            parsed = json.loads(payload)
            if isinstance(parsed, dict):
                sid = uuid.UUID(parsed["sid"])
                event = parsed.get("event", "update")
            else:
                sid = uuid.UUID(str(parsed))
        except (json.JSONDecodeError, KeyError, ValueError):
            try:
                sid = uuid.UUID(payload)
            except ValueError:
                return

        session = self._sessions.get(sid)
        if not session:
            return

        try:
            row = await self._repository.get_session(sid)
            if row:
                session.code = row.code
                session.is_playing = row.is_playing
                session.draft_code = row.draft_code
                session.draft_created_at = row.draft_created_at
        except Exception as e:
            logger.warning(f"Failed to refresh session from DB: {e}")

        if event == "draft":
            await self.broadcast_draft(session)
        else:
            await self.broadcast(session)

    def handle_notification_callback(self, conn, pid, channel, payload):
        asyncio.ensure_future(self.handle_notification(payload))


session_store = StrudelSessionStore()
