import { authFetch } from "@/lib/authFetch";
import { API_CONFIG } from "@/api_config";
import type { AuditLogDto } from "./types/auditLog";

type ApiConfig = {
  API_URL?: string;
  Document_API_URL?: string;
};

function getBaseApiUrl(): string {
  const cfg = API_CONFIG as ApiConfig;

  // ปกติของคุณจะเป็น http://localhost:5263/api/
  const base = cfg.API_URL ?? cfg.Document_API_URL ?? "";
  if (!base) throw new Error("API base URL is missing in API_CONFIG (API_URL / Document_API_URL).");

  return base.endsWith("/") ? base : `${base}/`;
}

async function getJson<T>(url: string): Promise<T> {
  const res = await authFetch(url);
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Request failed (${res.status}): ${text}`);
  }
  return (await res.json()) as T;
}

export function getAuditLogs(params?: {
  documentId?: number;
  userId?: number;
  take?: number;
}): Promise<AuditLogDto[]> {
  const base = getBaseApiUrl();
  const qs = new URLSearchParams();
  if (params?.documentId != null) qs.set("documentId", String(params.documentId));
  if (params?.userId != null) qs.set("userId", String(params.userId));
  if (params?.take != null) qs.set("take", String(params.take));
  const url = `${base}AuditLogs${qs.toString() ? `?${qs.toString()}` : ""}`;
  return getJson<AuditLogDto[]>(url);
}

export function getAuditLogsByDocument(documentId: number, take = 200): Promise<AuditLogDto[]> {
  const base = getBaseApiUrl();
  const qs = new URLSearchParams({ take: String(take) });
  return getJson<AuditLogDto[]>(`${base}AuditLogs/documents/${documentId}?${qs.toString()}`);
}

export function getAuditLogsByUser(userId: number, take = 200): Promise<AuditLogDto[]> {
  const base = getBaseApiUrl();
  const qs = new URLSearchParams({ take: String(take) });
  return getJson<AuditLogDto[]>(`${base}AuditLogs/users/${userId}?${qs.toString()}`);
}

export function getLatestPerDocument(take = 200): Promise<AuditLogDto[]> {
  const base = getBaseApiUrl();
  const qs = new URLSearchParams({ take: String(take) });
  return getJson<AuditLogDto[]>(`${base}AuditLogs/latest-per-document?${qs.toString()}`);
}
