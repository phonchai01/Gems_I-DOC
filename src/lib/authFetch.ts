// src/lib/authFetch.ts
import { API_CONFIG } from "@/api_config";

function joinUrl(base: string, path: string) {
  const b = String(base ?? "").trim();
  const p = String(path ?? "").trim();

  if (!b) return p;
  if (!p) return b;

  const baseFixed = b.endsWith("/") ? b : `${b}/`;
  const pathFixed = p.startsWith("/") ? p.slice(1) : p;
  return `${baseFixed}${pathFixed}`;
}

function tryParseJson(text: string) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function readErrorBody(res: Response) {
  const ct = res.headers.get("content-type") ?? "";
  const text = await res.text().catch(() => "");
  const json =
    ct.includes("application/json") || ct.includes("application/problem+json")
      ? tryParseJson(text)
      : tryParseJson(text);

  return { contentType: ct, text, json };
}

function pickErrorMessage(json: any, text: string, status: number) {
  // ✅ เอา “สาเหตุจริง” ก่อนเสมอ
  const base = json?.baseException;
  const inner = json?.inner;
  const details = json?.details;

  // message ของ backend มักเป็นข้อความกว้าง ๆ เช่น "สร้างโฟลเดอร์ไม่สำเร็จ"
  // เราเลยเอา stage มาประกอบด้วย เพื่อไล่จุดพังได้
  const message = json?.message || json?.error || json?.title;

  if (base) return String(base);
  if (inner) return String(inner);
  if (details) return String(details);

  if (message && json?.stage) return `${message} (stage: ${json.stage})`;
  if (message) return String(message);

  if (text) return String(text);

  return `HTTP ${status}`;
}

export class ApiError extends Error {
  status?: number;
  url: string;
  body: any;
  rawText?: string;

  constructor(
    message: string,
    init: { status?: number; url: string; body?: any; rawText?: string }
  ) {
    super(message);
    this.name = "ApiError";
    this.status = init.status;
    this.url = init.url;
    this.body = init.body ?? null;
    this.rawText = init.rawText;
  }
}

export async function authFetch(input: string, init: RequestInit = {}) {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const raw = String(input ?? "").trim();
  const isAbsolute = /^https?:\/\//i.test(raw);

  const path = raw.replace(/^\/+/, "");
  const url = isAbsolute ? raw : joinUrl(API_CONFIG.BASE_URL, path);

  const headers = new Headers(init.headers ?? {});

  if (!headers.has("Accept")) headers.set("Accept", "application/json");

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const body = init.body as any;
  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;

  if (isFormData) {
    if (headers.has("Content-Type")) headers.delete("Content-Type");
  } else {
    if (typeof body === "string" && body.length > 0 && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
  }

  let res: Response;
  try {
    res = await fetch(url, { ...init, headers });
  } catch (e: any) {
    const msg = e?.message ?? String(e);
    console.error("API fetch failed:", JSON.stringify({ url, message: msg }, null, 2));
    throw new ApiError("Fetch failed", { url, rawText: msg });
  }

  if (!res.ok) {
    const err = await readErrorBody(res);

    // กัน log ยาวเกิน (เผื่อ server ส่ง html ทั้งหน้า)
    const rawTextPreview = err.text ? String(err.text).slice(0, 2000) : "";

    console.error(
      "API error:",
      JSON.stringify(
        {
          status: res.status,
          statusText: res.statusText,
          url,
          contentType: err.contentType,
          body: err.json,
          rawTextPreview: err.json ? "" : rawTextPreview,
        },
        null,
        2
      )
    );

    // ✅ ใช้ตัวนี้แทนเดิม
    const msg = pickErrorMessage(err.json, err.text, res.status);

    throw new ApiError(msg, {
      status: res.status,
      url,
      body: err.json,
      rawText: err.text,
    });
  }

  return res;
}
