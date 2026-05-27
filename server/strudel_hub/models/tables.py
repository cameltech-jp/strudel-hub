import sqlalchemy as sa

metadata = sa.MetaData()

users_table = sa.Table(
    "users",
    metadata,
    sa.Column("id", sa.UUID(as_uuid=True), primary_key=True),
    sa.Column("email", sa.String(255), nullable=False, unique=True),
    sa.Column("password_hash", sa.Text, nullable=False),
    sa.Column(
        "email_confirmed",
        sa.Boolean,
        nullable=False,
        server_default=sa.true(),
    ),
    sa.Column("username", sa.String(30), nullable=False),
    sa.Column("avatar", sa.Text, nullable=True),
    sa.Column(
        "created_at",
        sa.TIMESTAMP(timezone=True),
        nullable=False,
        server_default=sa.func.now(),
    ),
    sa.Column(
        "updated_at",
        sa.TIMESTAMP(timezone=True),
        nullable=False,
        server_default=sa.func.now(),
    ),
)

api_keys_table = sa.Table(
    "api_keys",
    metadata,
    sa.Column("id", sa.UUID(as_uuid=True), primary_key=True),
    sa.Column(
        "user_id",
        sa.UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    ),
    sa.Column("key_hash", sa.String(64), nullable=False, unique=True),
    sa.Column("name", sa.String(100), nullable=False),
    sa.Column(
        "created_at",
        sa.TIMESTAMP(timezone=True),
        nullable=False,
        server_default=sa.func.now(),
    ),
    sa.Column("last_used_at", sa.TIMESTAMP(timezone=True), nullable=True),
)

sa.Index("idx_api_keys_key_hash", api_keys_table.c.key_hash, unique=True)
sa.Index("idx_api_keys_user_id", api_keys_table.c.user_id)

sessions_table = sa.Table(
    "strudel_sessions",
    metadata,
    sa.Column("id", sa.UUID(as_uuid=True), primary_key=True),
    sa.Column(
        "owner_id",
        sa.UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    ),
    sa.Column("name", sa.String(100), nullable=True),
    sa.Column("code", sa.Text, nullable=False, server_default=""),
    sa.Column("is_playing", sa.Boolean, nullable=False, server_default=sa.false()),
    sa.Column(
        "visibility",
        sa.String(20),
        sa.CheckConstraint("visibility IN ('private', 'public_read', 'public_all')"),
        nullable=False,
        server_default="private",
    ),
    sa.Column(
        "created_at",
        sa.TIMESTAMP(timezone=True),
        nullable=False,
        server_default=sa.func.now(),
    ),
    sa.Column(
        "agent_mode",
        sa.String(10),
        sa.CheckConstraint("agent_mode IN ('auto', 'review')"),
        nullable=False,
        server_default="auto",
    ),
    sa.Column("draft_code", sa.Text, nullable=True),
    sa.Column(
        "draft_created_at",
        sa.TIMESTAMP(timezone=True),
        nullable=True,
    ),
    sa.Column(
        "updated_at",
        sa.TIMESTAMP(timezone=True),
        nullable=False,
        server_default=sa.func.now(),
    ),
)

sa.Index("idx_sessions_owner", sessions_table.c.owner_id)

versions_table = sa.Table(
    "strudel_session_versions",
    metadata,
    sa.Column("id", sa.BigInteger, primary_key=True, autoincrement=True),
    sa.Column(
        "session_id",
        sa.UUID(as_uuid=True),
        sa.ForeignKey("strudel_sessions.id", ondelete="CASCADE"),
        nullable=False,
    ),
    sa.Column("version", sa.Integer, nullable=False),
    sa.Column("code", sa.Text, nullable=False),
    sa.Column(
        "source",
        sa.String(10),
        sa.CheckConstraint("source IN ('agent', 'browser')"),
        nullable=False,
    ),
    sa.Column(
        "created_at",
        sa.TIMESTAMP(timezone=True),
        nullable=False,
        server_default=sa.func.now(),
    ),
    sa.UniqueConstraint("session_id", "version"),
)

sa.Index(
    "idx_versions_session",
    versions_table.c.session_id,
    versions_table.c.version.desc(),
)

pieces_table = sa.Table(
    "pieces",
    metadata,
    sa.Column("id", sa.UUID(as_uuid=True), primary_key=True),
    sa.Column(
        "session_id",
        sa.UUID(as_uuid=True),
        sa.ForeignKey("strudel_sessions.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    ),
    sa.Column(
        "user_id",
        sa.UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    ),
    sa.Column("title", sa.String(200), nullable=False),
    sa.Column("description", sa.Text, nullable=True),
    sa.Column("code", sa.Text, nullable=False),
    sa.Column("tags", sa.ARRAY(sa.Text), nullable=False, server_default="{}"),
    sa.Column("play_count", sa.Integer, nullable=False, server_default="0"),
    sa.Column(
        "featured", sa.Boolean, nullable=False, server_default=sa.false()
    ),
    sa.Column(
        "is_published", sa.Boolean, nullable=False, server_default=sa.true()
    ),
    sa.Column(
        "published_at",
        sa.TIMESTAMP(timezone=True),
        nullable=False,
        server_default=sa.func.now(),
    ),
    sa.Column(
        "updated_at",
        sa.TIMESTAMP(timezone=True),
        nullable=False,
        server_default=sa.func.now(),
    ),
)

sa.Index("idx_pieces_published_at", pieces_table.c.published_at.desc())
sa.Index("idx_pieces_play_count", pieces_table.c.play_count.desc())
sa.Index("idx_pieces_user_id", pieces_table.c.user_id)
sa.Index("idx_pieces_tags", pieces_table.c.tags, postgresql_using="gin")

piece_likes_table = sa.Table(
    "piece_likes",
    metadata,
    sa.Column(
        "piece_id",
        sa.UUID(as_uuid=True),
        sa.ForeignKey("pieces.id", ondelete="CASCADE"),
        nullable=False,
    ),
    sa.Column(
        "user_id",
        sa.UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    ),
    sa.Column(
        "created_at",
        sa.TIMESTAMP(timezone=True),
        nullable=False,
        server_default=sa.func.now(),
    ),
    sa.PrimaryKeyConstraint("piece_id", "user_id"),
)

sa.Index("idx_piece_likes_user_id", piece_likes_table.c.user_id)
