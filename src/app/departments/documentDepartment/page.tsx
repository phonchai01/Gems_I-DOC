// src/app/documents/documentDepartment/page.tsx
"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import Swal from "sweetalert2";
import ActionMenu from "@/app/components/documents/ActionMenu";
import { authFetch } from "@/lib/authFetch";
import { API_CONFIG } from "@/api_config";
import { DepartmentBadge } from "../../components/department/DepartmentBadge";
import {
  Folder as FolderIcon,
  File as FileIcon,
  FileText,
  FileSpreadsheet,
  FileImage,
  FileCode2,
  Layers,
} from "lucide-react";

/* =========================
   SweetAlert2 Theme (Blue)
========================= */

function patchSwalSuccessIcon(popup?: HTMLElement | null) {
  const pop = popup ?? (Swal.getPopup() as HTMLElement | null);
  if (!pop) return;

  const icon = pop.querySelector(
    ".swal2-icon.swal2-success",
  ) as HTMLElement | null;
  if (!icon) return;

  // ดึงสี success จาก token ของคุณ (ถ้าไม่มีให้ fallback)
  const cssColor =
    getComputedStyle(document.documentElement)
      .getPropertyValue("--idoc-dd-success")
      .trim() || "#22c55e";

  // วงกลม
  icon.style.borderColor = cssColor;
  icon.style.color = cssColor;
  icon.style.position = "relative";
  icon.style.overflow = "visible";

  // ring
  const ring = icon.querySelector(".swal2-success-ring") as HTMLElement | null;
  if (ring) ring.style.borderColor = cssColor;

  // สร้าง/บังคับ “เส้น ✓” (บางทีโดน reset จนไม่เหลือ)
  const ensureLine = (cls: string) => {
    let el = icon.querySelector("." + cls) as HTMLElement | null;
    if (!el) {
      el = document.createElement("span");
      el.className = cls;
      icon.appendChild(el);
    }
    el.style.display = "block";
    el.style.opacity = "1";
    el.style.visibility = "visible";
    el.style.position = "absolute";
    el.style.zIndex = "10";
    el.style.height = "0.3125em";
    el.style.borderRadius = "0.125em";
    el.style.backgroundColor = cssColor;
    return el;
  };

  const tip = ensureLine("swal2-success-line-tip");
  tip.style.width = "1.5625em";
  tip.style.left = "0.875em";
  tip.style.top = "2.1875em";
  tip.style.transform = "rotate(45deg)";

  const long = ensureLine("swal2-success-line-long");
  long.style.width = "2.9375em";
  long.style.right = "0.5em";
  long.style.top = "1.375em";
  long.style.transform = "rotate(-45deg)";

  // กันแผ่น overlay ของ icon มาบัง ✓
  [
    ".swal2-success-circular-line-left",
    ".swal2-success-circular-line-right",
    ".swal2-success-fix",
  ].forEach((sel) => {
    const el = icon.querySelector(sel) as HTMLElement | null;
    if (el) {
      el.style.background = "transparent";
      el.style.zIndex = "1";
    }
  });
}

const DD_Swal = Swal.mixin({
  buttonsStyling: false,
  customClass: {
    popup: "idoc-dd-swal-popup",
    title: "idoc-dd-swal-title",
    htmlContainer: "idoc-dd-swal-html",
    actions: "idoc-dd-swal-actions",
    confirmButton: "idoc-dd-swal-confirm",
    cancelButton: "idoc-dd-swal-cancel",
    icon: "idoc-dd-swal-icon",
  },
  didOpen: (popup) => {
    // ✅ FIX: ทำให้ ✓ ของ success กลับมาเสมอ
    patchSwalSuccessIcon(popup as HTMLElement);
  },
});

/* =========================
   Types
========================= */
type MeResponse = {
  userId: number;
  username?: string;
  roleName?: string | null;
  role?: string | null;
  roleId?: number | null;
};

type Department = { departmentId: number; departmentName: string };

type ApiDocument = {
  documentId: number;
  title: number | string;
  description?: string | null;
  filePath: string;
  fileType?: string | null;
  uploadedBy: number;

  departmentId: number;
  departmentName?: string | null;

  createdAt?: string | null;
  currentVersionNo?: number | null;
  status?: string | null;

  folderId?: number | null;
  folderName?: string | null;
  fullPath?: string | null;

  myAccess?: "view" | "edit" | "share" | string;
  uploadedByUsername?: string | null;
};

type AccessLevel = "view" | "edit" | "share";
type PermissionRow = { userId: number; accessLevel: AccessLevel };

type FolderAccessLevel = "view" | "edit" | "share";
type FolderPermissionRow = { userId: number; accessLevel: FolderAccessLevel };

type ApiUserLite = {
  userId: number;
  username?: string | null;
  firstName?: string | null;
  lastName?: string | null;
};

type ApiFolderLite = {
  folderId: number;
  folderName: string;
  fullPath?: string | null;
  parentFolderId?: number | null;
  departmentId?: number | null;
  children?: any[];
};

type FolderSharedDto = {
  folderId: number;
  folderName?: string | null;
  fullPath?: string | null;
  departmentId?: number | null;
  accessLevel?: string | null;
};

type RowItem =
  | { kind: "document"; id: number; doc: ApiDocument }
  | { kind: "folder"; id: number; folder: ApiFolderLite };

type FolderDeletePreviewLocal = {
  subFolderCount: number;
  documentCount: number;
};

/* =========================
   Helpers
========================= */
async function safeJson(res: Response) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function normalizeAccess(a?: string): "view" | "edit" | "share" {
  const x = String(a ?? "none").toLowerCase();
  if (x === "share") return "share";
  if (x === "edit") return "edit";
  if (x === "view") return "view";
  return "view";
}

function normalizeFolderAccess(a?: string): "none" | "view" | "edit" | "share" {
  const x = String(a ?? "none").toLowerCase();
  if (x === "share") return "share";
  if (x === "edit") return "edit";
  if (x === "view") return "view";
  return "view";
}

function parseDateInputLocal(value: string): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function parseApiDate(value?: string | null): Date | null {
  if (!value) return null;
  const s = String(value).trim();
  if (!s) return null;

  const d0 = new Date(s);
  if (!isNaN(d0.getTime())) return d0;

  const m1 =
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(
      s,
    );
  if (m1) {
    const day = Number(m1[1]);
    const month = Number(m1[2]);
    const year = Number(m1[3]);
    const hh = Number(m1[4] ?? 0);
    const mm = Number(m1[5] ?? 0);
    const ss = Number(m1[6] ?? 0);
    const d = new Date(year, month - 1, day, hh, mm, ss, 0);
    return isNaN(d.getTime()) ? null : d;
  }

  const m2 =
    /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(
      s,
    );
  if (m2) {
    const year = Number(m2[1]);
    const month = Number(m2[2]);
    const day = Number(m2[3]);
    const hh = Number(m2[4] ?? 0);
    const mm = Number(m2[5] ?? 0);
    const ss = Number(m2[6] ?? 0);
    const d = new Date(year, month - 1, day, hh, mm, ss, 0);
    return isNaN(d.getTime()) ? null : d;
  }

  return null;
}

function parseDateAny(v?: string | null): Date | null {
  if (!v) return null;

  const d1 = new Date(v);
  if (!isNaN(d1.getTime())) return d1;

  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(v).trim());
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    const year = Number(m[3]);
    const d2 = new Date(year, month - 1, day);
    if (!isNaN(d2.getTime())) return d2;
  }

  return null;
}

function fmtDate(iso?: string | null) {
  const d = parseDateAny(iso);
  if (!d) return "-";
  return d.toLocaleString("th-TH");
}

function trimSlash(s: string) {
  return String(s || "").replace(/\/+$/, "");
}

function joinUrl(base: string, path: string) {
  const b = trimSlash(base);
  const p = String(path || "").replace(/^\/+/, "");
  if (!b) return `/${p}`;
  return `${b}/${p}`;
}

function baseHasApiSegment(base: string) {
  return /\/api\/?$/i.test(trimSlash(base)) || /\/api\//i.test(base);
}

function getApiBase(): string {
  const cfg = API_CONFIG as any;
  return String(
    cfg.Base_URL ??
      cfg.BASE_URL ??
      cfg.API_URL ??
      cfg.Folder_API_URL ??
      cfg.Document_API_URL ??
      "",
  );
}

type FetchBestResult = { res: Response; usedUrl: string; triedUrls: string[] };

async function fetchBest(
  base: string,
  paths: string[],
  init?: RequestInit,
): Promise<FetchBestResult | null> {
  const hasApi = baseHasApiSegment(base);
  const tried: string[] = [];
  let firstNon404: FetchBestResult | null = null;

  for (const rawPath of paths) {
    const p = String(rawPath || "").replace(/^\/+/, "");
    const candidates: string[] = [];

    candidates.push(joinUrl(base, p));

    if (!hasApi && !/^api\//i.test(p)) {
      candidates.push(joinUrl(base, `api/${p}`));
    }

    if (hasApi && /^api\//i.test(p)) {
      candidates.push(joinUrl(base, p.replace(/^api\//i, "")));
    }

    for (const url of candidates) {
      tried.push(url);
      try {
        const res = await authFetch(url, init as any);
        if (res.ok) return { res, usedUrl: url, triedUrls: tried };
        if (!firstNon404 && res.status !== 404) {
          firstNon404 = { res, usedUrl: url, triedUrls: tried };
        }
      } catch {
        // ignore
      }
    }
  }

  return firstNon404;
}

function normalizeDepartments(raw: any): Department[] {
  const arr = Array.isArray(raw) ? raw : (raw?.items ?? raw?.data ?? []);
  if (!Array.isArray(arr)) return [];
  return arr
    .map((x: any) => ({
      departmentId: Number(
        x.departmentId ?? x.DepartmentId ?? x.id ?? x.Id ?? 0,
      ),
      departmentName: String(
        x.departmentName ?? x.DepartmentName ?? x.name ?? x.Name ?? "",
      ),
    }))
    .filter(
      (d: Department) => d.departmentId > 0 && d.departmentName.trim() !== "",
    );
}

function normalizeDocuments(raw: any): ApiDocument[] {
  const arr = Array.isArray(raw) ? raw : (raw?.items ?? raw?.data ?? []);
  if (!Array.isArray(arr)) return [];
  return arr
    .map((x: any) => ({
      documentId: Number(x.documentId ?? x.DocumentId ?? x.id ?? x.Id ?? 0),
      title: String(x.title ?? x.Title ?? x.fileName ?? x.FileName ?? ""),
      description: (x.description ?? x.Description ?? null) as string | null,
      filePath: String(x.filePath ?? x.FilePath ?? x.path ?? x.Path ?? ""),
      fileType: (x.fileType ?? x.FileType ?? null) as string | null,
      uploadedBy: Number(
        x.uploadedBy ?? x.UploadedBy ?? x.ownerId ?? x.OwnerId ?? 0,
      ),
      departmentId: Number(x.departmentId ?? x.DepartmentId ?? 0),
      departmentName: (x.departmentName ?? x.DepartmentName ?? null) as
        | string
        | null,
      createdAt: (x.createdAt ?? x.CreatedAt ?? null) as string | null,
      currentVersionNo: (x.currentVersionNo ?? x.CurrentVersionNo ?? null) as
        | number
        | null,
      status: (x.status ?? x.Status ?? null) as string | null,
      folderId: (x.folderId ?? x.FolderId ?? null) as number | null,
      folderName: (x.folderName ?? x.FolderName ?? null) as string | null,
      fullPath: (x.fullPath ?? x.FullPath ?? null) as string | null,
      myAccess: (x.myAccess ??
        x.MyAccess ??
        x.access ??
        x.Access ??
        null) as any,
      uploadedByUsername: (x.uploadedByUsername ??
        x.UploadedByUsername ??
        null) as string | null,
    }))
    .filter((d: ApiDocument) => d.documentId > 0);
}

function normalizeUsers(raw: any): ApiUserLite[] {
  const arr = Array.isArray(raw) ? raw : (raw?.items ?? raw?.data ?? []);
  if (!Array.isArray(arr)) return [];
  return arr
    .map((x: any) => ({
      userId: Number(x.userId ?? x.UserId ?? x.id ?? x.Id ?? 0),
      username: (x.username ?? x.Username ?? null) as string | null,
      firstName: (x.firstName ?? x.FirstName ?? null) as string | null,
      lastName: (x.lastName ?? x.LastName ?? null) as string | null,
    }))
    .filter((u: ApiUserLite) => u.userId > 0);
}

function flattenFoldersTree(nodeList: any[], out: ApiFolderLite[]) {
  for (const n of nodeList || []) {
    const f: ApiFolderLite = {
      folderId: Number(n.folderId ?? n.FolderId ?? n.id ?? n.Id ?? 0),
      folderName: String(
        n.folderName ?? n.FolderName ?? n.name ?? n.Name ?? "",
      ),
      fullPath: (n.fullPath ?? n.FullPath ?? null) as string | null,
      parentFolderId: (n.parentFolderId ?? n.ParentFolderId ?? null) as
        | number
        | null,
      departmentId: (n.departmentId ?? n.DepartmentId ?? null) as number | null,
      children: n.children ?? n.Children ?? n.items ?? n.Items ?? null,
    };
    if (f.folderId > 0) out.push(f);
    const kids = f.children;
    if (Array.isArray(kids) && kids.length) flattenFoldersTree(kids, out);
  }
}

function normalizeFolders(raw: any): ApiFolderLite[] {
  const arr = Array.isArray(raw) ? raw : (raw?.items ?? raw?.data ?? raw ?? []);
  const out: ApiFolderLite[] = [];
  if (!Array.isArray(arr)) return [];

  const looksTree = arr.some((x) =>
    Array.isArray(x?.children ?? x?.Children ?? x?.items ?? x?.Items),
  );

  if (looksTree) {
    flattenFoldersTree(arr, out);
  } else {
    for (const x of arr) {
      const f: ApiFolderLite = {
        folderId: Number(x.folderId ?? x.FolderId ?? x.id ?? x.Id ?? 0),
        folderName: String(
          x.folderName ?? x.FolderName ?? x.name ?? x.Name ?? "",
        ),
        fullPath: (x.fullPath ?? x.FullPath ?? null) as string | null,
        parentFolderId: (x.parentFolderId ?? x.ParentFolderId ?? null) as
          | number
          | null,
        departmentId: (x.departmentId ?? x.DepartmentId ?? null) as
          | number
          | null,
      };
      if (f.folderId > 0) out.push(f);
    }
  }

  return out.filter((x) => x.folderId > 0 && x.folderName.trim() !== "");
}

function escHtml(s: string) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function userDisplay(u: ApiUserLite) {
  const full = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
  return (full || u.username || `User#${u.userId}`).trim();
}

function decodeJwtPayload(token: string): any | null {
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(
      atob(b64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join(""),
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function pickRoleFromPayload(payload: any): string {
  if (!payload) return "";
  const role =
    payload.role ??
    payload.Role ??
    payload["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"] ??
    payload["roles"];
  if (Array.isArray(role)) return String(role[0] ?? "");
  return String(role ?? "");
}

function pickUserIdFromPayload(payload: any): number | null {
  if (!payload) return null;
  const id =
    payload.userId ??
    payload.UserId ??
    payload.sub ??
    payload.nameid ??
    payload[
      "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier"
    ];
  const n = Number(id);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function endOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}
function isWithin(date: Date, start: Date, end: Date) {
  const t = date.getTime();
  return t >= start.getTime() && t <= end.getTime();
}

function getFilenameFromDisposition(cd: string | null, fallback: string) {
  if (!cd) return fallback;
  const m = /filename\*?=(?:UTF-8''|")?([^";\n]+)"?/i.exec(cd);
  if (!m) return fallback;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return m[1];
  }
}

async function downloadSecureById(
  API_BASE: string,
  docId: number,
  fallbackName: string,
) {
  const dlTry = await fetchBest(API_BASE, [
    `documents/${docId}/download`,
    `Documents/${docId}/download`,
    `documents/${docId}/Download`,
    `Documents/${docId}/Download`,
    `documents/download/${docId}`,
    `Documents/download/${docId}`,
    `Document/download/${docId}`,
    `document/download/${docId}`,
    `documents/${docId}/downloadfile`,
    `Documents/${docId}/downloadfile`,
    `Documents/DownloadFile/${docId}`,
    `documents/download?documentId=${docId}`,
    `Documents/download?documentId=${docId}`,
  ]);

  if (!dlTry) throw new Error(`Download endpoint not found (404)`);

  if (!dlTry.res.ok) {
    const err = await safeJson(dlTry.res);
    const msg = err?.message ?? `Download failed (${dlTry.res.status})`;
    throw new Error(`${msg}\nURL: ${dlTry.usedUrl}`);
  }

  const blob = await dlTry.res.blob();
  const cd = dlTry.res.headers.get("content-disposition");
  const filename = getFilenameFromDisposition(cd, fallbackName);

  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

async function postJson(API_BASE: string, paths: string[], body: any) {
  const r = await fetchBest(API_BASE, paths, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!r) throw new Error(`API not found (404): ${paths[0]}`);
  if (!r.res.ok) {
    const err = await safeJson(r.res);
    throw new Error(
      `${err?.message ?? `Request failed (${r.res.status})`}\nURL: ${r.usedUrl}`,
    );
  }
}

async function updateDocumentMetaRobust(
  API_BASE: string,
  docId: number,
  payload: any,
) {
  const jsonBody = JSON.stringify(payload);

  const tries: { paths: string[]; init: RequestInit }[] = [
    {
      paths: [
        `documents/${docId}`,
        `Documents/${docId}`,
        `document/${docId}`,
        `Document/${docId}`,
      ],
      init: {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: jsonBody,
      },
    },
    {
      paths: [
        `documents/${docId}`,
        `Documents/${docId}`,
        `document/${docId}`,
        `Document/${docId}`,
      ],
      init: {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: jsonBody,
      },
    },
    {
      paths: [
        `documents/${docId}/update`,
        `Documents/${docId}/update`,
        `document/${docId}/update`,
        `Document/${docId}/update`,
        `documents/${docId}/Update`,
        `Documents/${docId}/Update`,
        `documents/update/${docId}`,
        `Documents/update/${docId}`,
        `Document/update/${docId}`,
      ],
      init: {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: jsonBody,
      },
    },
    {
      paths: [
        `documents/${docId}/update`,
        `Documents/${docId}/update`,
        `documents/${docId}/Update`,
        `Documents/${docId}/Update`,
        `Document/${docId}/Update`,
        `Documents/Update/${docId}`,
        `Documents/UpdateDocument/${docId}`,
      ],
      init: {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: jsonBody,
      },
    },
  ];

  let lastNonOk: FetchBestResult | null = null;

  for (const t of tries) {
    const r = await fetchBest(API_BASE, t.paths, t.init);
    if (!r) continue;
    if (r.res.ok) return;
    lastNonOk = r;
  }

  const form = new FormData();
  Object.entries(payload ?? {}).forEach(([k, v]) => {
    if (v === undefined || v === null) return;
    form.append(k, String(v));
  });

  const postForm = await fetchBest(
    API_BASE,
    [
      `documents/${docId}/update`,
      `Documents/${docId}/update`,
      `documents/${docId}/Update`,
      `Documents/${docId}/Update`,
      `Document/${docId}/Update`,
    ],
    { method: "POST", body: form },
  );

  if (postForm?.res?.ok) return;
  if (postForm && !postForm.res.ok) lastNonOk = postForm;

  if (lastNonOk) {
    const err = await safeJson(lastNonOk.res);
    throw new Error(
      `${err?.message ?? `Update document failed (${lastNonOk.res.status})`}\nURL: ${lastNonOk.usedUrl}`,
    );
  }

  throw new Error("Update document endpoint not found (404)");
}

function getDocIconByType(fileType?: string | null) {
  const ft = String(fileType ?? "")
    .toLowerCase()
    .trim();
  if (["png", "jpg", "jpeg", "gif", "webp"].includes(ft)) return FileImage;
  if (["xls", "xlsx", "csv"].includes(ft)) return FileSpreadsheet;
  if (["ts", "js", "jsx", "tsx", "sql", "cs", "json", "xml"].includes(ft))
    return FileCode2;
  if (["pdf", "doc", "docx", "txt"].includes(ft)) return FileText;
  return FileIcon;
}

function buildDescendantFolderSet(rootId: number, folders: ApiFolderLite[]) {
  const byParent = new Map<number, number[]>();
  for (const f of folders) {
    const pid = Number(f.parentFolderId ?? 0);
    if (!pid) continue;
    if (!byParent.has(pid)) byParent.set(pid, []);
    byParent.get(pid)!.push(f.folderId);
  }

  const seen = new Set<number>();
  const stack: number[] = [rootId];

  while (stack.length) {
    const cur = stack.pop()!;
    const kids = byParent.get(cur) ?? [];
    for (const k of kids) {
      if (seen.has(k)) continue;
      seen.add(k);
      stack.push(k);
    }
  }
  return seen;
}

function calcFolderDeletePreviewLocal(
  folderId: number,
  folders: ApiFolderLite[],
  docs: ApiDocument[],
): FolderDeletePreviewLocal {
  const desc = buildDescendantFolderSet(folderId, folders);
  const folderIds = new Set<number>([folderId, ...Array.from(desc)]);
  const docCount = docs.filter(
    (d) => d.folderId != null && folderIds.has(Number(d.folderId)),
  ).length;
  return { subFolderCount: desc.size, documentCount: docCount };
}

/* =========================
   Page
========================= */
export default function DepartmentDocsPage() {
  const API_BASE = useMemo(() => getApiBase(), []);

  const [search, setSearch] = useState("");

  const [meId, setMeId] = useState<number | null>(null);
  const [meRole, setMeRole] = useState<string>("");

  const [departments, setDepartments] = useState<Department[]>([]);
  const [allDocs, setAllDocs] = useState<ApiDocument[]>([]);
  const [allFolders, setAllFolders] = useState<ApiFolderLite[]>([]);
  const [loading, setLoading] = useState(false);

  const [users, setUsers] = useState<ApiUserLite[]>([]);
  const [userMap, setUserMap] = useState<Record<number, string>>({});

  const [folderMap, setFolderMap] = useState<Record<number, string>>({});

  const [myFolderAccessMap, setMyFolderAccessMap] = useState<
    Record<number, "none" | FolderAccessLevel>
  >({});

  const folderPermCheckedRef = useRef(false);
  const [folderPermAvailable, setFolderPermAvailable] = useState<boolean>(true);

  const [filterDeptId, setFilterDeptId] = useState<string>("ทั้งหมด");
  const [filterFileTypes, setFilterFileTypes] = useState<string[]>([]);
  const [filterDocType, setFilterDocType] = useState("ทั้งหมด");
  const [filterKind, setFilterKind] = useState<"ทั้งหมด" | "ไฟล์" | "โฟลเดอร์">(
    "ทั้งหมด",
  );

  const [quickDate, setQuickDate] = useState<
    "ทั้งหมด" | "วันนี้" | "สัปดาห์นี้" | "เดือนนี้" | "ปีนี้" | "กำหนดเอง"
  >("ทั้งหมด");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  const [docPage, setDocPage] = useState(1);
  const [docPageSize, setDocPageSize] = useState(5);

  // ✅ UI-only: สำหรับ Mobile Accordion (ไม่กระทบ logic)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [mobileTypesOpen, setMobileTypesOpen] = useState(false);

  const accessOptions: AccessLevel[] = ["view", "edit", "share"];
  const folderAccessOptions: FolderAccessLevel[] = ["view", "edit", "share"];

  const docTypeOptions = [
    "ทั้งหมด",
    "ใบเสนอราคา",
    "ใบคำขอซื้อ",
    "รายงานค่าใช้จ่าย",
    "รายงานโครงการ",
  ];

  const isAdmin = useMemo(() => {
    const r = String(meRole || "").toLowerCase();
    return r.includes("admin") || r.includes("super");
  }, [meRole]);

  const myAccess = (doc: ApiDocument) => {
    const a = normalizeAccess(doc.myAccess);
    if (a !== "view") return a;
    return "view";
  };

  const canManagePerm = (doc: ApiDocument) => {
    if (isAdmin) return true;
    const a = myAccess(doc);
    return a === "share";
  };

  const myFolderAccess = (f: ApiFolderLite): "none" | FolderAccessLevel => {
    if (isAdmin) return "share";
    return myFolderAccessMap[f.folderId] ?? "none";
  };

  const canManageFolderPerm = (f: ApiFolderLite) => {
    if (isAdmin) return true;
    const a = myFolderAccess(f);
    return a === "share";
  };

  /* =========================
     Load documents + folders (AUTO)
  ========================= */
  const loadAllDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const docTry = await fetchBest(API_BASE, ["documents", "Documents"]);
      if (!docTry) throw new Error("Load documents failed (404)");
      if (!docTry.res.ok) {
        const err = await safeJson(docTry.res);
        throw new Error(
          err?.message ?? `Load documents failed (${docTry.res.status})`,
        );
      }
      const raw = await docTry.res.json();
      setAllDocs(normalizeDocuments(raw));

      try {
        const fTry = await fetchBest(API_BASE, [
          "DocumentFolders?tree=true",
          "documentfolders?tree=true",
          "DocumentFolders",
          "documentfolders",
        ]);
        if (fTry?.res && fTry.res.ok) {
          const fRaw = await fTry.res.json();
          const list = normalizeFolders(fRaw);
          setAllFolders(list);

          const map: Record<number, string> = {};
          for (const f of list) {
            map[f.folderId] = (
              f.fullPath ||
              f.folderName ||
              `Folder#${f.folderId}`
            ).trim();
          }
          setFolderMap(map);
        } else {
          setAllFolders([]);
        }
      } catch {
        setAllFolders([]);
      }
    } catch (e: any) {
      DD_Swal.fire({
        icon: "error",
        title: "โหลดข้อมูลไม่สำเร็จ",
        text: e?.message ?? String(e),
        iconColor: "var(--idoc-dd-danger)",
      });
      setAllDocs([]);
      setAllFolders([]);
    } finally {
      setLoading(false);
    }
  }, [API_BASE]);

  /* =========================
     Load: Me + Departments + Users
  ========================= */
  useEffect(() => {
    (async () => {
      try {
        try {
          const meTry = await fetchBest(API_BASE, [
            "Users/me",
            "users/me",
            "User/me",
            "Auth/me",
          ]);
          if (meTry?.res) {
            if (meTry.res.ok) {
              const me = (await meTry.res.json()) as MeResponse;
              setMeId(me?.userId ?? null);

              const role =
                String(me?.roleName ?? me?.role ?? "").trim() ||
                String((me as any)?.RoleName ?? (me as any)?.Role ?? "").trim();
              if (role) setMeRole(role);
            }
          }
        } catch {
          // ignore
        }

        try {
          const token =
            typeof window !== "undefined"
              ? localStorage.getItem("token")
              : null;
          if (token) {
            const payload = decodeJwtPayload(token);
            const id = pickUserIdFromPayload(payload);
            const role = pickRoleFromPayload(payload);
            if (id) setMeId((prev) => prev ?? id);
            if (role) setMeRole((prev) => prev || role);
          }
        } catch {
          // ignore
        }

        const depTry = await fetchBest(API_BASE, ["Departments", "departments"]);
        if (!depTry) throw new Error("Load departments failed (404)");
        if (!depTry.res.ok) {
          const err = await safeJson(depTry.res);
          throw new Error(
            err?.message ?? `Load departments failed (${depTry.res.status})`,
          );
        }
        const depRaw = await depTry.res.json();
        setDepartments(normalizeDepartments(depRaw));

        try {
          const uTry = await fetchBest(API_BASE, ["Users", "users", "User", "user"]);
          if (uTry?.res && uTry.res.ok) {
            const uRaw = await uTry.res.json();
            const list = normalizeUsers(uRaw);
            setUsers(list);

            const map: Record<number, string> = {};
            for (const u of list) map[u.userId] = userDisplay(u);
            setUserMap(map);
          }
        } catch {
          // ignore
        }
      } catch (e: any) {
        DD_Swal.fire({
          icon: "error",
          title: "โหลดข้อมูลเริ่มต้นไม่สำเร็จ",
          text: e?.message ?? String(e),
          iconColor: "var(--idoc-dd-danger)",
        });
      }
    })();
  }, [API_BASE]);

  /* =========================
     ✅ Auto load docs/folders once (no click required)
  ========================= */
  const autoLoadedRef = useRef(false);
  useEffect(() => {
    if (autoLoadedRef.current) return;
    autoLoadedRef.current = true;
    loadAllDocuments();
  }, [loadAllDocuments]);

  /* =========================
     Load: my shared folders access (optional)
  ========================= */
  useEffect(() => {
    (async () => {
      if (!API_BASE) return;
      if (folderPermCheckedRef.current) return;
      folderPermCheckedRef.current = true;

      try {
        const r = await fetchBest(API_BASE, ["folderpermissions/my/folders"]);
        if (!r) {
          setFolderPermAvailable(false);
          return;
        }

        if (r.res.status === 404) {
          setFolderPermAvailable(false);
          return;
        }

        setFolderPermAvailable(true);
        if (!r.res.ok) return;

        const raw = await r.res.json();
        const arr: any[] = Array.isArray(raw)
          ? raw
          : (raw?.items ?? raw?.data ?? []);
        if (!Array.isArray(arr)) return;

        const map: Record<number, "none" | FolderAccessLevel> = {};
        for (const x of arr as FolderSharedDto[]) {
          const fid = Number((x as any).folderId ?? (x as any).FolderId ?? 0);
          const lvl = normalizeFolderAccess(
            (x as any).accessLevel ?? (x as any).AccessLevel,
          );
          if (fid > 0 && lvl !== "none") map[fid] = lvl;
        }
        setMyFolderAccessMap(map);
      } catch {
        setFolderPermAvailable(false);
      }
    })();
  }, [API_BASE]);

  useEffect(() => {
    setDocPage(1);
  }, [
    search,
    filterDeptId,
    filterFileTypes,
    filterDocType,
    filterKind,
    quickDate,
    startDate,
    endDate,
  ]);

  const fileTypeOptions = useMemo(() => {
    const set = new Set<string>();
    for (const d of allDocs) {
      const t = String(d.fileType ?? "")
        .trim()
        .toLowerCase();
      if (t) set.add(t);
    }
    set.add("folder");
    [
      "pdf",
      "doc",
      "docx",
      "xls",
      "xlsx",
      "png",
      "jpg",
      "jpeg",
      "sql",
      "ts",
    ].forEach((x) => set.add(x));
    return Array.from(set).sort();
  }, [allDocs]);

  const dateWindow = useMemo(() => {
    if (quickDate === "ทั้งหมด") return null;

    const now = new Date();

    if (quickDate === "วันนี้")
      return { start: startOfDay(now), end: endOfDay(now) };

    if (quickDate === "สัปดาห์นี้") {
      const day = now.getDay();
      const diffToMon = (day + 6) % 7;
      const mon = new Date(now);
      mon.setDate(now.getDate() - diffToMon);
      return {
        start: startOfDay(mon),
        end: endOfDay(
          new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6),
        ),
      };
    }

    if (quickDate === "เดือนนี้") {
      const start = startOfDay(new Date(now.getFullYear(), now.getMonth(), 1));
      const end = endOfDay(new Date(now.getFullYear(), now.getMonth() + 1, 0));
      return { start, end };
    }

    if (quickDate === "ปีนี้") {
      const start = startOfDay(new Date(now.getFullYear(), 0, 1));
      const end = endOfDay(new Date(now.getFullYear(), 11, 31));
      return { start, end };
    }

    if (quickDate === "กำหนดเอง") {
      if (!startDate && !endDate) return null;

      const sBase = startDate
        ? parseDateInputLocal(startDate)
        : new Date(1970, 0, 1);
      const eBase = endDate
        ? parseDateInputLocal(endDate)
        : new Date(2100, 11, 31);

      const s = startOfDay(sBase ?? new Date(1970, 0, 1));
      const e = endOfDay(eBase ?? new Date(2100, 11, 31));
      return { start: s, end: e };
    }

    return null;
  }, [quickDate, startDate, endDate]);

  const searchLower = search.toLowerCase().trim();

  const combinedItems: RowItem[] = useMemo(() => {
    const items: RowItem[] = [];
    for (const f of allFolders)
      items.push({ kind: "folder", id: f.folderId, folder: f });
    for (const d of allDocs)
      items.push({ kind: "document", id: d.documentId, doc: d });

    items.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === "folder" ? -1 : 1;

      if (a.kind === "document" && b.kind === "document") {
        const ta = parseApiDate(a.doc.createdAt)?.getTime() ?? 0;
        const tb = parseApiDate(b.doc.createdAt)?.getTime() ?? 0;
        return tb - ta;
      }
      if (a.kind === "folder" && b.kind === "folder") {
        const pa = String(a.folder.fullPath || a.folder.folderName || "");
        const pb = String(b.folder.fullPath || b.folder.folderName || "");
        return pa.localeCompare(pb);
      }
      return 0;
    });

    return items;
  }, [allDocs, allFolders]);

  const folderLastAtMap = useMemo(() => {
    const map: Record<number, string> = {};
    for (const d of allDocs) {
      const fid = Number(d.folderId ?? 0);
      if (!fid) continue;
      if (!d.createdAt) continue;

      const prev = map[fid];
      if (!prev) {
        map[fid] = d.createdAt;
        continue;
      }

      const a = parseDateAny(d.createdAt)?.getTime() ?? 0;
      const b = parseDateAny(prev)?.getTime() ?? 0;
      if (a > b) map[fid] = d.createdAt;
    }
    return map;
  }, [allDocs]);

  const filteredItems: RowItem[] = useMemo(() => {
    return combinedItems
      .filter((it) => {
        if (filterKind === "ทั้งหมด") return true;
        if (filterKind === "ไฟล์") return it.kind === "document";
        return it.kind === "folder";
      })
      .filter((it) => {
        if (!searchLower) return true;

        if (it.kind === "document") {
          const d = it.doc;
          const ownerName = (
            d.uploadedByUsername ??
            userMap[d.uploadedBy] ??
            ""
          ).toLowerCase();
          const hay =
            `${d.documentId} ${d.title} ${d.fileType ?? ""} ${ownerName} ${d.fullPath ?? ""} ${d.folderName ?? ""}`.toLowerCase();
          return hay.includes(searchLower);
        }

        const f = it.folder;
        const hay =
          `${f.folderId} ${f.folderName} ${f.fullPath ?? ""}`.toLowerCase();
        return hay.includes(searchLower);
      })
      .filter((it) => {
        if (filterDeptId === "ทั้งหมด") return true;
        const deptId = Number(filterDeptId);

        if (it.kind === "document") return it.doc.departmentId === deptId;
        return Number(it.folder.departmentId ?? 0) === deptId;
      })
      .filter((it) => {
        if (!filterFileTypes.length) return true;

        const ft =
          it.kind === "folder"
            ? "folder"
            : String(it.doc.fileType ?? "").toLowerCase();
        return filterFileTypes.includes(ft);
      })
      .filter((it) => {
        if (filterDocType === "ทั้งหมด") return true;
        if (it.kind === "folder") return false;
        return String(it.doc.description ?? "").trim() === filterDocType;
      })
      .filter((it) => {
        if (!dateWindow) return true;

        const iso =
          it.kind === "document"
            ? it.doc.createdAt
            : (folderLastAtMap[it.folder.folderId] ?? null);
        if (!iso) return false;

        const dt = parseDateAny(iso);
        if (!dt) return false;

        return isWithin(dt, dateWindow.start, dateWindow.end);
      });
  }, [
    combinedItems,
    filterKind,
    filterDeptId,
    filterFileTypes,
    filterDocType,
    searchLower,
    userMap,
    dateWindow,
    folderLastAtMap,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredItems.length / docPageSize) || 1,
  );
  const safePage = Math.min(docPage, totalPages);
  const visibleItems = filteredItems.slice(
    (safePage - 1) * docPageSize,
    safePage * docPageSize,
  );

  /* =========================
     API: DocumentPermissions
  ========================= */
  const loadPermissions = async (
    documentId: number,
  ): Promise<PermissionRow[]> => {
    const permTry = await fetchBest(API_BASE, [
      `documentpermissions/document/${documentId}`,
      `DocumentPermissions/document/${documentId}`,
    ]);
    if (!permTry) throw new Error("Load permissions failed (404)");
    if (!permTry.res.ok) {
      const err = await safeJson(permTry.res);
      throw new Error(
        err?.message ?? `Load permissions failed (${permTry.res.status})`,
      );
    }

    const raw = await permTry.res.json();
    const list: any[] = Array.isArray(raw)
      ? raw
      : (raw?.items ?? raw?.data ?? []);

    const rows: PermissionRow[] = (list || [])
      .map((p: any) => {
        const acc = normalizeAccess(p.accessLevel ?? p.AccessLevel);
        const accessLevel: AccessLevel =
          acc === "share" ? "share" : acc === "edit" ? "edit" : "view";
        return { userId: Number(p.userId ?? p.UserId ?? 0), accessLevel };
      })
      .filter((x) => x.userId > 0);

    return rows;
  };

  /* =========================
     API: FolderPermissions
  ========================= */
  const loadFolderPermissions = async (
    folderId: number,
  ): Promise<FolderPermissionRow[]> => {
    const permTry = await fetchBest(API_BASE, [
      `folderpermissions/folder/${folderId}`,
      `FolderPermissions/folder/${folderId}`,
      `folderpermissions/${folderId}`,
      `FolderPermissions/${folderId}`,
    ]);
    if (!permTry) throw new Error("Load folder permissions failed (404)");
    if (!permTry.res.ok) {
      const err = await safeJson(permTry.res);
      throw new Error(
        err?.message ??
          `Load folder permissions failed (${permTry.res.status})`,
      );
    }

    const raw = await permTry.res.json();
    const list: any[] = Array.isArray(raw)
      ? raw
      : (raw?.items ?? raw?.data ?? []);

    const rows: FolderPermissionRow[] = (list || [])
      .map((p: any) => {
        const acc = normalizeFolderAccess(p.accessLevel ?? p.AccessLevel);
        const accessLevel: FolderAccessLevel =
          acc === "share" ? "share" : acc === "edit" ? "edit" : "view";
        return { userId: Number(p.userId ?? p.UserId ?? 0), accessLevel };
      })
      .filter((x) => x.userId > 0);

    return rows;
  };

  const buildUserOptionsHtml = (currentId?: number) => {
    const ids = new Set<number>(users.map((u) => u.userId));
    const extraOption =
      currentId && currentId > 0 && !ids.has(currentId)
        ? `<option value="${currentId}">User#${currentId}</option>`
        : "";

    const opts = users
      .slice()
      .sort((a, b) => a.userId - b.userId)
      .map((u) => {
        const label = `${u.userId} - ${userDisplay(u)}`;
        return `<option value="${u.userId}">${escHtml(label)}</option>`;
      })
      .join("");

    return `
      <option value="0">-- เลือกผู้ใช้ --</option>
      ${extraOption}
      ${opts}
    `;
  };

  const buildPermTableHtml = (initial: PermissionRow[]) => {
    const rows = (initial?.length ? initial : []).map(() => {
      return `
        <tr data-row="perm">
          <td>
            <select class="perm-user idoc-dd-swal-select">
              ${buildUserOptionsHtml(0)}
            </select>
          </td>
          <td>
            <select class="perm-access idoc-dd-swal-select">
              ${accessOptions.map((a) => `<option value="${a}">${a}</option>`).join("")}
            </select>
          </td>
          <td style="text-align:right;">
            <button type="button" class="perm-del idoc-dd-swal-delbtn">ลบ</button>
          </td>
        </tr>
      `;
    });

    return `
      <div class="idoc-dd-swal-tablewrap">
        <div class="idoc-dd-swal-scroll">
          <div class="idoc-dd-swal-xscroll">
            <table class="idoc-dd-swal-table">
              <thead>
                <tr>
                  <th style="text-align:left; white-space:nowrap;">ผู้ใช้</th>
                  <th style="text-align:left; white-space:nowrap;">AccessLevel</th>
                  <th style="text-align:right; white-space:nowrap;">ลบ</th>
                </tr>
              </thead>
              <tbody id="perm-body">
                ${
                  rows.join("") ||
                  `
                  <tr id="perm-empty">
                    <td colspan="3" style="text-align:center; color:var(--idoc-dd-muted); font-weight:800;">ยังไม่มีรายการสิทธิ์</td>
                  </tr>
                `
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="idoc-dd-swal-addbar">
          <button type="button" id="perm-add" class="idoc-dd-swal-addbtn">+ เพิ่มสิทธิ์</button>
        </div>
      </div>
    `;
  };

  const buildFolderPermTableHtml = (initial: FolderPermissionRow[]) => {
    const rows = (initial?.length ? initial : []).map(() => {
      return `
        <tr data-row="fperm">
          <td>
            <select class="fperm-user idoc-dd-swal-select">
              ${buildUserOptionsHtml(0)}
            </select>
          </td>
          <td>
            <select class="fperm-access idoc-dd-swal-select">
              ${folderAccessOptions.map((a) => `<option value="${a}">${a}</option>`).join("")}
            </select>
          </td>
          <td style="text-align:right;">
            <button type="button" class="fperm-del idoc-dd-swal-delbtn">ลบ</button>
          </td>
        </tr>
      `;
    });

    return `
      <div class="idoc-dd-swal-tablewrap">
        <div class="idoc-dd-swal-scroll">
          <div class="idoc-dd-swal-xscroll">
            <table class="idoc-dd-swal-table">
              <thead>
                <tr>
                  <th style="text-align:left; white-space:nowrap;">ผู้ใช้</th>
                  <th style="text-align:left; white-space:nowrap;">สิทธิ์ (FolderPermissions)</th>
                  <th style="text-align:right; white-space:nowrap;">ลบ</th>
                </tr>
              </thead>
              <tbody id="fperm-body">
                ${
                  rows.join("") ||
                  `
                  <tr id="fperm-empty">
                    <td colspan="3" style="text-align:center; color:var(--idoc-dd-muted); font-weight:800;">ยังไม่มีรายการสิทธิ์</td>
                  </tr>
                `
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="idoc-dd-swal-addbar">
          <button type="button" id="fperm-add" class="idoc-dd-swal-addbtn">+ เพิ่มสิทธิ์</button>
        </div>
      </div>
    `;
  };

  const applyPermDefaultsToDom = (
    container: HTMLElement,
    initial: PermissionRow[],
  ) => {
    const body = container.querySelector("#perm-body") as HTMLElement | null;
    if (!body) return;
    const trs = Array.from(body.querySelectorAll('tr[data-row="perm"]'));
    trs.forEach((tr, i) => {
      const r = initial[i];
      if (!r) return;
      const uSel = tr.querySelector(
        "select.perm-user",
      ) as HTMLSelectElement | null;
      const aSel = tr.querySelector(
        "select.perm-access",
      ) as HTMLSelectElement | null;
      if (uSel) uSel.value = String(r.userId ?? 0);
      if (aSel) aSel.value = String(r.accessLevel ?? "view");
    });
  };

  const applyFolderPermDefaultsToDom = (
    container: HTMLElement,
    initial: FolderPermissionRow[],
  ) => {
    const body = container.querySelector("#fperm-body") as HTMLElement | null;
    if (!body) return;
    const trs = Array.from(body.querySelectorAll('tr[data-row="fperm"]'));
    trs.forEach((tr, i) => {
      const r = initial[i];
      if (!r) return;
      const uSel = tr.querySelector(
        "select.fperm-user",
      ) as HTMLSelectElement | null;
      const aSel = tr.querySelector(
        "select.fperm-access",
      ) as HTMLSelectElement | null;
      if (uSel) uSel.value = String(r.userId ?? 0);
      if (aSel) aSel.value = String(r.accessLevel ?? "view");
    });
  };

  const readPermsFromDomStrict = (
    container: HTMLElement,
  ): { rows: PermissionRow[]; hasEmpty: boolean } => {
    const body = container.querySelector("#perm-body") as HTMLElement | null;
    if (!body) return { rows: [], hasEmpty: false };

    const trs = Array.from(body.querySelectorAll('tr[data-row="perm"]'));
    const rows: PermissionRow[] = [];
    let hasEmpty = false;

    for (const tr of trs) {
      const uSel = tr.querySelector(
        "select.perm-user",
      ) as HTMLSelectElement | null;
      const aSel = tr.querySelector(
        "select.perm-access",
      ) as HTMLSelectElement | null;

      const userId = Number(uSel?.value ?? 0);
      const accessLevel = String(aSel?.value ?? "view") as AccessLevel;

      if (!userId || userId <= 0) {
        hasEmpty = true;
        continue;
      }
      if (!accessOptions.includes(accessLevel)) {
        hasEmpty = true;
        continue;
      }

      rows.push({ userId, accessLevel });
    }

    return { rows, hasEmpty };
  };

  const readFolderPermsFromDomStrict = (
    container: HTMLElement,
  ): { rows: FolderPermissionRow[]; hasEmpty: boolean } => {
    const body = container.querySelector("#fperm-body") as HTMLElement | null;
    if (!body) return { rows: [], hasEmpty: false };

    const trs = Array.from(body.querySelectorAll('tr[data-row="fperm"]'));
    const rows: FolderPermissionRow[] = [];
    let hasEmpty = false;

    for (const tr of trs) {
      const uSel = tr.querySelector(
        "select.fperm-user",
      ) as HTMLSelectElement | null;
      const aSel = tr.querySelector(
        "select.fperm-access",
      ) as HTMLSelectElement | null;

      const userId = Number(uSel?.value ?? 0);
      const accessLevel = String(aSel?.value ?? "view") as FolderAccessLevel;

      if (!userId || userId <= 0) {
        hasEmpty = true;
        continue;
      }
      if (!folderAccessOptions.includes(accessLevel)) {
        hasEmpty = true;
        continue;
      }

      rows.push({ userId, accessLevel });
    }

    return { rows, hasEmpty };
  };

  /* =========================
     Actions: Document
  ========================= */
  const downloadDoc = async (doc: ApiDocument) => {
    try {
      const ext = doc.filePath ? doc.filePath.split(".").pop() || "" : "";
      const fallbackName = `${String(doc.title || "document")}${ext ? "." + ext : ""}`;
      await downloadSecureById(API_BASE, doc.documentId, fallbackName);
    } catch (e: any) {
      DD_Swal.fire({
        icon: "error",
        title: "ดาวน์โหลดไม่สำเร็จ",
        text: e?.message ?? String(e),
        iconColor: "var(--idoc-dd-danger)",
      });
    }
  };

  const openEditWithSwal = async (doc: ApiDocument) => {
    let initialPerms: PermissionRow[] = [];
    const allowPerm = canManagePerm(doc);

    if (allowPerm) {
      try {
        initialPerms = await loadPermissions(doc.documentId);
      } catch (e: any) {
        DD_Swal.fire({
          icon: "warning",
          title: "โหลดสิทธิ์ไม่สำเร็จ (DocumentPermissions)",
          text: e?.message ?? String(e),
          iconColor: "var(--idoc-dd-accent)",
        });
        initialPerms = [];
      }
    }

    const deptOptionsHtml = departments
      .map(
        (d) =>
          `<option value="${d.departmentId}">${escHtml(d.departmentName)}</option>`,
      )
      .join("");

    const docTypeSelectHtml = docTypeOptions
      .filter((t) => t !== "ทั้งหมด")
      .map((t) => `<option value="${escHtml(t)}">${escHtml(t)}</option>`)
      .join("");

    const html = `
      <div class="idoc-dd-swal-section">จัดการสิทธิ์ไฟล์</div>

      <div class="idoc-dd-swal-form">
        <div class="idoc-dd-swal-label">ชื่อไฟล์</div>
        <input id="ed-title" class="idoc-dd-swal-input" value="${escHtml(String(doc.title ?? ""))}" />

        <div class="idoc-dd-swal-label">ประเภทเอกสาร</div>
        <select id="ed-docType" class="idoc-dd-swal-select">
          <option value="">-</option>
          ${docTypeSelectHtml}
        </select>

        <div class="idoc-dd-swal-label">ไฟล์</div>
        <div class="idoc-dd-swal-readonly">${escHtml(doc.fileType ?? "-")}</div>

        <div class="idoc-dd-swal-label">แผนก</div>
        <select id="ed-dept" class="idoc-dd-swal-select">
          ${deptOptionsHtml}
        </select>
      </div>

      ${
        allowPerm
          ? `
            <div class="idoc-dd-swal-section">สิทธิ์ (DocumentPermissions)</div>
            <div id="perm-wrap">${buildPermTableHtml(initialPerms)}</div>
          `
          : `
            <div class="idoc-dd-swal-note">
              * ไม่มีสิทธิ์แก้ DocumentPermissions (เฉพาะ Owner/Share/Admin)
            </div>
          `
      }
    `;

    const result = await DD_Swal.fire({
      title: "แก้ไขเอกสาร",
      width: 980,
      html,
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      focusConfirm: false,
      didOpen: () => {
        const container = Swal.getHtmlContainer() as HTMLElement | null;
        if (!container) return;

        const docTypeEl = container.querySelector(
          "#ed-docType",
        ) as HTMLSelectElement | null;
        if (docTypeEl) docTypeEl.value = String(doc.description ?? "");

        const deptEl = container.querySelector(
          "#ed-dept",
        ) as HTMLSelectElement | null;
        if (deptEl) deptEl.value = String(doc.departmentId ?? "");

        if (allowPerm) {
          applyPermDefaultsToDom(container, initialPerms);

          const body = container.querySelector(
            "#perm-body",
          ) as HTMLElement | null;
          const addBtn = container.querySelector(
            "#perm-add",
          ) as HTMLButtonElement | null;

          const addRow = () => {
            const bodyEl = container.querySelector(
              "#perm-body",
            ) as HTMLElement | null;
            if (!bodyEl) return;
            const empty = container.querySelector("#perm-empty");
            if (empty) empty.remove();

            const tr = document.createElement("tr");
            tr.setAttribute("data-row", "perm");
            tr.innerHTML = `
              <td>
                <select class="perm-user idoc-dd-swal-select">
                  ${buildUserOptionsHtml(0)}
                </select>
              </td>
              <td>
                <select class="perm-access idoc-dd-swal-select">
                  ${accessOptions.map((a) => `<option value="${a}">${a}</option>`).join("")}
                </select>
              </td>
              <td style="text-align:right;">
                <button type="button" class="perm-del idoc-dd-swal-delbtn">ลบ</button>
              </td>
            `;
            bodyEl.appendChild(tr);
          };

          body?.addEventListener("click", (e) => {
            const t = e.target as HTMLElement | null;
            if (!t) return;
            if (t.classList.contains("perm-del")) {
              const tr = t.closest('tr[data-row="perm"]');
              tr?.remove();

              const remaining = container.querySelectorAll(
                'tr[data-row="perm"]',
              ).length;
              const bodyEl = container.querySelector(
                "#perm-body",
              ) as HTMLElement | null;
              if (remaining === 0 && bodyEl) {
                bodyEl.innerHTML = `
                  <tr id="perm-empty">
                    <td colspan="3" style="text-align:center; color:var(--idoc-dd-muted); font-weight:800;">ยังไม่มีรายการสิทธิ์</td>
                  </tr>
                `;
              }
            }
          });

          addBtn?.addEventListener("click", addRow);
        }
      },
      preConfirm: () => {
        const container = Swal.getHtmlContainer() as HTMLElement | null;
        if (!container) return null;

        const titleEl = container.querySelector(
          "#ed-title",
        ) as HTMLInputElement | null;
        const docTypeEl = container.querySelector(
          "#ed-docType",
        ) as HTMLSelectElement | null;
        const deptEl = container.querySelector(
          "#ed-dept",
        ) as HTMLSelectElement | null;

        const title = String(titleEl?.value ?? "").trim();
        const docType = String(docTypeEl?.value ?? "").trim();
        const departmentId = Number(deptEl?.value ?? 0);

        if (!title) {
          Swal.showValidationMessage("กรุณากรอกชื่อไฟล์");
          return null;
        }
        if (!departmentId) {
          Swal.showValidationMessage("กรุณาเลือกแผนก");
          return null;
        }

        let perms: PermissionRow[] = [];
        if (allowPerm) {
          const read = readPermsFromDomStrict(container);
          if (read.hasEmpty) {
            Swal.showValidationMessage(
              "มีรายการสิทธิ์ที่ยังไม่เลือกผู้ใช้ — กรุณาเลือกผู้ใช้หรือกดลบแถวนั้นก่อน",
            );
            return null;
          }
          perms = read.rows;

          const seen = new Set<number>();
          for (const r of perms) {
            if (meId && r.userId === meId) {
              Swal.showValidationMessage("ไม่สามารถแชร์ไฟล์ให้ตัวเองได้");
              return null;
            }
            if (seen.has(r.userId)) {
              Swal.showValidationMessage("มีผู้ใช้ซ้ำในสิทธิ์");
              return null;
            }
            seen.add(r.userId);
          }
        }

        return { title, docType, departmentId, perms, initialPerms };
      },
    });

    if (!result.isConfirmed || !result.value) return;

    const payload = result.value as {
      title: string;
      docType: string;
      departmentId: number;
      perms: PermissionRow[];
      initialPerms: PermissionRow[];
    };

    try {
      await updateDocumentMetaRobust(API_BASE, doc.documentId, {
        title: payload.title,
        departmentId: payload.departmentId,
        description: payload.docType || "",
        folderId: doc.folderId ?? undefined,
      });

      if (allowPerm) {
        const initMap = new Map<number, AccessLevel>();
        for (const r of payload.initialPerms)
          initMap.set(r.userId, r.accessLevel);

        const newMap = new Map<number, AccessLevel>();
        for (const r of payload.perms) newMap.set(r.userId, r.accessLevel);

        const removed = Array.from(initMap.keys()).filter(
          (uid) => !newMap.has(uid),
        );
        const addedOrChanged = Array.from(newMap.entries()).filter(
          ([uid, lvl]) => {
            const old = initMap.get(uid);
            return !old || old !== lvl;
          },
        );

        for (const uid of removed) {
          await postJson(
            API_BASE,
            ["documentpermissions/revoke", "DocumentPermissions/revoke"],
            {
              documentId: doc.documentId,
              userId: uid,
            },
          );
        }

        for (const [uid, lvl] of addedOrChanged) {
          await postJson(
            API_BASE,
            ["documentpermissions/grant", "DocumentPermissions/grant"],
            {
              documentId: doc.documentId,
              userId: uid,
              accessLevel: lvl,
            },
          );
        }
      }

      DD_Swal.fire({
        icon: "success",
        title: "บันทึกแล้ว",
        iconColor: "var(--idoc-dd-success)",
      });
      await loadAllDocuments();
    } catch (e: any) {
      DD_Swal.fire({
        icon: "error",
        title: "บันทึกไม่สำเร็จ",
        text: e?.message ?? String(e),
        iconColor: "var(--idoc-dd-danger)",
      });
    }
  };

  const deleteDoc = async (doc: ApiDocument) => {
    const ok = await DD_Swal.fire({
      icon: "warning",
      title: "ยืนยันการลบ?",
      text: `ต้องการลบเอกสาร "${String(doc.title)}" ใช่ไหม`,
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
      iconColor: "var(--idoc-dd-accent)",
    });

    if (!ok.isConfirmed) return;

    try {
      const delTry = await fetchBest(
        API_BASE,
        [
          `documents/${doc.documentId}/delete`,
          `Documents/${doc.documentId}/delete`,
          `documents/${doc.documentId}/Delete`,
          `Documents/${doc.documentId}/Delete`,
        ],
        { method: "POST" },
      );

      if (!delTry) throw new Error("Delete failed (404)");
      if (!(delTry.res.status === 204 || delTry.res.ok)) {
        const err = await safeJson(delTry.res);
        throw new Error(err?.message ?? `Delete failed (${delTry.res.status})`);
      }

      DD_Swal.fire({
        icon: "success",
        title: "ลบแล้ว",
        iconColor: "var(--idoc-dd-success)",
      });
      await loadAllDocuments();
    } catch (e: any) {
      DD_Swal.fire({
        icon: "error",
        title: "ลบไม่สำเร็จ",
        text: e?.message ?? String(e),
        iconColor: "var(--idoc-dd-danger)",
      });
    }
  };

  const openFolderPermWithSwal = async (f: ApiFolderLite) => {
    if (!folderPermAvailable) {
      DD_Swal.fire({
        icon: "info",
        title: "ระบบหลังบ้านยังไม่มี FolderPermissions API",
        html: `
          <div class="idoc-dd-swal-note" style="text-align:left;">
            จาก log ตอนนี้ <b>/api/folderpermissions/*</b> ตอบ 404 ทำให้บันทึกสิทธิ์โฟลเดอร์ไม่ได้<br/>
            ให้เพิ่ม backend route ก่อน
          </div>
        `,
        iconColor: "var(--idoc-dd-accent)",
      });
      return;
    }

    if (!canManageFolderPerm(f)) {
      DD_Swal.fire({
        icon: "info",
        title: "ไม่มีสิทธิ์จัดการโฟลเดอร์นี้",
        text: "ต้องมีสิทธิ์ manage (หรือเป็น Admin) ถึงจะแก้ FolderPermissions ได้",
        iconColor: "var(--idoc-dd-accent)",
      });
      return;
    }

    let initialPerms: FolderPermissionRow[] = [];
    try {
      initialPerms = await loadFolderPermissions(f.folderId);
    } catch (e: any) {
      DD_Swal.fire({
        icon: "warning",
        title: "โหลดสิทธิ์โฟลเดอร์ไม่สำเร็จ (FolderPermissions)",
        text: e?.message ?? String(e),
        iconColor: "var(--idoc-dd-accent)",
      });
      initialPerms = [];
    }

    const deptName =
      departments.find((x) => x.departmentId === Number(f.departmentId ?? 0))
        ?.departmentName ??
      f.departmentId ??
      "-";

    const html = `
      <div class="idoc-dd-swal-section">จัดการสิทธิ์โฟลเดอร์</div>

      <div class="idoc-dd-swal-card">
        <div class="idoc-dd-swal-kv">
          <b>FolderId</b><div>${escHtml(String(f.folderId))}</div>
          <b>ชื่อ</b><div>${escHtml(String(f.folderName || "-"))}</div>
          <b>Path</b><div>${escHtml(String(f.fullPath || "-"))}</div>
          <b>แผนก</b><div>${escHtml(String(deptName))}</div>
        </div>
      </div>

      <div id="fperm-wrap">
        ${buildFolderPermTableHtml(initialPerms)}
      </div>
    `;

    const result = await DD_Swal.fire({
      title: "FolderPermissions",
      width: 980,
      html,
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      focusConfirm: false,
      didOpen: () => {
        const container = Swal.getHtmlContainer() as HTMLElement | null;
        if (!container) return;

        applyFolderPermDefaultsToDom(container, initialPerms);

        const body = container.querySelector(
          "#fperm-body",
        ) as HTMLElement | null;
        const addBtn = container.querySelector(
          "#fperm-add",
        ) as HTMLButtonElement | null;

        const addRow = () => {
          const bodyEl = container.querySelector(
            "#fperm-body",
          ) as HTMLElement | null;
          if (!bodyEl) return;
          const empty = container.querySelector("#fperm-empty");
          if (empty) empty.remove();

          const tr = document.createElement("tr");
          tr.setAttribute("data-row", "fperm");
          tr.innerHTML = `
            <td>
              <select class="fperm-user idoc-dd-swal-select">
                ${buildUserOptionsHtml(0)}
              </select>
            </td>
            <td>
              <select class="fperm-access idoc-dd-swal-select">
                ${folderAccessOptions.map((a) => `<option value="${a}">${a}</option>`).join("")}
              </select>
            </td>
            <td style="text-align:right;">
              <button type="button" class="fperm-del idoc-dd-swal-delbtn">ลบ</button>
            </td>
          `;
          bodyEl.appendChild(tr);
        };

        body?.addEventListener("click", (e) => {
          const t = e.target as HTMLElement | null;
          if (!t) return;
          if (t.classList.contains("fperm-del")) {
            const tr = t.closest('tr[data-row="fperm"]');
            tr?.remove();

            const remaining = container.querySelectorAll(
              'tr[data-row="fperm"]',
            ).length;
            const bodyEl = container.querySelector(
              "#fperm-body",
            ) as HTMLElement | null;
            if (remaining === 0 && bodyEl) {
              bodyEl.innerHTML = `
                <tr id="fperm-empty">
                  <td colspan="3" style="text-align:center; color:var(--idoc-dd-muted); font-weight:800;">ยังไม่มีรายการสิทธิ์</td>
                </tr>
              `;
            }
          }
        });

        addBtn?.addEventListener("click", addRow);
      },
      preConfirm: () => {
        const container = Swal.getHtmlContainer() as HTMLElement | null;
        if (!container) return null;

        const read = readFolderPermsFromDomStrict(container);
        if (read.hasEmpty) {
          Swal.showValidationMessage(
            "มีรายการสิทธิ์ที่ยังไม่เลือกผู้ใช้ — กรุณาเลือกผู้ใช้หรือกดลบแถวนั้นก่อน",
          );
          return null;
        }

        const perms = read.rows;
        const seen = new Set<number>();
        for (const r of perms) {
          if (meId && r.userId === meId) {
            Swal.showValidationMessage(
              "ไม่สามารถให้สิทธิ์ตัวเองผ่านหน้าจอนี้ได้",
            );
            return null;
          }
          if (seen.has(r.userId)) {
            Swal.showValidationMessage("มีผู้ใช้ซ้ำในสิทธิ์");
            return null;
          }
          seen.add(r.userId);
        }

        return { perms, initialPerms };
      },
    });

    if (!result.isConfirmed || !result.value) return;

    const payload = result.value as {
      perms: FolderPermissionRow[];
      initialPerms: FolderPermissionRow[];
    };

    try {
      const initMap = new Map<number, FolderAccessLevel>();
      for (const r of payload.initialPerms)
        initMap.set(r.userId, r.accessLevel);

      const newMap = new Map<number, FolderAccessLevel>();
      for (const r of payload.perms) newMap.set(r.userId, r.accessLevel);

      const removed = Array.from(initMap.keys()).filter(
        (uid) => !newMap.has(uid),
      );
      const addedOrChanged = Array.from(newMap.entries()).filter(
        ([uid, lvl]) => {
          const old = initMap.get(uid);
          return !old || old !== lvl;
        },
      );

      for (const uid of removed) {
        await postJson(
          API_BASE,
          ["folderpermissions/revoke", "FolderPermissions/revoke"],
          {
            folderId: f.folderId,
            userId: uid,
          },
        );
      }

      for (const [uid, lvl] of addedOrChanged) {
        await postJson(
          API_BASE,
          ["folderpermissions/grant", "FolderPermissions/grant"],
          {
            folderId: f.folderId,
            userId: uid,
            accessLevel: lvl,
          },
        );
      }

      DD_Swal.fire({
        icon: "success",
        title: "บันทึกสิทธิ์โฟลเดอร์แล้ว",
        iconColor: "var(--idoc-dd-success)",
      });
    } catch (e: any) {
      if (
        String(e?.message ?? "").includes("folderpermissions") &&
        String(e?.message ?? "").includes("404")
      ) {
        setFolderPermAvailable(false);
      }

      DD_Swal.fire({
        icon: "error",
        title: "บันทึกสิทธิ์โฟลเดอร์ไม่สำเร็จ",
        text: e?.message ?? String(e),
        iconColor: "var(--idoc-dd-danger)",
      });
    }
  };

  const deleteFolderWithWarning = async (f: ApiFolderLite) => {
    const preview = calcFolderDeletePreviewLocal(
      f.folderId,
      allFolders,
      allDocs,
    );
    const needDeleteInside =
      preview.subFolderCount > 0 || preview.documentCount > 0;

    const ok = await DD_Swal.fire({
      icon: needDeleteInside ? "warning" : "question",
      title: "ยืนยันการลบโฟลเดอร์?",
      html: `
        <div style="text-align:left; font-size:14px; line-height:1.7;">
          <b>${escHtml(f.folderName)}</b><br/>
          <span style="color:var(--idoc-dd-muted); font-weight:800;">Path:</span> ${escHtml(String(f.fullPath ?? "-"))}
          <hr class="idoc-dd-swal-hr" />
          <div>โฟลเดอร์ย่อย: <b>${preview.subFolderCount}</b></div>
          <div>เอกสารภายใน: <b>${preview.documentCount}</b></div>
          ${
            needDeleteInside
              ? `<div class="idoc-dd-swal-danger">โฟลเดอร์นี้ยังมีข้อมูลอยู่ด้านใน — <b>ควรลบโฟลเดอร์ย่อย/เอกสารภายในก่อน</b> แล้วค่อยลบโฟลเดอร์หลัก</div>`
              : `<div class="idoc-dd-swal-success">โฟลเดอร์นี้ว่าง สามารถลบได้</div>`
          }
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: "ลบโฟลเดอร์",
      cancelButtonText: "ยกเลิก",
      iconColor: "var(--idoc-dd-accent)",
    });

    if (!ok.isConfirmed) return;

    if (needDeleteInside) {
      DD_Swal.fire({
        icon: "info",
        title: "ยังลบไม่ได้",
        text: "กรุณาลบโฟลเดอร์ย่อย/เอกสารภายในให้หมดก่อน แล้วค่อยลบโฟลเดอร์นี้",
        iconColor: "var(--idoc-dd-accent)",
      });
      return;
    }

    try {
      const del = await fetchBest(
        API_BASE,
        [
          `documentfolders/${f.folderId}/delete`,
          `DocumentFolders/${f.folderId}/delete`,
        ],
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            blockIfHasDocuments: true,
            hardDelete: true, // หรือ false ถ้าต้องการ soft delete
          }),
        },
      );

      if (!del) throw new Error("Delete folder endpoint not found (404)");
      if (!(del.res.status === 204 || del.res.ok)) {
        const err = await safeJson(del.res);
        throw new Error(
          err?.message ?? `Delete folder failed (${del.res.status})`,
        );
      }

      DD_Swal.fire({
        icon: "success",
        title: "ลบโฟลเดอร์แล้ว",
        iconColor: "var(--idoc-dd-success)",
      });
      await loadAllDocuments();
    } catch (e: any) {
      DD_Swal.fire({
        icon: "error",
        title: "ลบโฟลเดอร์ไม่สำเร็จ",
        text: e?.message ?? String(e),
        iconColor: "var(--idoc-dd-danger)",
      });
    }
  };

  /* =========================
     UI
  ========================= */
  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  const resetAllFilters = () => {
    setSearch("");
    setFilterKind("ทั้งหมด");
    setFilterDeptId("ทั้งหมด");
    setFilterDocType("ทั้งหมด");
    setFilterFileTypes([]);
    setQuickDate("ทั้งหมด");
    setStartDate("");
    setEndDate("");
  };

  const totalDocs = allDocs.length;
  const totalFolders = allFolders.length;

  return (
    <div className="idoc-dd-page relative min-h-screen w-full px-4 sm:px-8 py-6 sm:py-10 outline-none overflow-hidden print:bg-white print:p-0">
      {/* ✅ Background (Blue Theme via tokens) */}
      <div className="page-bg fixed inset-0 -z-10 pointer-events-none">
        <div className="idoc-dd-bg-grad" />
        <div className="idoc-dd-bg-grid" />
        <div className="idoc-dd-bg-blob idoc-dd-bg-blob-a" />
        <div className="idoc-dd-bg-blob idoc-dd-bg-blob-b" />
        <div className="idoc-dd-bg-blob idoc-dd-bg-blob-c" />
        <div className="idoc-dd-bg-vignette" />
      </div>

      <main className="relative z-10 mx-auto flex w-full max-w-[1700px] flex-col gap-10 px-0 py-0">
        <div
          className={[
            "main-card w-full overflow-hidden rounded-[2.5rem] idoc-dd-maincard warp-in",
          ].join(" ")}
          style={delay(0)}
        >
          {/* HEADER */}
          <header
            className={[
              "px-5 sm:px-6 py-5 sm:py-6 idoc-dd-header warp-in",
            ].join(" ")}
            style={delay(80)}
          >
            <div className="flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-3 group">
                  <div
                    className={[
                      "h-10 w-10 rounded-2xl idoc-dd-iconbox flex items-center justify-center transition-transform duration-200 transform-gpu group-hover:scale-[1.06]",
                    ].join(" ")}
                  >
                    <Layers className="w-5 h-5" />
                  </div>

                  <div className="transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                    <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight idoc-dd-title">
                      Document Department
                    </h1>
                    <p className="text-xs sm:text-[13px] font-semibold idoc-dd-subtitle">
                      เอกสาร + โฟลเดอร์ในแผนก (โหลดอัตโนมัติ)
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isAdmin && (
                    <span className="idoc-dd-pill idoc-dd-pill--success">
                      ADMIN MODE
                    </span>
                  )}
                  {!folderPermAvailable && (
                    <span className="idoc-dd-pill idoc-dd-pill--danger">
                      FolderPermissions: 404
                    </span>
                  )}

                  <button
                    type="button"
                    className="idoc-dd-btn"
                    onClick={loadAllDocuments}
                    disabled={loading}
                    title="รีเฟรชข้อมูล"
                  >
                    <span className="idoc-dd-dot" />
                    {loading ? "กำลังโหลด..." : "รีเฟรช"}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold idoc-dd-muted">
                <span className="idoc-dd-pill">
                  โฟลเดอร์: <b className="ml-1 idoc-dd-strong">{totalFolders}</b>
                </span>
                <span className="idoc-dd-pill">
                  เอกสาร: <b className="ml-1 idoc-dd-strong">{totalDocs}</b>
                </span>
                <span className="idoc-dd-pill">
                  แสดงผล: <b className="ml-1 idoc-dd-strong">{filteredItems.length}</b>
                </span>
              </div>

              <div className="idoc-dd-divider" />
            </div>
          </header>

          {/* CONTENT */}
          <section className="p-5 sm:p-10 space-y-6 idoc-dd-content">
            {/* Search + Filters Card */}
            <div
              className={[
                "relative group rounded-[2rem] idoc-dd-panel idoc-dd-panel--compact warp-in",
              ].join(" ")}
              style={delay(140)}
            >
              <div className="idoc-dd-panel-glow" />
              <div className="p-4 sm:p-5 space-y-3">
                {/* Top row */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex items-center gap-2 w-full sm:flex-1 min-w-0">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl idoc-dd-softbox shrink-0">
                      <FileIcon className="w-5 h-5 idoc-dd-iconAccent" />
                    </span>

                    <input
                      type="text"
                      placeholder="ค้นหา (ชื่อไฟล์/ชื่อโฟลเดอร์/ชนิดไฟล์/เจ้าของ/ID)..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="idoc-dd-input text-[16px] w-full min-w-0"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      className="idoc-dd-btn"
                      onClick={() => setMobileFiltersOpen((v) => !v)}
                    >
                      {mobileFiltersOpen ? "ซ่อนตัวกรอง" : "ตัวกรองเพิ่มเติม"}
                    </button>

                    <button
                      type="button"
                      className="idoc-dd-btn"
                      onClick={resetAllFilters}
                      title="ล้างตัวกรองทั้งหมด"
                    >
                      ล้างทั้งหมด
                    </button>
                  </div>
                </div>

                {/* Basic filters */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  <select
                    className="idoc-dd-select text-[16px] w-full min-w-0"
                    value={filterKind}
                    onChange={(e) => setFilterKind(e.target.value as any)}
                  >
                    <option value="ทั้งหมด">แสดง: ทั้งหมด</option>
                    <option value="ไฟล์">แสดง: ไฟล์</option>
                    <option value="โฟลเดอร์">แสดง: โฟลเดอร์</option>
                  </select>

                  <select
                    className="idoc-dd-select text-[16px] w-full min-w-0"
                    value={filterDeptId}
                    onChange={(e) => setFilterDeptId(e.target.value)}
                  >
                    <option value="ทั้งหมด">แผนก: ทั้งหมด</option>
                    {departments.map((d) => (
                      <option key={d.departmentId} value={String(d.departmentId)}>
                        {d.departmentName}
                      </option>
                    ))}
                  </select>

                  <select
                    className="idoc-dd-select text-[16px] w-full min-w-0"
                    value={filterDocType}
                    onChange={(e) => setFilterDocType(e.target.value)}
                  >
                    {docTypeOptions.map((t) => (
                      <option key={t} value={t}>
                        ประเภทเอกสาร: {t}
                      </option>
                    ))}
                  </select>

                  <div className="min-w-0">
                    <select
                      className="idoc-dd-select text-[16px] w-full min-w-0"
                      value={quickDate}
                      onChange={(e) => {
                        const v = e.target.value as any;
                        setQuickDate(v);
                        if (v !== "กำหนดเอง") {
                          setStartDate("");
                          setEndDate("");
                        }
                      }}
                    >
                      <option value="ทั้งหมด">เวลา: ทั้งหมด</option>
                      <option value="วันนี้">เวลา: วันนี้</option>
                      <option value="สัปดาห์นี้">เวลา: สัปดาห์นี้</option>
                      <option value="เดือนนี้">เวลา: เดือนนี้</option>
                      <option value="ปีนี้">เวลา: ปีนี้</option>
                      <option value="กำหนดเอง">เวลา: กำหนดเอง</option>
                    </select>

                    {(quickDate === "กำหนดเอง" || startDate || endDate) && (
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="date"
                          value={startDate}
                          onChange={(e) => {
                            setQuickDate("กำหนดเอง");
                            setStartDate(e.target.value);
                          }}
                          className="idoc-dd-date text-[14px] w-full"
                        />

                        <input
                          type="date"
                          value={endDate}
                          onChange={(e) => {
                            setQuickDate("กำหนดเอง");
                            setEndDate(e.target.value);
                          }}
                          className="idoc-dd-date text-[14px] w-full"
                        />

                        <button
                          className="idoc-dd-btn text-xs whitespace-nowrap sm:col-span-2 justify-self-start"
                          type="button"
                          onClick={() => {
                            setStartDate("");
                            setEndDate("");
                            setQuickDate("ทั้งหมด");
                          }}
                        >
                          ล้างวันที่
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Selected file types chips */}
                {filterFileTypes.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {filterFileTypes.map((t) => (
                      <button
                        key={`chip-${t}`}
                        type="button"
                        className="inline-flex items-center gap-2 px-3 py-1 text-xs idoc-dd-chipbtn"
                        onClick={() =>
                          setFilterFileTypes((prev) => prev.filter((x) => x !== t))
                        }
                        title="กดเพื่อลบชนิดนี้"
                      >
                        {t} <span className="opacity-60">✕</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Advanced filters (toggle) */}
                <div className={mobileFiltersOpen ? "block" : "hidden"}>
                  <div className="rounded-2xl idoc-dd-softbox p-3 sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-extrabold idoc-dd-muted">
                        ชนิด (เลือกได้หลายอัน)
                      </div>

                      <button
                        type="button"
                        className="idoc-dd-btn text-xs"
                        onClick={() => setMobileTypesOpen((v) => !v)}
                      >
                        {mobileTypesOpen ? "ซ่อนชนิด" : "เลือกชนิด"}
                      </button>
                    </div>

                    <div className={mobileTypesOpen ? "block" : "hidden"}>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {fileTypeOptions.map((t) => {
                          const checked = filterFileTypes.includes(t);
                          return (
                            <label
                              key={t}
                              className={[
                                "inline-flex items-center gap-2 px-3 py-1 idoc-dd-chip",
                                checked ? "is-active" : "",
                              ].join(" ")}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  setFilterFileTypes((prev) => {
                                    if (e.target.checked)
                                      return Array.from(new Set([...prev, t]));
                                    return prev.filter((x) => x !== t);
                                  });
                                }}
                              />
                              <span className="text-xs font-extrabold">{t}</span>
                            </label>
                          );
                        })}

                        <button
                          className="idoc-dd-btn text-xs"
                          onClick={() => setFilterFileTypes([])}
                          type="button"
                        >
                          ล้างชนิด
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* TABLE / LIST */}
            <div
              className={[
                "group relative overflow-hidden rounded-[2rem] idoc-dd-tablecard warp-in",
              ].join(" ")}
              style={delay(220)}
            >
              <div className="idoc-dd-accentbar" />
              <div className="idoc-dd-panel-glow" />

              {/* Loading overlay */}
              {loading && (
                <div className="idoc-dd-loadingOverlay absolute inset-0 z-20 flex items-center justify-center">
                  <div className="rounded-2xl idoc-dd-softbox px-4 py-3 idoc-dd-loadingBox">
                    <div className="flex items-center gap-3">
                      <span className="h-3 w-3 rounded-full animate-pulse idoc-dd-loadingDot" />
                      <div className="text-sm font-extrabold idoc-dd-loadingText">
                        กำลังโหลดข้อมูล...
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 idoc-dd-listhead">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl idoc-dd-softbox">
                    <FolderIcon className="w-5 h-5 idoc-dd-iconAccent" />
                  </span>
                  <div>
                    <h2 className="text-[16px] sm:text-lg font-extrabold idoc-dd-listtitle">
                      รายการไฟล์/โฟลเดอร์
                    </h2>
                    <p className="text-xs font-medium idoc-dd-listdesc">
                      มือถือ = Card • เดสก์ท็อป = Table • โฟลเดอร์ก่อน •
                      เอกสารเรียงล่าสุด
                    </p>
                  </div>
                </div>

                <div className="text-xs font-bold idoc-dd-muted">
                  หน้า {safePage} / {totalPages}
                </div>
              </div>

              {/* ✅ Mobile: Card list */}
              <div className="sm:hidden p-4 space-y-3">
                {visibleItems.map((it) => {
                  if (it.kind === "folder") {
                    const f = it.folder;
                    const deptLabel =
                      departments.find(
                        (x) => x.departmentId === Number(f.departmentId ?? 0),
                      )?.departmentName ??
                      f.departmentId ??
                      "-";
                    const folderLabel =
                      f.fullPath || f.folderName || `Folder#${f.folderId}`;

                    return (
                      <div
                        key={`m-folder-${f.folderId}`}
                        className="rounded-2xl idoc-dd-mcard p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2">
                            <FolderIcon className="w-5 h-5 mt-1 idoc-dd-iconAccent" />
                            <div>
                              <div className="font-extrabold idoc-dd-strong">
                                {f.folderName}
                              </div>
                              <div className="text-xs idoc-dd-mmuted">
                                FolderId: {f.folderId}
                              </div>
                            </div>
                          </div>

                          <ActionMenu
                            onDownload={() =>
                              DD_Swal.fire({
                                icon: "info",
                                title: "โฟลเดอร์ไม่มีไฟล์ให้ดาวน์โหลด",
                                text: "ถ้าจะดาวน์โหลดต้องเลือกเอกสารภายในโฟลเดอร์",
                                iconColor: "var(--idoc-dd-accent)",
                              })
                            }
                            onEdit={() => openFolderPermWithSwal(f)}
                            onDelete={() => deleteFolderWithWarning(f)}
                          />
                        </div>

                        <div className="mt-3 grid grid-cols-1 gap-2 text-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold idoc-dd-muted">
                              แผนก
                            </span>
                            <DepartmentBadge deptName={deptLabel?.toString() || "-"} />
                          </div>

                          <div className="text-xs idoc-dd-mmuted">
                            <span className="font-extrabold">Path:</span>{" "}
                            {folderLabel}
                          </div>

                          <div className="text-xs idoc-dd-mmuted">
                            <span className="font-extrabold">ล่าสุด:</span>{" "}
                            {fmtDate(folderLastAtMap[f.folderId] ?? null)}
                          </div>
                        </div>
                      </div>
                    );
                  }

                  const d = it.doc;
                  const ownerName =
                    d.uploadedByUsername ??
                    userMap[d.uploadedBy] ??
                    (d.uploadedBy ? `User#${d.uploadedBy}` : "-");

                  const folderLabel =
                    d.fullPath ??
                    d.folderName ??
                    (d.folderId
                      ? (folderMap[d.folderId] ?? `Folder#${d.folderId}`)
                      : "-");

                  const deptLabel =
                    d.departmentName ??
                    departments.find((x) => x.departmentId === d.departmentId)
                      ?.departmentName ??
                    d.departmentId;

                  const DocIco = getDocIconByType(d.fileType);

                  return (
                    <div key={`m-doc-${d.documentId}`} className="rounded-2xl idoc-dd-mcard p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2">
                          <DocIco className="w-5 h-5 mt-1 idoc-dd-iconAccent" />
                          <div>
                            <div className="font-extrabold idoc-dd-strong">
                              {String(d.title ?? "")}
                            </div>
                            <div className="text-xs idoc-dd-mmuted">
                              ID: {d.documentId} • {fmtDate(d.createdAt)}
                            </div>
                          </div>
                        </div>

                        <ActionMenu
                          onDownload={() => downloadDoc(d)}
                          onEdit={() => openEditWithSwal(d)}
                          onDelete={() => deleteDoc(d)}
                        />
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold idoc-dd-muted">
                            แผนก
                          </span>
                          <DepartmentBadge deptName={deptLabel?.toString() || "-"} />
                        </div>

                        <div className="flex items-center justify-between gap-2 text-xs idoc-dd-mmuted">
                          <span className="font-extrabold">ชนิด</span>
                          <span className="font-semibold">{d.fileType ?? "-"}</span>
                        </div>

                        <div className="text-xs idoc-dd-mmuted">
                          <span className="font-extrabold">โฟลเดอร์:</span>{" "}
                          {folderLabel}
                        </div>

                        <div className="text-xs idoc-dd-mmuted">
                          <span className="font-extrabold">เจ้าของ:</span>{" "}
                          {ownerName}
                        </div>

                        <div className="text-xs idoc-dd-mmuted">
                          <span className="font-extrabold">รายละเอียด:</span>{" "}
                          {d.description ?? "-"}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {visibleItems.length === 0 && (
                  <div className="rounded-2xl idoc-dd-mcard p-6 text-center font-semibold idoc-dd-muted">
                    {loading
                      ? "กำลังโหลดข้อมูล..."
                      : combinedItems.length === 0
                        ? "ยังไม่มีข้อมูล (ถ้า backend ว่างจริงจะขึ้นแบบนี้)"
                        : "ไม่พบรายการที่ตรงกับเงื่อนไข"}
                  </div>
                )}
              </div>

              {/* ✅ Desktop: Table */}
              <div
                className="hidden sm:block w-full overflow-x-auto overscroll-x-contain"
                style={{
                  WebkitOverflowScrolling: "touch",
                  touchAction: "pan-x",
                }}
              >
                <table className="idoc-dd-table text-sm">
                  <thead className="font-semibold">
                    <tr>
                      <th className="text-[15px] p-3 text-left whitespace-nowrap">
                        ชื่อไฟล์/โฟลเดอร์
                      </th>
                      <th className="text-[15px] p-3 text-left whitespace-nowrap">
                        รายละเอียด
                      </th>
                      <th className="text-[15px] p-3 text-left whitespace-nowrap">
                        ชนิด
                      </th>
                      <th className="text-[15px] p-3 text-left whitespace-nowrap">
                        แผนก
                      </th>
                      <th className="text-[15px] p-3 text-left whitespace-nowrap">
                        โฟลเดอร์
                      </th>
                      <th className="text-[15px] p-3 text-left whitespace-nowrap">
                        เจ้าของ
                      </th>
                      <th className="text-[15px] p-3 text-left whitespace-nowrap">
                        จัดการ
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleItems.map((it) => {
                      if (it.kind === "folder") {
                        const f = it.folder;

                        const deptLabel =
                          departments.find(
                            (x) => x.departmentId === Number(f.departmentId ?? 0),
                          )?.departmentName ??
                          f.departmentId ??
                          "-";

                        const folderLabel =
                          f.fullPath || f.folderName || `Folder#${f.folderId}`;

                        return (
                          <tr key={`folder-${f.folderId}`}>
                            <td className="p-3">
                              <div className="flex items-start gap-2">
                                <FolderIcon className="w-5 h-5 mt-1 idoc-dd-iconAccent" />
                                <div>
                                  <span className="font-extrabold idoc-dd-strong">
                                    {f.folderName}
                                  </span>
                                  <div className="text-xs idoc-dd-muted">
                                    FolderId: {f.folderId} • {String(f.fullPath || "")}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="p-3">
                              <span className="font-extrabold idoc-dd-accent">
                                โฟลเดอร์
                              </span>
                              <div className="text-xs idoc-dd-muted">
                                ID: {f.folderId} • ล่าสุด:{" "}
                                {fmtDate(folderLastAtMap[f.folderId] ?? null)}
                              </div>
                            </td>

                            <td className="p-3 whitespace-nowrap font-semibold">
                              folder
                            </td>

                            <td className="p-3 whitespace-nowrap">
                              <DepartmentBadge deptName={deptLabel?.toString() || "-"} />
                            </td>

                            <td className="p-3">{folderLabel}</td>
                            <td className="p-3 whitespace-nowrap">-</td>

                            <td className="p-3 text-right whitespace-nowrap">
                              <ActionMenu
                                onDownload={() =>
                                  DD_Swal.fire({
                                    icon: "info",
                                    title: "โฟลเดอร์ไม่มีไฟล์ให้ดาวน์โหลด",
                                    text: "ถ้าจะดาวน์โหลดต้องเลือกเอกสารภายในโฟลเดอร์",
                                    iconColor: "var(--idoc-dd-accent)",
                                  })
                                }
                                onEdit={() => openFolderPermWithSwal(f)}
                                onDelete={() => deleteFolderWithWarning(f)}
                              />
                            </td>
                          </tr>
                        );
                      }

                      const d = it.doc;
                      const ownerName =
                        d.uploadedByUsername ??
                        userMap[d.uploadedBy] ??
                        (d.uploadedBy ? `User#${d.uploadedBy}` : "-");

                      const folderLabel =
                        d.fullPath ??
                        d.folderName ??
                        (d.folderId
                          ? (folderMap[d.folderId] ?? `Folder#${d.folderId}`)
                          : "-");

                      const deptLabel =
                        d.departmentName ??
                        departments.find(
                          (x) => x.departmentId === d.departmentId,
                        )?.departmentName ??
                        d.departmentId;

                      const DocIco = getDocIconByType(d.fileType);

                      return (
                        <tr key={`doc-${d.documentId}`}>
                          <td className="p-3">
                            <div className="flex items-start gap-2">
                              <DocIco className="w-5 h-5 mt-1 idoc-dd-iconAccent" />
                              <div className="font-semibold idoc-dd-strong">
                                {String(d.title ?? "")}
                              </div>
                            </div>
                          </td>

                          <td className="p-3">
                            <div className="idoc-dd-text">{d.description ?? "-"}</div>
                            <div className="text-xs idoc-dd-muted">
                              ID: {d.documentId} • {fmtDate(d.createdAt)}
                            </div>
                          </td>

                          <td className="p-3 whitespace-nowrap">{d.fileType ?? "-"}</td>

                          <td className="p-3 whitespace-nowrap">
                            <DepartmentBadge deptName={deptLabel?.toString() || "-"} />
                          </td>

                          <td className="p-3">{folderLabel}</td>
                          <td className="p-3 whitespace-nowrap">{ownerName}</td>

                          <td className="p-3 text-right whitespace-nowrap">
                            <ActionMenu
                              onDownload={() => downloadDoc(d)}
                              onEdit={() => openEditWithSwal(d)}
                              onDelete={() => deleteDoc(d)}
                            />
                          </td>
                        </tr>
                      );
                    })}

                    {visibleItems.length === 0 && (
                      <tr>
                        <td className="p-6 text-center font-semibold idoc-dd-muted" colSpan={7}>
                          {loading
                            ? "กำลังโหลดข้อมูล..."
                            : combinedItems.length === 0
                              ? "ยังไม่มีข้อมูล (ถ้า backend ว่างจริงจะขึ้นแบบนี้)"
                              : "ไม่พบรายการที่ตรงกับเงื่อนไข"}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* PAGINATION */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3 px-4 py-3 text-xs idoc-dd-pagination">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">Rows:</span>
                  <select
                    className="idoc-dd-smallselect"
                    value={docPageSize}
                    onChange={(e) => {
                      setDocPageSize(Number(e.target.value));
                      setDocPage(1);
                    }}
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                  </select>
                </div>

                <span className="font-semibold">
                  {filteredItems.length === 0
                    ? "0–0 of 0"
                    : `${(safePage - 1) * docPageSize + 1}–${Math.min(filteredItems.length, safePage * docPageSize)} of ${filteredItems.length}`}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    className="idoc-dd-navbtn"
                    onClick={() => setDocPage((p) => Math.max(1, p - 1))}
                    disabled={safePage <= 1}
                    title="ก่อนหน้า"
                  >
                    {"<"}
                  </button>
                  <button
                    className="idoc-dd-navbtn"
                    onClick={() => setDocPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safePage >= totalPages}
                    title="ถัดไป"
                  >
                    {">"}
                  </button>
                </div>
              </div>
            </div>

            <footer className="text-center pt-4 opacity-80 warp-in idoc-dd-footer" style={delay(420)}>
              <p className="text-xs font-bold uppercase tracking-[0.22em]">
                GEMs Integrate Solutions Co., Ltd.
              </p>
            </footer>
          </section>
        </div>
      </main>
    </div>
  );
}
