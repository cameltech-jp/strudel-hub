const API_BASE = "/api";

async function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, { credentials: "include", ...init });
  if (res.status === 401 && !url.includes("/auth/")) {
    window.location.href = "/login";
    throw new Error("Unauthorized");
  }
  return res;
}

// --- Auth ---

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  avatar: string | null;
}

export async function login(
  email: string,
  password: string,
): Promise<AuthUser> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (res.status === 403) {
    const data = await res.json().catch(() => ({}));
    if (data.error === "unconfirmed") {
      const err = new Error("UNCONFIRMED_EMAIL") as Error & {
        unconfirmed: boolean;
        email: string;
      };
      err.unconfirmed = true;
      err.email = data.email;
      throw err;
    }
  }
  if (res.status === 401)
    throw new Error("Invalid email or password");
  if (!res.ok) throw new Error("Login failed");
  return res.json();
}

export async function register(
  email: string,
  password: string,
): Promise<void> {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (res.status === 400) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Registration failed");
  }
  if (!res.ok) throw new Error("Registration failed");
}

export async function confirmEmail(token: string): Promise<AuthUser> {
  const res = await fetch(`${API_BASE}/auth/confirm`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Confirmation failed");
  }
  return res.json();
}

export async function resendConfirmation(email: string): Promise<void> {
  await fetch(`${API_BASE}/auth/resend-confirmation`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
}

export async function forgotPassword(email: string): Promise<void> {
  await fetch(`${API_BASE}/auth/forgot-password`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(
  token: string,
  newPassword: string,
): Promise<void> {
  const res = await fetch(`${API_BASE}/auth/reset-password`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, new_password: newPassword }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Password reset failed");
  }
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const res = await fetch(`${API_BASE}/auth/change-password`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
    }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Failed to change password");
  }
}

export async function updateProfile(
  data: { username?: string },
): Promise<AuthUser> {
  const res = await apiFetch(`${API_BASE}/auth/profile`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Failed to update profile");
  }
  return res.json();
}

export async function uploadAvatar(file: Blob): Promise<AuthUser> {
  const form = new FormData();
  form.append("file", file, "avatar.webp");
  const res = await apiFetch(`${API_BASE}/auth/avatar`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Failed to upload avatar");
  }
  return res.json();
}

export async function deleteAvatar(): Promise<AuthUser> {
  const res = await apiFetch(`${API_BASE}/auth/avatar`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Failed to delete avatar");
  }
  return res.json();
}

export async function logout(): Promise<void> {
  await fetch(`${API_BASE}/auth/logout`, {
    method: "POST",
    credentials: "include",
  });
}

export async function getMe(): Promise<AuthUser | null> {
  const res = await fetch(`${API_BASE}/auth/me`, {
    credentials: "include",
  });
  if (res.status === 401) return null;
  if (!res.ok) return null;
  return res.json();
}

// --- Sessions ---

export type SessionVisibility = "private" | "public_read" | "public_all";
export type AgentMode = "auto" | "review";

export async function createSession(
  pieceId?: string,
): Promise<{ id: string }> {
  const init: RequestInit = { method: "POST" };
  if (pieceId) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify({ piece_id: pieceId });
  }
  const res = await apiFetch(`${API_BASE}/sessions`, init);
  if (!res.ok) throw new Error("Failed to create session");
  return res.json();
}

export interface SessionSummary {
  id: string;
  name: string | null;
  code: string;
  is_playing: boolean;
  visibility: SessionVisibility;
  published: boolean;
  created_at: string;
  updated_at: string;
}

export interface SessionDetail {
  id: string;
  name: string | null;
  owner_id: string | null;
  visibility: SessionVisibility;
  agent_mode: AgentMode;
  draft_code: string | null;
  draft_created_at: string | null;
  created_at: string;
}

export async function listSessions(
  limit = 10,
  offset = 0,
  q?: string,
): Promise<{ sessions: SessionSummary[]; total: number }> {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  if (q) params.set("q", q);
  const res = await apiFetch(`${API_BASE}/sessions?${params}`);
  if (!res.ok) throw new Error("Failed to list sessions");
  return res.json();
}

export async function getSession(
  sessionId: string,
): Promise<SessionDetail> {
  const res = await apiFetch(`${API_BASE}/sessions/${sessionId}`);
  if (!res.ok) throw new Error("Failed to get session");
  return res.json();
}

export async function deleteSession(sessionId: string): Promise<void> {
  const res = await apiFetch(`${API_BASE}/sessions/${sessionId}`, {
    method: "DELETE",
  });
  if (!res.ok && res.status !== 204)
    throw new Error("Failed to delete session");
}

export async function updateSessionSettings(
  sessionId: string,
  data: { name?: string; visibility?: SessionVisibility; agent_mode?: AgentMode },
): Promise<SessionDetail> {
  const res = await apiFetch(`${API_BASE}/sessions/${sessionId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to update session");
  return res.json();
}

export async function getSessionStatus(
  sessionId: string,
): Promise<{ code: string; isPlaying: boolean }> {
  const res = await apiFetch(`${API_BASE}/sessions/${sessionId}/status`);
  if (!res.ok) throw new Error("Failed to get session status");
  return res.json();
}

export async function syncSession(
  sessionId: string,
  data: { code?: string; isPlaying?: boolean },
): Promise<void> {
  const res = await apiFetch(`${API_BASE}/sessions/${sessionId}/sync`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to sync session");
}

export async function fetchVersions(
  sessionId: string,
  limit = 20,
  offset = 0,
): Promise<{
  versions: Array<{
    version: number;
    source: "agent" | "browser";
    created_at: string;
  }>;
  total: number;
}> {
  const res = await apiFetch(
    `${API_BASE}/sessions/${sessionId}/versions?limit=${limit}&offset=${offset}`,
  );
  if (!res.ok) throw new Error("Failed to fetch versions");
  return res.json();
}

export async function fetchVersion(
  sessionId: string,
  version: number,
): Promise<{
  version: number;
  code: string;
  source: string;
  created_at: string;
}> {
  const res = await apiFetch(
    `${API_BASE}/sessions/${sessionId}/versions/${version}`,
  );
  if (!res.ok) throw new Error("Failed to fetch version");
  return res.json();
}

export function getSSEUrl(sessionId: string): string {
  return `${API_BASE}/sessions/${sessionId}/events`;
}

export async function acceptDraft(
  sessionId: string,
  code?: string,
): Promise<{ code: string; version: number }> {
  const opts: RequestInit = { method: "POST" };
  if (code !== undefined) {
    opts.headers = { "Content-Type": "application/json" };
    opts.body = JSON.stringify({ code });
  }
  const res = await apiFetch(
    `${API_BASE}/sessions/${sessionId}/draft/accept`,
    opts,
  );
  if (!res.ok) throw new Error("Failed to accept draft");
  return res.json();
}

export async function declineDraft(sessionId: string): Promise<void> {
  const res = await apiFetch(
    `${API_BASE}/sessions/${sessionId}/draft/decline`,
    { method: "POST" },
  );
  if (!res.ok && res.status !== 204) throw new Error("Failed to decline draft");
}

// --- API Keys ---

export interface ApiKey {
  id: string;
  name: string;
  created_at: string;
  last_used_at: string | null;
}

export interface ApiKeyWithSecret extends ApiKey {
  key: string;
}

export async function listApiKeys(): Promise<{ keys: ApiKey[] }> {
  const res = await apiFetch(`${API_BASE}/keys`);
  if (!res.ok) throw new Error("Failed to list API keys");
  return res.json();
}

export async function createApiKey(
  name: string,
): Promise<ApiKeyWithSecret> {
  const res = await apiFetch(`${API_BASE}/keys`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Failed to create API key");
  }
  return res.json();
}

export async function deleteApiKey(keyId: string): Promise<void> {
  const res = await apiFetch(`${API_BASE}/keys/${keyId}`, {
    method: "DELETE",
  });
  if (!res.ok && res.status !== 204)
    throw new Error("Failed to delete API key");
}

// --- Gallery / Pieces ---

export interface PieceAuthor {
  id: string;
  username: string;
  avatar: string | null;
}

export interface PieceSummary {
  id: string;
  session_id: string;
  title: string;
  description: string | null;
  tags: string[];
  play_count: number;
  like_count: number;
  featured: boolean;
  published_at: string;
  updated_at: string;
  author: PieceAuthor;
  viewer_has_liked: boolean;
}

export interface PieceDetail extends PieceSummary {
  code: string;
}

export interface SessionPiece {
  id: string;
  title: string;
  description: string | null;
  tags: string[];
  play_count: number;
  is_published: boolean;
  published_at: string;
}

export async function publishSession(
  sessionId: string,
  data: { title: string; description?: string; tags?: string[] },
): Promise<SessionPiece> {
  const res = await apiFetch(`${API_BASE}/sessions/${sessionId}/publish`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || "Failed to publish");
  }
  return res.json();
}

export async function unpublishSession(sessionId: string): Promise<void> {
  const res = await apiFetch(`${API_BASE}/sessions/${sessionId}/publish`, {
    method: "DELETE",
  });
  if (!res.ok && res.status !== 204)
    throw new Error("Failed to unpublish");
}

export async function getSessionPiece(
  sessionId: string,
): Promise<SessionPiece | null> {
  const res = await apiFetch(`${API_BASE}/sessions/${sessionId}/piece`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Failed to get session piece");
  return res.json();
}

export async function listPieces(params: {
  sort?: string;
  tags?: string[];
  q?: string;
  page?: number;
  limit?: number;
}): Promise<{ pieces: PieceSummary[]; total: number; page: number }> {
  const qs = new URLSearchParams();
  if (params.sort) qs.set("sort", params.sort);
  if (params.tags) {
    for (const t of params.tags) qs.append("tag", t);
  }
  if (params.q) qs.set("q", params.q);
  if (params.page != null) qs.set("page", String(params.page));
  if (params.limit != null) qs.set("limit", String(params.limit));
  const res = await fetch(`${API_BASE}/explore?${qs}`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to list pieces");
  return res.json();
}

export async function getFeaturedPieces(): Promise<PieceSummary[]> {
  const res = await fetch(`${API_BASE}/explore/featured`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to get featured pieces");
  const data = await res.json();
  return data.pieces;
}

export async function getPopularTags(): Promise<
  { tag: string; count: number }[]
> {
  const res = await fetch(`${API_BASE}/explore/tags`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to get tags");
  const data = await res.json();
  return data.tags;
}

export async function getPiece(pieceId: string): Promise<PieceDetail> {
  const res = await fetch(`${API_BASE}/pieces/${pieceId}`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to get piece");
  return res.json();
}

export async function incrementPlayCount(pieceId: string): Promise<void> {
  fetch(`${API_BASE}/pieces/${pieceId}/play`, {
    method: "POST",
    credentials: "include",
  }).catch(() => {});
}

export async function likePiece(pieceId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/pieces/${pieceId}/like`, {
    method: "POST",
    credentials: "include",
  });
  if (!res.ok && res.status !== 204) throw new Error("Failed to like piece");
}

export async function unlikePiece(pieceId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/pieces/${pieceId}/like`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok && res.status !== 204) throw new Error("Failed to unlike piece");
}
