import logging
import uuid
from dataclasses import dataclass
from datetime import datetime

import sqlalchemy as sa
from sqlalchemy.ext.asyncio import AsyncEngine

from strudel_hub.models.tables import (
    api_keys_table,
    piece_likes_table,
    pieces_table,
    sessions_table,
    users_table,
    versions_table,
)

logger = logging.getLogger(__name__)


# --- DTOs ---


@dataclass
class UserRow:
    id: uuid.UUID
    email: str
    password_hash: str
    email_confirmed: bool
    username: str
    avatar: str | None
    created_at: datetime

    @classmethod
    def from_row(cls, row) -> "UserRow":
        return cls(
            id=row["id"],
            email=row["email"],
            password_hash=row["password_hash"],
            email_confirmed=row["email_confirmed"],
            username=row["username"],
            avatar=row["avatar"],
            created_at=row["created_at"],
        )


@dataclass
class ApiKeyRow:
    id: uuid.UUID
    user_id: uuid.UUID
    key_hash: str
    name: str
    created_at: datetime
    last_used_at: datetime | None

    @classmethod
    def from_row(cls, row) -> "ApiKeyRow":
        return cls(
            id=row["id"],
            user_id=row["user_id"],
            key_hash=row["key_hash"],
            name=row["name"],
            created_at=row["created_at"],
            last_used_at=row["last_used_at"],
        )


@dataclass
class SessionRow:
    id: uuid.UUID
    owner_id: uuid.UUID | None
    name: str | None
    code: str
    is_playing: bool
    visibility: str
    agent_mode: str
    draft_code: str | None
    draft_created_at: datetime | None
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_row(cls, row) -> "SessionRow":
        return cls(
            id=row["id"],
            owner_id=row["owner_id"],
            name=row["name"],
            code=row["code"],
            is_playing=row["is_playing"],
            visibility=row["visibility"],
            agent_mode=row["agent_mode"],
            draft_code=row["draft_code"],
            draft_created_at=row["draft_created_at"],
            created_at=row["created_at"],
            updated_at=row["updated_at"],
        )


@dataclass
class VersionRow:
    id: int
    session_id: uuid.UUID
    version: int
    code: str
    source: str
    created_at: datetime

    @classmethod
    def from_row(cls, row) -> "VersionRow":
        return cls(
            id=row["id"],
            session_id=row["session_id"],
            version=row["version"],
            code=row["code"],
            source=row["source"],
            created_at=row["created_at"],
        )


@dataclass
class PieceRow:
    id: uuid.UUID
    session_id: uuid.UUID
    user_id: uuid.UUID
    title: str
    description: str | None
    code: str
    tags: list[str]
    play_count: int
    featured: bool
    is_published: bool
    published_at: datetime
    updated_at: datetime

    @classmethod
    def from_row(cls, row) -> "PieceRow":
        return cls(
            id=row["id"],
            session_id=row["session_id"],
            user_id=row["user_id"],
            title=row["title"],
            description=row["description"],
            code=row["code"],
            tags=list(row["tags"]) if row["tags"] else [],
            play_count=row["play_count"],
            featured=row["featured"],
            is_published=row["is_published"],
            published_at=row["published_at"],
            updated_at=row["updated_at"],
        )


@dataclass
class PieceListRow:
    id: uuid.UUID
    session_id: uuid.UUID
    user_id: uuid.UUID
    title: str
    description: str | None
    tags: list[str]
    play_count: int
    like_count: int
    featured: bool
    published_at: datetime
    updated_at: datetime
    author_username: str
    author_avatar: str | None
    viewer_has_liked: bool

    @classmethod
    def from_row(cls, row) -> "PieceListRow":
        return cls(
            id=row["id"],
            session_id=row["session_id"],
            user_id=row["user_id"],
            title=row["title"],
            description=row["description"],
            tags=list(row["tags"]) if row["tags"] else [],
            play_count=row["play_count"],
            like_count=row["like_count"],
            featured=row["featured"],
            published_at=row["published_at"],
            updated_at=row["updated_at"],
            author_username=row["author_username"],
            author_avatar=row["author_avatar"],
            viewer_has_liked=bool(row["viewer_has_liked"]),
        )


@dataclass
class PieceDetailRow(PieceListRow):
    code: str = ""

    @classmethod
    def from_row(cls, row) -> "PieceDetailRow":
        return cls(
            id=row["id"],
            session_id=row["session_id"],
            user_id=row["user_id"],
            title=row["title"],
            description=row["description"],
            code=row["code"],
            tags=list(row["tags"]) if row["tags"] else [],
            play_count=row["play_count"],
            like_count=row["like_count"],
            featured=row["featured"],
            published_at=row["published_at"],
            updated_at=row["updated_at"],
            author_username=row["author_username"],
            author_avatar=row["author_avatar"],
            viewer_has_liked=bool(row["viewer_has_liked"]),
        )


class StrudelRepository:
    def __init__(self, engine: AsyncEngine):
        self._engine = engine

    # --- User methods ---

    async def get_user_by_email(self, email: str) -> UserRow | None:
        stmt = sa.select(users_table).where(users_table.c.email == email)
        async with self._engine.connect() as conn:
            row = (await conn.execute(stmt)).mappings().one_or_none()
            if not row:
                return None
            return UserRow.from_row(row)

    async def get_user_by_id(self, user_id: uuid.UUID) -> UserRow | None:
        stmt = sa.select(users_table).where(users_table.c.id == user_id)
        async with self._engine.connect() as conn:
            row = (await conn.execute(stmt)).mappings().one_or_none()
            if not row:
                return None
            return UserRow.from_row(row)

    async def create_user(
        self,
        user_id: uuid.UUID,
        email: str,
        password_hash: str,
        username: str,
        email_confirmed: bool = False,
    ) -> UserRow:
        stmt = (
            sa.insert(users_table)
            .values(
                id=user_id,
                email=email,
                password_hash=password_hash,
                username=username,
                email_confirmed=email_confirmed,
            )
            .returning(*users_table.c)
        )
        async with self._engine.begin() as conn:
            row = (await conn.execute(stmt)).mappings().one()
            return UserRow.from_row(row)

    async def get_usernames_by_prefix(self, prefix: str) -> set[str]:
        stmt = sa.select(users_table.c.username).where(
            users_table.c.username.ilike(sa.literal(prefix + "%"))
        )
        async with self._engine.connect() as conn:
            rows = (await conn.execute(stmt)).scalars().all()
            return set(rows)

    async def update_username(
        self, user_id: uuid.UUID, username: str
    ) -> bool:
        stmt = (
            sa.update(users_table)
            .where(users_table.c.id == user_id)
            .values(
                username=username,
                updated_at=sa.func.now(),
            )
        )
        async with self._engine.begin() as conn:
            result = await conn.execute(stmt)
            return result.rowcount > 0

    async def update_avatar(
        self, user_id: uuid.UUID, avatar: str | None
    ) -> bool:
        stmt = (
            sa.update(users_table)
            .where(users_table.c.id == user_id)
            .values(avatar=avatar, updated_at=sa.func.now())
        )
        async with self._engine.begin() as conn:
            result = await conn.execute(stmt)
            return result.rowcount > 0

    async def update_password(
        self, user_id: uuid.UUID, password_hash: str
    ) -> bool:
        stmt = (
            sa.update(users_table)
            .where(users_table.c.id == user_id)
            .values(password_hash=password_hash, updated_at=sa.func.now())
        )
        async with self._engine.begin() as conn:
            result = await conn.execute(stmt)
            return result.rowcount > 0

    async def confirm_user(self, user_id: uuid.UUID) -> bool:
        stmt = (
            sa.update(users_table)
            .where(
                sa.and_(
                    users_table.c.id == user_id,
                    users_table.c.email_confirmed == sa.false(),
                )
            )
            .values(email_confirmed=True, updated_at=sa.func.now())
        )
        async with self._engine.begin() as conn:
            result = await conn.execute(stmt)
            return result.rowcount > 0

    # --- API key methods ---

    async def get_api_key_by_hash(self, key_hash: str) -> ApiKeyRow | None:
        stmt = (
            sa.update(api_keys_table)
            .where(api_keys_table.c.key_hash == key_hash)
            .values(last_used_at=sa.func.now())
            .returning(*api_keys_table.c)
        )
        async with self._engine.begin() as conn:
            row = (await conn.execute(stmt)).mappings().one_or_none()
            if not row:
                return None
            return ApiKeyRow.from_row(row)

    async def list_api_keys(self, user_id: uuid.UUID) -> list[ApiKeyRow]:
        stmt = (
            sa.select(api_keys_table)
            .where(api_keys_table.c.user_id == user_id)
            .order_by(api_keys_table.c.created_at.desc())
        )
        async with self._engine.connect() as conn:
            rows = (await conn.execute(stmt)).mappings().all()
            return [ApiKeyRow.from_row(row) for row in rows]

    async def create_api_key(
        self, key_id: uuid.UUID, user_id: uuid.UUID, key_hash: str, name: str
    ) -> ApiKeyRow:
        stmt = (
            sa.insert(api_keys_table)
            .values(id=key_id, user_id=user_id, key_hash=key_hash, name=name)
            .returning(*api_keys_table.c)
        )
        async with self._engine.begin() as conn:
            row = (await conn.execute(stmt)).mappings().one()
            return ApiKeyRow.from_row(row)

    async def delete_api_key(
        self, user_id: uuid.UUID, key_id: uuid.UUID
    ) -> bool:
        stmt = (
            sa.delete(api_keys_table)
            .where(
                sa.and_(
                    api_keys_table.c.id == key_id,
                    api_keys_table.c.user_id == user_id,
                )
            )
        )
        async with self._engine.begin() as conn:
            result = await conn.execute(stmt)
            return result.rowcount > 0

    async def count_api_keys(self, user_id: uuid.UUID) -> int:
        stmt = (
            sa.select(sa.func.count())
            .select_from(api_keys_table)
            .where(api_keys_table.c.user_id == user_id)
        )
        async with self._engine.connect() as conn:
            return (await conn.execute(stmt)).scalar_one()

    # --- Session methods ---

    async def create_session(
        self,
        session_id: uuid.UUID,
        code: str,
        owner_id: uuid.UUID | None = None,
        name: str | None = None,
        visibility: str = "private",
        agent_mode: str = "auto",
    ) -> SessionRow:
        stmt = (
            sa.insert(sessions_table)
            .values(
                id=session_id, code=code, owner_id=owner_id, name=name,
                visibility=visibility, agent_mode=agent_mode,
            )
            .returning(*sessions_table.c)
        )
        async with self._engine.begin() as conn:
            row = (await conn.execute(stmt)).mappings().one()
            return SessionRow.from_row(row)

    async def get_session(self, session_id: uuid.UUID) -> SessionRow | None:
        stmt = sa.select(sessions_table).where(
            sessions_table.c.id == session_id
        )
        async with self._engine.connect() as conn:
            row = (await conn.execute(stmt)).mappings().one_or_none()
            if not row:
                return None
            return SessionRow.from_row(row)

    @staticmethod
    def _apply_session_search(stmt, search: str | None):
        if search:
            escaped = (
                search.replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_")
            )
            pattern = f"%{escaped}%"
            stmt = stmt.where(
                sa.or_(
                    sessions_table.c.name.ilike(pattern, escape="\\"),
                    sa.cast(sessions_table.c.id, sa.Text).ilike(
                        pattern, escape="\\"
                    ),
                )
            )
        return stmt

    async def list_sessions_by_owner(
        self,
        owner_id: uuid.UUID,
        limit: int = 50,
        offset: int = 0,
        search: str | None = None,
    ) -> list[SessionRow]:
        stmt = sa.select(sessions_table).where(
            sessions_table.c.owner_id == owner_id
        )
        stmt = self._apply_session_search(stmt, search)
        stmt = stmt.order_by(sessions_table.c.updated_at.desc()).limit(
            limit
        ).offset(offset)
        async with self._engine.connect() as conn:
            rows = (await conn.execute(stmt)).mappings().all()
            return [SessionRow.from_row(row) for row in rows]

    async def count_sessions_by_owner(
        self, owner_id: uuid.UUID, search: str | None = None
    ) -> int:
        stmt = (
            sa.select(sa.func.count())
            .select_from(sessions_table)
            .where(sessions_table.c.owner_id == owner_id)
        )
        stmt = self._apply_session_search(stmt, search)
        async with self._engine.connect() as conn:
            return (await conn.execute(stmt)).scalar_one()

    async def delete_session(
        self,
        session_id: uuid.UUID,
        owner_id: uuid.UUID,
    ) -> bool:
        stmt = sa.delete(sessions_table).where(
            sa.and_(
                sessions_table.c.id == session_id,
                sessions_table.c.owner_id == owner_id,
            )
        )
        async with self._engine.begin() as conn:
            result = await conn.execute(stmt)
            return result.rowcount > 0

    async def update_code(
        self,
        session_id: uuid.UUID,
        code: str,
        source: str,
        notify: bool = True,
    ) -> int:
        update_stmt = (
            sa.update(sessions_table)
            .where(sessions_table.c.id == session_id)
            .values(code=code, updated_at=sa.func.now())
        )

        next_version = (
            sa.select(
                sa.func.coalesce(sa.func.max(versions_table.c.version), 0) + 1
            )
            .where(versions_table.c.session_id == session_id)
            .scalar_subquery()
        )
        insert_stmt = (
            sa.insert(versions_table)
            .values(
                session_id=session_id,
                version=next_version,
                code=code,
                source=source,
            )
            .returning(versions_table.c.version)
        )

        async with self._engine.begin() as conn:
            await conn.execute(update_stmt)
            version = (await conn.execute(insert_stmt)).scalar_one()

            if notify:
                await conn.execute(
                    sa.text("SELECT pg_notify('strudel_sessions', :sid)"),
                    {"sid": str(session_id)},
                )

            return version

    async def update_playing(
        self,
        session_id: uuid.UUID,
        is_playing: bool,
        notify: bool = True,
    ):
        stmt = (
            sa.update(sessions_table)
            .where(sessions_table.c.id == session_id)
            .values(is_playing=is_playing, updated_at=sa.func.now())
        )
        async with self._engine.begin() as conn:
            await conn.execute(stmt)
            if notify:
                await conn.execute(
                    sa.text("SELECT pg_notify('strudel_sessions', :sid)"),
                    {"sid": str(session_id)},
                )

    async def rename_session(
        self,
        session_id: uuid.UUID,
        owner_id: uuid.UUID,
        name: str,
    ) -> bool:
        stmt = (
            sa.update(sessions_table)
            .where(
                sa.and_(
                    sessions_table.c.id == session_id,
                    sessions_table.c.owner_id == owner_id,
                )
            )
            .values(name=name, updated_at=sa.func.now())
        )
        async with self._engine.begin() as conn:
            result = await conn.execute(stmt)
            return result.rowcount > 0

    async def update_visibility(
        self,
        session_id: uuid.UUID,
        owner_id: uuid.UUID,
        visibility: str,
    ) -> bool:
        stmt = (
            sa.update(sessions_table)
            .where(
                sa.and_(
                    sessions_table.c.id == session_id,
                    sessions_table.c.owner_id == owner_id,
                )
            )
            .values(visibility=visibility, updated_at=sa.func.now())
        )
        async with self._engine.begin() as conn:
            result = await conn.execute(stmt)
            return result.rowcount > 0

    async def update_agent_mode(
        self,
        session_id: uuid.UUID,
        owner_id: uuid.UUID,
        agent_mode: str,
    ) -> bool:
        stmt = (
            sa.update(sessions_table)
            .where(
                sa.and_(
                    sessions_table.c.id == session_id,
                    sessions_table.c.owner_id == owner_id,
                )
            )
            .values(agent_mode=agent_mode, updated_at=sa.func.now())
        )
        async with self._engine.begin() as conn:
            result = await conn.execute(stmt)
            return result.rowcount > 0

    async def set_draft(
        self,
        session_id: uuid.UUID,
        draft_code: str,
    ) -> datetime:
        stmt = (
            sa.update(sessions_table)
            .where(sessions_table.c.id == session_id)
            .values(
                draft_code=draft_code,
                draft_created_at=sa.func.now(),
                updated_at=sa.func.now(),
            )
            .returning(sessions_table.c.draft_created_at)
        )
        async with self._engine.begin() as conn:
            ts = (await conn.execute(stmt)).scalar_one()
            await conn.execute(
                sa.text("SELECT pg_notify('strudel_sessions', :payload)"),
                {"payload": f'{{"sid":"{session_id}","event":"draft"}}'},
            )
            return ts

    async def clear_draft(self, session_id: uuid.UUID) -> None:
        stmt = (
            sa.update(sessions_table)
            .where(sessions_table.c.id == session_id)
            .values(
                draft_code=None,
                draft_created_at=None,
                updated_at=sa.func.now(),
            )
        )
        async with self._engine.begin() as conn:
            await conn.execute(stmt)
            await conn.execute(
                sa.text("SELECT pg_notify('strudel_sessions', :payload)"),
                {"payload": f'{{"sid":"{session_id}","event":"draft"}}'},
            )

    async def accept_draft(
        self, session_id: uuid.UUID, source: str = "agent",
        code_override: str | None = None,
    ) -> tuple[str, int]:
        """Atomically move draft_code → code, create a version, clear draft.

        If *code_override* is provided, use it instead of draft_code (user
        edited the draft before accepting).

        Returns (accepted_code, version_number).
        """
        next_version = (
            sa.select(
                sa.func.coalesce(sa.func.max(versions_table.c.version), 0) + 1
            )
            .where(versions_table.c.session_id == session_id)
            .scalar_subquery()
        )

        async with self._engine.begin() as conn:
            # Read the current draft with row lock to prevent concurrent accepts
            row = (
                await conn.execute(
                    sa.select(
                        sessions_table.c.draft_code,
                    ).where(
                        sessions_table.c.id == session_id
                    ).with_for_update()
                )
            ).one()
            if row.draft_code is None:
                raise ValueError("No pending draft")

            accepted_code = code_override if code_override is not None else row.draft_code

            # Move draft to code, clear draft
            await conn.execute(
                sa.update(sessions_table)
                .where(sessions_table.c.id == session_id)
                .values(
                    code=accepted_code,
                    draft_code=None,
                    draft_created_at=None,
                    updated_at=sa.func.now(),
                )
            )

            # Create version
            version = (
                await conn.execute(
                    sa.insert(versions_table)
                    .values(
                        session_id=session_id,
                        version=next_version,
                        code=accepted_code,
                        source=source,
                    )
                    .returning(versions_table.c.version)
                )
            ).scalar_one()

            # Notify
            await conn.execute(
                sa.text("SELECT pg_notify('strudel_sessions', :sid)"),
                {"sid": str(session_id)},
            )

            return accepted_code, version

    async def list_versions(
        self, session_id: uuid.UUID, limit: int = 20, offset: int = 0
    ) -> list[VersionRow]:
        stmt = (
            sa.select(versions_table)
            .where(versions_table.c.session_id == session_id)
            .order_by(versions_table.c.version.desc())
            .limit(limit)
            .offset(offset)
        )
        async with self._engine.connect() as conn:
            rows = (await conn.execute(stmt)).mappings().all()
            return [VersionRow.from_row(row) for row in rows]

    async def get_version(
        self, session_id: uuid.UUID, version: int
    ) -> VersionRow | None:
        stmt = sa.select(versions_table).where(
            sa.and_(
                versions_table.c.session_id == session_id,
                versions_table.c.version == version,
            )
        )
        async with self._engine.connect() as conn:
            row = (await conn.execute(stmt)).mappings().one_or_none()
            if not row:
                return None
            return VersionRow.from_row(row)

    async def get_latest_agent_version(
        self, session_id: uuid.UUID
    ) -> VersionRow | None:
        stmt = (
            sa.select(versions_table)
            .where(
                sa.and_(
                    versions_table.c.session_id == session_id,
                    versions_table.c.source == "agent",
                )
            )
            .order_by(versions_table.c.version.desc())
            .limit(1)
        )
        async with self._engine.connect() as conn:
            row = (await conn.execute(stmt)).mappings().one_or_none()
            if not row:
                return None
            return VersionRow.from_row(row)

    async def get_version_count(self, session_id: uuid.UUID) -> int:
        stmt = (
            sa.select(sa.func.count())
            .select_from(versions_table)
            .where(versions_table.c.session_id == session_id)
        )
        async with self._engine.connect() as conn:
            return (await conn.execute(stmt)).scalar_one()

    # --- Piece methods ---

    async def upsert_piece(
        self,
        piece_id: uuid.UUID,
        session_id: uuid.UUID,
        user_id: uuid.UUID,
        title: str,
        description: str | None,
        code: str,
        tags: list[str],
    ) -> PieceRow:
        from sqlalchemy.dialects.postgresql import insert as pg_insert

        stmt = (
            pg_insert(pieces_table)
            .values(
                id=piece_id,
                session_id=session_id,
                user_id=user_id,
                title=title,
                description=description,
                code=code,
                tags=tags,
            )
            .on_conflict_do_update(
                index_elements=["session_id"],
                set_={
                    "title": title,
                    "description": description,
                    "code": code,
                    "tags": tags,
                    "is_published": True,
                    "updated_at": sa.func.now(),
                },
            )
            .returning(*pieces_table.c)
        )
        async with self._engine.begin() as conn:
            row = (await conn.execute(stmt)).mappings().one()
            return PieceRow.from_row(row)

    async def unpublish_piece(
        self, session_id: uuid.UUID, user_id: uuid.UUID
    ) -> bool:
        stmt = (
            sa.update(pieces_table)
            .where(
                sa.and_(
                    pieces_table.c.session_id == session_id,
                    pieces_table.c.user_id == user_id,
                    pieces_table.c.is_published == sa.true(),
                )
            )
            .values(is_published=False, updated_at=sa.func.now())
        )
        async with self._engine.begin() as conn:
            result = await conn.execute(stmt)
            return result.rowcount > 0

    async def get_piece_by_id(
        self, piece_id: uuid.UUID, viewer_id: uuid.UUID | None = None
    ) -> PieceDetailRow | None:
        like_count_sq = (
            sa.select(sa.func.count())
            .select_from(piece_likes_table)
            .where(piece_likes_table.c.piece_id == pieces_table.c.id)
            .correlate(pieces_table)
            .scalar_subquery()
            .label("like_count")
        )
        if viewer_id:
            viewer_liked_sq = (
                sa.select(sa.func.count())
                .select_from(piece_likes_table)
                .where(
                    sa.and_(
                        piece_likes_table.c.piece_id == pieces_table.c.id,
                        piece_likes_table.c.user_id == viewer_id,
                    )
                )
                .correlate(pieces_table)
                .scalar_subquery()
                .label("viewer_has_liked")
            )
        else:
            viewer_liked_sq = sa.literal(0).label("viewer_has_liked")
        stmt = (
            sa.select(
                pieces_table,
                users_table.c.username.label("author_username"),
                users_table.c.avatar.label("author_avatar"),
                like_count_sq,
                viewer_liked_sq,
            )
            .select_from(
                pieces_table.join(
                    users_table, pieces_table.c.user_id == users_table.c.id
                )
            )
            .where(
                sa.and_(
                    pieces_table.c.id == piece_id,
                    pieces_table.c.is_published == sa.true(),
                )
            )
        )
        async with self._engine.connect() as conn:
            row = (await conn.execute(stmt)).mappings().one_or_none()
            if not row:
                return None
            return PieceDetailRow.from_row(row)

    async def get_piece_by_session_id(
        self, session_id: uuid.UUID
    ) -> PieceRow | None:
        stmt = sa.select(pieces_table).where(
            pieces_table.c.session_id == session_id
        )
        async with self._engine.connect() as conn:
            row = (await conn.execute(stmt)).mappings().one_or_none()
            if not row:
                return None
            return PieceRow.from_row(row)

    async def list_pieces(
        self,
        sort: str = "recent",
        tags: list[str] | None = None,
        search: str | None = None,
        limit: int = 20,
        offset: int = 0,
        viewer_id: uuid.UUID | None = None,
    ) -> list[PieceListRow]:
        # Select specific columns — exclude code for list queries
        list_columns = [
            c for c in pieces_table.c if c.key != "code"
        ]
        like_count_sq = (
            sa.select(sa.func.count())
            .select_from(piece_likes_table)
            .where(piece_likes_table.c.piece_id == pieces_table.c.id)
            .correlate(pieces_table)
            .scalar_subquery()
            .label("like_count")
        )
        if viewer_id:
            viewer_liked_sq = (
                sa.select(sa.func.count())
                .select_from(piece_likes_table)
                .where(
                    sa.and_(
                        piece_likes_table.c.piece_id == pieces_table.c.id,
                        piece_likes_table.c.user_id == viewer_id,
                    )
                )
                .correlate(pieces_table)
                .scalar_subquery()
                .label("viewer_has_liked")
            )
        else:
            viewer_liked_sq = sa.literal(0).label("viewer_has_liked")
        stmt = (
            sa.select(
                *list_columns,
                users_table.c.username.label("author_username"),
                users_table.c.avatar.label("author_avatar"),
                like_count_sq,
                viewer_liked_sq,
            )
            .select_from(
                pieces_table.join(
                    users_table, pieces_table.c.user_id == users_table.c.id
                )
            )
            .where(pieces_table.c.is_published == sa.true())
        )

        if tags:
            for tag in tags:
                stmt = stmt.where(
                    pieces_table.c.tags.any(tag, operator=sa.sql.operators.eq)
                )
        if search:
            escaped = (
                search.replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_")
            )
            pattern = f"%{escaped}%"
            stmt = stmt.where(
                sa.or_(
                    pieces_table.c.title.ilike(pattern, escape="\\"),
                    pieces_table.c.description.ilike(pattern, escape="\\"),
                )
            )

        if sort == "played":
            stmt = stmt.order_by(pieces_table.c.play_count.desc())
        elif sort == "liked":
            stmt = stmt.order_by(like_count_sq.desc())
        else:
            stmt = stmt.order_by(pieces_table.c.published_at.desc())

        stmt = stmt.limit(limit).offset(offset)
        async with self._engine.connect() as conn:
            rows = (await conn.execute(stmt)).mappings().all()
            return [PieceListRow.from_row(row) for row in rows]

    async def count_pieces(
        self,
        tags: list[str] | None = None,
        search: str | None = None,
    ) -> int:
        stmt = (
            sa.select(sa.func.count())
            .select_from(pieces_table)
            .where(pieces_table.c.is_published == sa.true())
        )

        if tags:
            for tag in tags:
                stmt = stmt.where(
                    pieces_table.c.tags.any(tag, operator=sa.sql.operators.eq)
                )
        if search:
            escaped = (
                search.replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_")
            )
            pattern = f"%{escaped}%"
            stmt = stmt.where(
                sa.or_(
                    pieces_table.c.title.ilike(pattern, escape="\\"),
                    pieces_table.c.description.ilike(pattern, escape="\\"),
                )
            )

        async with self._engine.connect() as conn:
            return (await conn.execute(stmt)).scalar_one()

    async def list_featured_pieces(
        self, limit: int = 8, viewer_id: uuid.UUID | None = None
    ) -> list[PieceListRow]:
        list_columns = [
            c for c in pieces_table.c if c.key != "code"
        ]
        like_count_sq = (
            sa.select(sa.func.count())
            .select_from(piece_likes_table)
            .where(piece_likes_table.c.piece_id == pieces_table.c.id)
            .correlate(pieces_table)
            .scalar_subquery()
            .label("like_count")
        )
        if viewer_id:
            viewer_liked_sq = (
                sa.select(sa.func.count())
                .select_from(piece_likes_table)
                .where(
                    sa.and_(
                        piece_likes_table.c.piece_id == pieces_table.c.id,
                        piece_likes_table.c.user_id == viewer_id,
                    )
                )
                .correlate(pieces_table)
                .scalar_subquery()
                .label("viewer_has_liked")
            )
        else:
            viewer_liked_sq = sa.literal(0).label("viewer_has_liked")
        stmt = (
            sa.select(
                *list_columns,
                users_table.c.username.label("author_username"),
                users_table.c.avatar.label("author_avatar"),
                like_count_sq,
                viewer_liked_sq,
            )
            .select_from(
                pieces_table.join(
                    users_table, pieces_table.c.user_id == users_table.c.id
                )
            )
            .where(
                sa.and_(
                    pieces_table.c.featured == sa.true(),
                    pieces_table.c.is_published == sa.true(),
                )
            )
            .order_by(pieces_table.c.play_count.desc())
            .limit(limit)
        )
        async with self._engine.connect() as conn:
            rows = (await conn.execute(stmt)).mappings().all()
            return [PieceListRow.from_row(row) for row in rows]

    async def list_popular_tags(
        self, limit: int = 30
    ) -> list[dict]:
        tag_col = sa.func.unnest(pieces_table.c.tags).label("tag")
        stmt = (
            sa.select(
                tag_col,
                sa.func.count().label("count"),
            )
            .select_from(pieces_table)
            .group_by(sa.text("tag"))
            .order_by(sa.text("count DESC"))
            .limit(limit)
        )
        async with self._engine.connect() as conn:
            rows = (await conn.execute(stmt)).mappings().all()
            return [{"tag": row["tag"], "count": row["count"]} for row in rows]

    async def increment_play_count(self, piece_id: uuid.UUID) -> bool:
        stmt = (
            sa.update(pieces_table)
            .where(
                sa.and_(
                    pieces_table.c.id == piece_id,
                    pieces_table.c.is_published == sa.true(),
                )
            )
            .values(play_count=pieces_table.c.play_count + 1)
        )
        async with self._engine.begin() as conn:
            result = await conn.execute(stmt)
            return result.rowcount > 0

    async def toggle_like(
        self, piece_id: uuid.UUID, user_id: uuid.UUID, liked: bool
    ) -> bool:
        """Insert or delete a like row. Returns True if piece exists."""
        exists_stmt = (
            sa.select(sa.literal(1))
            .select_from(pieces_table)
            .where(
                sa.and_(
                    pieces_table.c.id == piece_id,
                    pieces_table.c.is_published == sa.true(),
                )
            )
        )
        async with self._engine.begin() as conn:
            exists = (await conn.execute(exists_stmt)).scalar_one_or_none()
            if not exists:
                return False
            if liked:
                from sqlalchemy.dialects.postgresql import insert as pg_insert

                stmt = (
                    pg_insert(piece_likes_table)
                    .values(piece_id=piece_id, user_id=user_id)
                    .on_conflict_do_nothing()
                )
            else:
                stmt = sa.delete(piece_likes_table).where(
                    sa.and_(
                        piece_likes_table.c.piece_id == piece_id,
                        piece_likes_table.c.user_id == user_id,
                    )
                )
            await conn.execute(stmt)
            return True

    async def get_published_session_ids(
        self, session_ids: list[uuid.UUID]
    ) -> set[uuid.UUID]:
        if not session_ids:
            return set()
        stmt = sa.select(pieces_table.c.session_id).where(
            sa.and_(
                pieces_table.c.session_id.in_(session_ids),
                pieces_table.c.is_published == sa.true(),
            )
        )
        async with self._engine.connect() as conn:
            rows = (await conn.execute(stmt)).scalars().all()
            return set(rows)

    async def get_piece_code(self, piece_id: uuid.UUID) -> str | None:
        stmt = sa.select(pieces_table.c.code).where(
            pieces_table.c.id == piece_id
        )
        async with self._engine.connect() as conn:
            return (await conn.execute(stmt)).scalar_one_or_none()
