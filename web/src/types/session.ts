export interface SessionState {
  code: string;
  isPlaying: boolean;
}

export interface SSEUpdateEvent {
  type: "update";
  code: string;
  isPlaying: boolean;
}

export interface SSEDraftEvent {
  type: "draft";
  draftCode: string | null;
  draftCreatedAt: string | null;
}

export interface SSEDeletedEvent {
  type: "deleted";
}

export type SSEEvent = SSEUpdateEvent | SSEDraftEvent | SSEDeletedEvent;

export interface VersionItem {
  version: number;
  source: "agent" | "browser";
  created_at: string;
}

export interface VersionDetail extends VersionItem {
  code: string;
}

export interface VersionListResponse {
  versions: VersionItem[];
  total: number;
}
