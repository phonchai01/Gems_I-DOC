/*============== หน้าจัดการแผนก (UI Tokenized: ใช้งานง่าย + Responsive มือถือ + รองรับ Dark) =================*/
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import ActionMenu from "@/app/components/documents/ActionMenu";
import { API_CONFIG } from "@/api_config";
import { authFetch } from "@/lib/authFetch";
import { DepartmentBadge } from "../../components/department/DepartmentBadge"; // แสดงแผนกด้วยสีจากการคำนวน

/* =========================
   Types
========================= */
interface Department {
  departmentId: number;
  departmentName: string;
}

type Me = {
  userId: number;
  username: string;
  roleName: string;
};

type UserRow = {
  id: number;
  username: string; // อาจเป็น "" ได้
  email: string;
  firstName: string;
  lastName: string;

  primaryDepartmentId: number; // แผนกหลัก
  roleId: number; // backend บางที่ require ตอน update
};

type UserDraft = {
  primaryDepartmentId?: number;
};

type ApiDocumentLite = {
  documentId: number;
  departmentId: number;
  title?: string | null;
  filePath?: string | null;
  fileType?: string | null;
};

type ApiFolderLite = {
  folderId: number;
  departmentId: number;
  folderName?: string | null;
  fullPath?: string | null;
};

type AccessLevel = "view" | "edit" | "share";

type UserDepartmentLink = {
  userDepartmentId: number;
  userId: number;
  departmentId: number;
  accessLevel?: string | null;
  isPrimary: boolean;
};

type UserInDeptRow = UserRow & {
  isPrimaryInThisDept: boolean;
  deptAccessLevel?: string | null;
};

/* ===========================================================
   SweetAlert helpers (Theme-ready: no hardcode colors)
=========================================================== */
const swalWidth = () => {
  if (typeof window === "undefined") return 640;
  const w = window.innerWidth || 1024;
  return w < 420 ? 340 : w < 640 ? 380 : 640;
};

const swalBase = {
  width: swalWidth(),
  customClass: {
    popup: "idoc-dept-swal",
    confirmButton: "idoc-dept-swal-btn idoc-dept-swal-btn--confirm",
    cancelButton: "idoc-dept-swal-btn idoc-dept-swal-btn--cancel",
  },
  buttonsStyling: false,
} as const;

const alertSuccess = (msg: string) =>
  Swal.fire({
    ...swalBase,
    icon: "success",
    title: "สำเร็จ",
    text: msg,
    timer: 1500,
    showConfirmButton: false,
  });

const alertError = (msg: string) =>
  Swal.fire({
    ...swalBase,
    icon: "error",
    title: "ผิดพลาด!",
    text: msg,
    confirmButtonText: "ตกลง",
  });

const alertConfirm = async (msg: string) => {
  const result = await Swal.fire({
    ...swalBase,
    title: "ยืนยันการทำรายการ?",
    text: msg,
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: "ใช่",
    cancelButtonText: "ยกเลิก",
  });
  return result.isConfirmed;
};

const alertLoading = (title = "กำลังทำรายการ...") =>
  Swal.fire({
    ...swalBase,
    title,
    html: `<div class="idoc-dept-swal-sub">โปรดรอสักครู่…</div>`,
    allowOutsideClick: false,
    didOpen: () => Swal.showLoading(),
    showConfirmButton: false,
  });

/* =========================
   Helpers
========================= */
async function safeJson(res: Response) {
  const txt = await res.text().catch(() => "");
  if (!txt) return null;
  try {
    return JSON.parse(txt);
  } catch {
    return null;
  }
}

function pickString(v: unknown, fallback = "") {
  const s = String(v ?? "").trim();
  return s ? s : fallback;
}

function pickNumber(v: unknown, fallback = 0) {
  const n = Number(v);
  return !isNaN(n) ? n : fallback;
}

function escapeHtml(s: string) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

const normalizeName = (s: string) =>
  s.trim().replace(/\s+/g, " ").toLowerCase();
const hasInvalidFolderChars = (s: string) =>
  s.includes("/") || s.includes("\\");
const isUnassignedName = (name: string) => {
  const n = normalizeName(name);
  return n === "unassigned" || n === "ไม่ระบุแผนก";
};

function trimSlash(s: string) {
  return String(s || "").replace(/\/+$/, "");
}

function joinUrl(base: string, path: string) {
  const b = trimSlash(base);
  const p = String(path || "").replace(/^\/+/, "");
  if (!b) return `/${p}`;
  return `${b}/${p}`;
}

function getBaseUrl(): string {
  const cfg = API_CONFIG as any;
  return String(cfg.BASE_URL ?? cfg.Base_URL ?? cfg.API_URL ?? "");
}

/** ยิง GET หลาย URL แล้วเอาอันแรกที่ไม่ 404 */
async function getFirstOkJson(urls: string[]) {
  let firstNon404: { res: Response; url: string } | null = null;

  for (const u of urls.filter(Boolean)) {
    try {
      const res = await authFetch(u);
      if (res.ok) {
        const j = await res.json().catch(() => null);
        return { ok: true as const, url: u, json: j };
      }
      if (!firstNon404 && res.status !== 404) firstNon404 = { res, url: u };
    } catch {
      // ignore
    }
  }

  if (firstNon404) {
    const err = await safeJson(firstNon404.res);
    return {
      ok: false as const,
      url: firstNon404.url,
      status: firstNon404.res.status,
      error: err,
    };
  }

  return { ok: false as const, url: "", status: 404, error: null };
}

/** ยิง POST JSON หลาย path แล้วเอาอันแรกที่ "ไม่ 404" */
async function postFirstNon404Json(base: string, paths: string[], body: any) {
  let firstNon404: { res: Response; url: string } | null = null;

  for (const p of paths) {
    const url = joinUrl(base, p);
    try {
      const res = await authFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      } as any);

      if (res.status === 404) continue;

      firstNon404 = { res, url };
      break;
    } catch {
      // ignore
    }
  }

  if (!firstNon404) {
    return { ok: false as const, status: 404, url: "", error: null };
  }

  if (!firstNon404.res.ok) {
    const err = await safeJson(firstNon404.res);
    return {
      ok: false as const,
      status: firstNon404.res.status,
      url: firstNon404.url,
      error: err,
    };
  }

  return {
    ok: true as const,
    status: firstNon404.res.status,
    url: firstNon404.url,
  };
}

/* ===========================================================
   ✅ Permission cache (ลดการยิงซ้ำ + เลิกยิง revoke แบบสุ่ม)
=========================================================== */
const docPermSetCache = new Map<number, Set<number> | null>();
const folderPermSetCache = new Map<number, Set<number> | null>();

async function getDocPermSetByUser(userId: number) {
  if (docPermSetCache.has(userId)) return docPermSetCache.get(userId)!;

  const base = getBaseUrl();
  const urls = [
    joinUrl(base, `documentpermissions/by-user/${userId}`),
    joinUrl(base, `documentpermissions/user/${userId}`),
    joinUrl(base, `DocumentPermissions/by-user/${userId}`),
    joinUrl(base, `DocumentPermissions/user/${userId}`),
  ];

  const r = await getFirstOkJson(urls);
  if (!r.ok) {
    docPermSetCache.set(userId, null);
    return null;
  }

  const raw = r.json;
  const arr: any[] = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.data)
      ? raw.data
      : Array.isArray(raw?.items)
        ? raw.items
        : [];

  const set = new Set<number>();
  for (const x of arr) {
    const id = pickNumber(x.documentId ?? x.DocumentId ?? x.id ?? x.Id, 0);
    if (id > 0) set.add(id);
  }

  docPermSetCache.set(userId, set);
  return set;
}

async function getFolderPermSetByUser(userId: number) {
  if (folderPermSetCache.has(userId)) return folderPermSetCache.get(userId)!;

  const base = getBaseUrl();
  const urls = [
    joinUrl(base, `FolderPermissions/by-user/${userId}`),
    joinUrl(base, `FolderPermissions/user/${userId}`),
    joinUrl(base, `folderpermissions/by-user/${userId}`),
    joinUrl(base, `folderpermissions/user/${userId}`),
  ];

  const r = await getFirstOkJson(urls);
  if (!r.ok) {
    folderPermSetCache.set(userId, null);
    return null;
  }

  const raw = r.json;
  const arr: any[] = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.data)
      ? raw.data
      : Array.isArray(raw?.items)
        ? raw.items
        : [];

  const set = new Set<number>();
  for (const x of arr) {
    const id = pickNumber(x.folderId ?? x.FolderId ?? x.id ?? x.Id, 0);
    if (id > 0) set.add(id);
  }

  folderPermSetCache.set(userId, set);
  return set;
}

function clearPermCacheForUser(userId: number) {
  docPermSetCache.delete(userId);
  folderPermSetCache.delete(userId);
}

/** โหลดเอกสารทั้งหมด (เพื่อ filter ตาม departmentId) */
async function fetchAllDocumentsLite(): Promise<ApiDocumentLite[]> {
  const base = getBaseUrl();
  const cfg = API_CONFIG as any;
  const docBase = String(cfg.Document_API_URL ?? cfg.DOCUMENT_API_URL ?? "");

  const urls = [
    joinUrl(base, "Documents"),
    joinUrl(base, "documents"),
    docBase ? trimSlash(docBase) : "",
    docBase ? joinUrl(docBase, "Documents") : "",
    docBase ? joinUrl(docBase, "documents") : "",
  ].filter(Boolean);

  const r = await getFirstOkJson(urls);
  if (!r.ok) {
    const msg =
      r.status === 404
        ? "ไม่พบ API เอกสาร (Documents) สำหรับโหลดรายการไฟล์"
        : r.error?.message || `โหลดเอกสารล้มเหลว (${r.status})`;
    throw new Error(msg + (r.url ? `\nURL: ${r.url}` : ""));
  }

  const raw = r.json;
  const arr: any[] = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.data)
      ? raw.data
      : Array.isArray(raw?.items)
        ? raw.items
        : [];

  return arr
    .map((x: any) => ({
      documentId: pickNumber(x.documentId ?? x.DocumentId ?? x.id ?? x.Id, 0),
      departmentId: pickNumber(x.departmentId ?? x.DepartmentId, 0),
      title: pickString(x.title ?? x.Title ?? x.fileName ?? x.FileName, ""),
      filePath: pickString(x.filePath ?? x.FilePath ?? x.path ?? x.Path, ""),
      fileType: pickString(x.fileType ?? x.FileType, ""),
    }))
    .filter((d) => d.documentId > 0 && d.departmentId > 0);
}

/** ✅ โหลดโฟลเดอร์ทั้งหมด (เพื่อ filter ตาม departmentId) */
async function fetchAllFoldersLite(): Promise<ApiFolderLite[]> {
  const base = getBaseUrl();
  const cfg = API_CONFIG as any;
  const folderBase = String(cfg.Folder_API_URL ?? cfg.FOLDER_API_URL ?? "");

  const urls = [
    folderBase ? `${trimSlash(folderBase)}?format=flat` : "",
    folderBase ? `${trimSlash(folderBase)}?tree=false` : "",
    joinUrl(base, "DocumentFolders?format=flat"),
    joinUrl(base, "DocumentFolders?tree=false"),
    joinUrl(base, "DocumentFolders"),
    joinUrl(base, "documentfolders?format=flat"),
  ].filter(Boolean);

  const r = await getFirstOkJson(urls);
  if (!r.ok) {
    const msg =
      r.status === 404
        ? "ไม่พบ API โฟลเดอร์ (DocumentFolders) สำหรับโหลดรายการโฟลเดอร์"
        : r.error?.message || `โหลดโฟลเดอร์ล้มเหลว (${r.status})`;
    throw new Error(msg + (r.url ? `\nURL: ${r.url}` : ""));
  }

  const raw = r.json;
  const arr: any[] = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.data)
      ? raw.data
      : Array.isArray(raw?.items)
        ? raw.items
        : [];

  return arr
    .map((x: any) => ({
      folderId: pickNumber(x.folderId ?? x.FolderId ?? x.id ?? x.Id, 0),
      departmentId: pickNumber(x.departmentId ?? x.DepartmentId, 0),
      folderName: pickString(
        x.folderName ?? x.FolderName ?? x.name ?? x.Name,
        "",
      ),
      fullPath: pickString(x.fullPath ?? x.FullPath ?? x.path ?? x.Path, ""),
    }))
    .filter((f) => f.folderId > 0 && f.departmentId > 0);
}

/** ให้สิทธิ์ดู (view) กับทุกไฟล์ในแผนกนั้น */
async function grantDefaultReadForDepartment(params: {
  departmentId: number;
  userId: number;
  accessLevel?: AccessLevel; // default view
  docsCache?: ApiDocumentLite[];
}) {
  const { departmentId, userId, docsCache } = params;
  const accessLevel: AccessLevel = params.accessLevel ?? "view";

  const base = getBaseUrl();
  const docs = docsCache ?? (await fetchAllDocumentsLite());
  const docIds = docs
    .filter((d) => Number(d.departmentId) === Number(departmentId))
    .map((d) => d.documentId);

  if (docIds.length === 0) {
    return { total: 0, success: 0, failed: 0, failedList: [] as any[] };
  }

  const failedList: { documentId: number; reason: string }[] = [];
  let okCount = 0;

  const grantPaths = [
    "documentpermissions/grant",
    "DocumentPermissions/grant",
    "DocumentPermissions/Grant",
  ];

  for (let i = 0; i < docIds.length; i++) {
    const docId = docIds[i];

    const res = await postFirstNon404Json(base, grantPaths, {
      documentId: docId,
      userId,
      accessLevel,
    });

    if (!res.ok) {
      const msg =
        res.status === 404
          ? `ไม่พบ API DocumentPermissions/grant (404)`
          : res.error?.message || `${res.status}`;
      failedList.push({ documentId: docId, reason: msg });
    } else {
      okCount++;
    }

    if (
      Swal.isVisible() &&
      (i === 0 || (i + 1) % 12 === 0 || i === docIds.length - 1)
    ) {
      const pct = Math.round(((i + 1) / docIds.length) * 100);
      Swal.update({
        html: `
          <div class="idoc-dept-swal-progress">
            กำลังให้สิทธิ์ไฟล์: <b>${i + 1}</b> / <b>${docIds.length}</b> (${pct}%)
          </div>
          <div class="idoc-dept-swal-sub">
            AccessLevel: <b>${escapeHtml(accessLevel)}</b> • DeptId: <b>${departmentId}</b> • UserId: <b>${userId}</b>
          </div>
        `,
      });
    }
  }

  return {
    total: docIds.length,
    success: okCount,
    failed: failedList.length,
    failedList,
  };
}

/** ✅ ให้สิทธิ์ดู (view) กับทุกโฟลเดอร์ในแผนกนั้น */
async function grantDefaultFolderReadForDepartment(params: {
  departmentId: number;
  userId: number;
  accessLevel?: AccessLevel; // default view
  foldersCache?: ApiFolderLite[];
}) {
  const { departmentId, userId, foldersCache } = params;
  const accessLevel: AccessLevel = params.accessLevel ?? "view";

  const base = getBaseUrl();
  const folders = foldersCache ?? (await fetchAllFoldersLite());
  const folderIds = folders
    .filter((f) => Number(f.departmentId) === Number(departmentId))
    .map((f) => f.folderId);

  if (folderIds.length === 0) {
    return { total: 0, success: 0, failed: 0, failedList: [] as any[] };
  }

  const failedList: { folderId: number; reason: string }[] = [];
  let okCount = 0;

  const grantPaths = [
    "FolderPermissions/grant",
    "folderpermissions/grant",
    "DocumentFolderPermissions/grant",
    "documentfolderpermissions/grant",
  ];

  for (let i = 0; i < folderIds.length; i++) {
    const folderId = folderIds[i];

    const res = await postFirstNon404Json(base, grantPaths, {
      folderId,
      userId,
      accessLevel,
    });

    if (!res.ok) {
      const msg =
        res.status === 404
          ? `ไม่พบ API FolderPermissions/DocumentFolderPermissions grant (404)`
          : res.error?.message || `${res.status}`;
      failedList.push({ folderId, reason: msg });
    } else {
      okCount++;
    }

    if (
      Swal.isVisible() &&
      (i === 0 || (i + 1) % 20 === 0 || i === folderIds.length - 1)
    ) {
      const pct = Math.round(((i + 1) / folderIds.length) * 100);
      Swal.update({
        html: `
          <div class="idoc-dept-swal-progress">
            กำลังให้สิทธิ์โฟลเดอร์: <b>${i + 1}</b> / <b>${folderIds.length}</b> (${pct}%)
          </div>
          <div class="idoc-dept-swal-sub">
            AccessLevel: <b>${escapeHtml(accessLevel)}</b> • DeptId: <b>${departmentId}</b> • UserId: <b>${userId}</b>
          </div>
        `,
      });
    }
  }

  return {
    total: folderIds.length,
    success: okCount,
    failed: failedList.length,
    failedList,
  };
}

/** ✅ revoke สิทธิ์ไฟล์ทั้งหมดในแผนกนั้น (เฉพาะที่มี permission จริง เพื่อลด 404) */
async function revokeReadForDepartment(params: {
  departmentId: number;
  userId: number;
  docsCache?: ApiDocumentLite[];
}) {
  const { departmentId, userId, docsCache } = params;

  const base = getBaseUrl();
  const docs = docsCache ?? (await fetchAllDocumentsLite());
  const deptDocIds = docs
    .filter((d) => Number(d.departmentId) === Number(departmentId))
    .map((d) => d.documentId);

  if (deptDocIds.length === 0) {
    return { total: 0, success: 0, failed: 0, failedList: [] as any[] };
  }

  const permSet = await getDocPermSetByUser(userId);
  const docIds = permSet
    ? deptDocIds.filter((id) => permSet.has(id))
    : deptDocIds;

  if (docIds.length === 0) {
    return { total: 0, success: 0, failed: 0, failedList: [] as any[] };
  }

  const failedList: { documentId: number; reason: string }[] = [];
  let okCount = 0;

  const revokePaths = [
    "documentpermissions/revoke",
    "DocumentPermissions/revoke",
    "DocumentPermissions/Revoke",
  ];

  for (let i = 0; i < docIds.length; i++) {
    const docId = docIds[i];

    const res = await postFirstNon404Json(base, revokePaths, {
      documentId: docId,
      userId,
    });

    if (!res.ok) {
      if (res.status === 404) {
        failedList.push({
          documentId: docId,
          reason: "revoke 404 (อาจไม่มี permission/หรือ endpoint ไม่ตรง)",
        });
      } else {
        failedList.push({
          documentId: docId,
          reason: res.error?.message || `${res.status}`,
        });
      }
    } else {
      okCount++;
      if (permSet) permSet.delete(docId);
    }

    if (
      Swal.isVisible() &&
      (i === 0 || (i + 1) % 16 === 0 || i === docIds.length - 1)
    ) {
      const pct = Math.round(((i + 1) / docIds.length) * 100);
      Swal.update({
        html: `
          <div class="idoc-dept-swal-progress">
            กำลังลบสิทธิ์ไฟล์: <b>${i + 1}</b> / <b>${docIds.length}</b> (${pct}%)
          </div>
          <div class="idoc-dept-swal-sub">
            DeptId: <b>${departmentId}</b> • UserId: <b>${userId}</b>
          </div>
        `,
      });
    }
  }

  return {
    total: docIds.length,
    success: okCount,
    failed: failedList.length,
    failedList,
  };
}

/** ✅ revoke สิทธิ์โฟลเดอร์ทั้งหมดในแผนกนั้น (เฉพาะที่มี permission จริง เพื่อลด 404) */
async function revokeFolderReadForDepartment(params: {
  departmentId: number;
  userId: number;
  foldersCache?: ApiFolderLite[];
}) {
  const { departmentId, userId, foldersCache } = params;

  const base = getBaseUrl();
  const folders = foldersCache ?? (await fetchAllFoldersLite());
  const deptFolderIds = folders
    .filter((f) => Number(f.departmentId) === Number(departmentId))
    .map((f) => f.folderId);

  if (deptFolderIds.length === 0) {
    return { total: 0, success: 0, failed: 0, failedList: [] as any[] };
  }

  const permSet = await getFolderPermSetByUser(userId);
  const folderIds = permSet
    ? deptFolderIds.filter((id) => permSet.has(id))
    : deptFolderIds;

  if (folderIds.length === 0) {
    return { total: 0, success: 0, failed: 0, failedList: [] as any[] };
  }

  const failedList: { folderId: number; reason: string }[] = [];
  let okCount = 0;

  const revokePaths = [
    "FolderPermissions/revoke",
    "folderpermissions/revoke",
    "DocumentFolderPermissions/revoke",
    "documentfolderpermissions/revoke",
  ];

  for (let i = 0; i < folderIds.length; i++) {
    const folderId = folderIds[i];

    const res = await postFirstNon404Json(base, revokePaths, {
      folderId,
      userId,
    });

    if (!res.ok) {
      if (res.status === 404) {
        failedList.push({
          folderId,
          reason: "revoke 404 (อาจไม่มี permission/หรือ endpoint ไม่ตรง)",
        });
      } else {
        failedList.push({
          folderId,
          reason: res.error?.message || `${res.status}`,
        });
      }
    } else {
      okCount++;
      if (permSet) permSet.delete(folderId);
    }

    if (
      Swal.isVisible() &&
      (i === 0 || (i + 1) % 25 === 0 || i === folderIds.length - 1)
    ) {
      const pct = Math.round(((i + 1) / folderIds.length) * 100);
      Swal.update({
        html: `
          <div class="idoc-dept-swal-progress">
            กำลังลบสิทธิ์โฟลเดอร์: <b>${i + 1}</b> / <b>${folderIds.length}</b> (${pct}%)
          </div>
          <div class="idoc-dept-swal-sub">
            DeptId: <b>${departmentId}</b> • UserId: <b>${userId}</b>
          </div>
        `,
      });
    }
  }

  return {
    total: folderIds.length,
    success: okCount,
    failed: failedList.length,
    failedList,
  };
}

/* ===========================================================
   PAGE
=========================================================== */
export default function DepartmentsPage() {
  const [me, setMe] = useState<Me | null>(null);
  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  const [departments, setDepartments] = useState<Department[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [userDepartments, setUserDepartments] = useState<UserDepartmentLink[]>(
    [],
  );

  const [searchDept, setSearchDept] = useState("");
  const [searchUser, setSearchUser] = useState("");

  const [selectedDeptId, setSelectedDeptId] = useState<number | null>(null);

  // draft สำหรับแก้หลายคน
  const [draftByUserId, setDraftByUserId] = useState<Record<number, UserDraft>>(
    {},
  );
  const [selectedUserIds, setSelectedUserIds] = useState<Set<number>>(
    new Set(),
  );

  // bulk control: department เท่านั้น (ย้ายแผนกหลัก)
  const [bulkDeptId, setBulkDeptId] = useState<number>(0);

  // ✅ เพิ่มแผนกรอง
  const [secondaryDeptId, setSecondaryDeptId] = useState<number>(0);

  const [isLoading, setIsLoading] = useState(false);
  const warnedRef = useRef(false);

  // cache docs/folders (ลดการโหลดซ้ำ)
  const docsCacheRef = useRef<ApiDocumentLite[] | null>(null);
  const foldersCacheRef = useRef<ApiFolderLite[] | null>(null);

  const roleLower = (me?.roleName ?? "").toLowerCase();
  const isAdmin = roleLower.includes("admin");
  const canManage = isAdmin;

  const deptRef = useRef<Department[]>([]);
  useEffect(() => {
    deptRef.current = departments;
  }, [departments]);

  /* =========================
     Load
  ========================= */
  const fetchDepartments = async () => {
    const res = await authFetch(`${API_CONFIG.BASE_URL}Departments`);
    const data = res.ok ? await res.json().catch(() => null) : null;
    const list: Department[] = Array.isArray(data) ? data : [];

    // ✅ ซ่อน Unassigned/ไม่ระบุแผนก ในหน้ารายชื่อแผนก
    const filtered = list.filter(
      (d) => !isUnassignedName(d.departmentName || ""),
    );
    setDepartments(filtered);
    return filtered;
  };

  const fetchUsers = async () => {
    const res = await authFetch(`${API_CONFIG.BASE_URL}Users`);
    const json = res.ok ? await res.json().catch(() => null) : null;

    const rawUsers: any[] = Array.isArray(json)
      ? json
      : Array.isArray(json?.data)
        ? json.data
        : [];

    const mapped: UserRow[] = rawUsers.map((u: any) => {
      const id = pickNumber(u.userId ?? u.UserId ?? u.id);
      const username = pickString(u.username ?? u.Username, "");
      const email = pickString(u.email ?? u.Email);
      const firstName = pickString(u.firstName ?? u.FirstName);
      const lastName = pickString(u.lastName ?? u.LastName);

      const primaryDepartmentId = pickNumber(
        u.primaryDepartmentId ??
          u.PrimaryDepartmentId ??
          u.departmentId ??
          u.DepartmentId,
        0,
      );

      const roleId = pickNumber(u.roleId ?? u.RoleId, 0);

      return {
        id,
        username,
        email,
        firstName,
        lastName,
        primaryDepartmentId,
        roleId,
      };
    });

    setUsers(mapped);
    return mapped;
  };

  const fetchUserDepartments = async () => {
    const res = await authFetch(`${API_CONFIG.BASE_URL}UserDepartments`);
    const json = res.ok ? await res.json().catch(() => null) : null;

    const raw: any[] = Array.isArray(json)
      ? json
      : Array.isArray(json?.data)
        ? json.data
        : [];

    const mapped: UserDepartmentLink[] = raw
      .map((x: any) => ({
        userDepartmentId: pickNumber(
          x.userDepartmentId ?? x.UserDepartmentId,
          0,
        ),
        userId: pickNumber(x.userId ?? x.UserId, 0),
        departmentId: pickNumber(x.departmentId ?? x.DepartmentId, 0),
        accessLevel: (x.accessLevel ?? x.AccessLevel ?? null) as any,
        isPrimary: Boolean(x.isPrimary ?? x.IsPrimary ?? false),
      }))
      .filter(
        (x) => x.userDepartmentId > 0 && x.userId > 0 && x.departmentId > 0,
      );

    setUserDepartments(mapped);
    return mapped;
  };

  const loadAll = async () => {
    try {
      setIsLoading(true);

      // me
      let meMapped: Me | null = null;
      try {
        const meRes = await authFetch(`${API_CONFIG.BASE_URL}Users/me`);
        if (meRes.ok) {
          const j: any = await meRes.json().catch(() => null);
          meMapped = {
            userId: pickNumber(j?.userId ?? j?.UserId ?? j?.id),
            username: pickString(j?.username ?? j?.Username),
            roleName: pickString(j?.roleName ?? j?.RoleName ?? j?.role),
          };
          setMe(meMapped);
        }
      } catch {
        // ignore
      }

      if (!meMapped?.userId) {
        if (!warnedRef.current) {
          warnedRef.current = true;
          await Swal.fire(
            "แจ้งเตือน",
            "โหลดข้อมูลผู้ใช้จาก /Users/me ไม่ได้ — ไม่แสดงข้อมูลเพื่อความปลอดภัย",
            "warning",
          );
        }
        setDepartments([]);
        setUsers([]);
        setUserDepartments([]);
        return;
      }

      const deptList = await fetchDepartments();
      await fetchUsers();
      await fetchUserDepartments();

      // ถ้า selectedDeptId หายไป ให้ reset
      if (
        selectedDeptId &&
        !deptList.some((d) => d.departmentId === selectedDeptId)
      ) {
        setSelectedDeptId(null);
        setDraftByUserId({});
        setSelectedUserIds(new Set());
        setBulkDeptId(0);
        setSecondaryDeptId(0);
      }
    } catch (e) {
      console.error(e);
      await alertError("โหลดข้อมูลล้มเหลว");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reloadAll = async () => {
    await loadAll();
  };

  /* =========================
     Derived
  ========================= */
  const deptNameById = useMemo(() => {
    const m = new Map<number, string>();
    for (const d of departments)
      m.set(Number(d.departmentId), d.departmentName);
    return m;
  }, [departments]);

  // ✅ map user -> deptIds (หลัก+รอง)
  const deptIdsByUserId = useMemo(() => {
    const m = new Map<number, Set<number>>();
    for (const ud of userDepartments) {
      const uid = Number(ud.userId || 0);
      const did = Number(ud.departmentId || 0);
      if (!uid || !did) continue;
      if (!m.has(uid)) m.set(uid, new Set<number>());
      m.get(uid)!.add(did);
    }
    return m;
  }, [userDepartments]);

  const getUserDeptIds = (userId: number): number[] => {
    const set = deptIdsByUserId.get(userId);
    return set ? Array.from(set) : [];
  };

  // ✅ จำนวนผู้ใช้ต่อแผนก = นับจาก UserDepartments (รวมหลัก+รอง)
  const deptCountMap = useMemo(() => {
    const map = new Map<number, Set<number>>();
    for (const ud of userDepartments) {
      const did = Number(ud.departmentId || 0);
      const uid = Number(ud.userId || 0);
      if (!did || !uid) continue;
      if (!map.has(did)) map.set(did, new Set<number>());
      map.get(did)!.add(uid);
    }
    const out = new Map<number, number>();
    for (const [did, set] of map.entries()) out.set(did, set.size);
    return out;
  }, [userDepartments]);

  const filteredDepts = useMemo(() => {
    const q = searchDept.toLowerCase().trim();
    return departments.filter((d) =>
      String(d.departmentName ?? "")
        .toLowerCase()
        .includes(q),
    );
  }, [departments, searchDept]);

  const selectedDept = useMemo(
    () => departments.find((d) => d.departmentId === selectedDeptId) || null,
    [departments, selectedDeptId],
  );

  // ✅ รายชื่อผู้ใช้ในแผนกที่เลือก = จาก UserDepartments (มีทั้งหลัก/รอง และ primary ขึ้นก่อน)
  const usersInSelectedDept = useMemo<UserInDeptRow[]>(() => {
    if (!selectedDeptId) return [];

    const rows = userDepartments.filter(
      (x) => Number(x.departmentId) === Number(selectedDeptId),
    );

    const list: UserInDeptRow[] = rows
      .map((r) => {
        const u = users.find((x) => x.id === r.userId);
        if (!u) return null;
        return {
          ...u,
          isPrimaryInThisDept: Boolean(r.isPrimary),
          deptAccessLevel: r.accessLevel ?? null,
        } as UserInDeptRow;
      })
      .filter(Boolean) as UserInDeptRow[];

    const q = searchUser.toLowerCase().trim();
    const filtered = !q
      ? list
      : list.filter((u) => {
          const fullName = `${u.firstName} ${u.lastName}`.trim().toLowerCase();
          return (
            (u.username || "").toLowerCase().includes(q) ||
            (u.email || "").toLowerCase().includes(q) ||
            fullName.includes(q)
          );
        });

    // primary before secondary
    filtered.sort(
      (a, b) => Number(b.isPrimaryInThisDept) - Number(a.isPrimaryInThisDept),
    );
    return filtered;
  }, [users, userDepartments, selectedDeptId, searchUser]);

  const getEffectiveDeptId = (u: UserRow) =>
    draftByUserId[u.id]?.primaryDepartmentId ?? u.primaryDepartmentId;

  const isUserChanged = (u: UserRow) => {
    const d = draftByUserId[u.id];
    if (!d) return false;
    return (
      typeof d.primaryDepartmentId === "number" &&
      d.primaryDepartmentId !== u.primaryDepartmentId
    );
  };

  const changedCount = useMemo(() => {
    if (!selectedDeptId) return 0;
    return usersInSelectedDept.reduce(
      (acc, u) => acc + (isUserChanged(u) ? 1 : 0),
      0,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usersInSelectedDept, draftByUserId, selectedDeptId]);

  /* =========================
     Department CRUD
  ========================= */
  const isDuplicateDeptName = (name: string, ignoreId?: number) => {
    const n = normalizeName(name);
    return deptRef.current.some((d) => {
      if (ignoreId && d.departmentId === ignoreId) return false;
      return normalizeName(d.departmentName) === n;
    });
  };

  const openAddDeptForm = async () => {
    if (!canManage) return;

    await fetchDepartments();

    const { value, isConfirmed } = await Swal.fire({
      ...swalBase,
      title: "เพิ่มแผนกใหม่",
      html: `
        <div style="text-align:left">
          <div class="idoc-dept-swal-sub" style="margin:6px 0 10px">
            ใส่ชื่อแผนกให้ชัดเจน • ห้ามมี / หรือ \\ • ห้ามซ้ำ
          </div>
          <input id="swal-dept-name" class="swal2-input idoc-dept-swal-input" placeholder="ชื่อแผนก" style="margin-top:8px">
          <div class="idoc-dept-swal-sub" style="margin-top:10px; line-height:1.6">
            <div>• ห้ามใช้ <b>/</b> หรือ <b>\\</b></div>
            <div>• ห้ามตั้งชื่อซ้ำ</div>
          </div>
        </div>
      `,
      showCancelButton: true,
      focusConfirm: false,
      confirmButtonText: "เพิ่มแผนก",
      cancelButtonText: "ยกเลิก",
      preConfirm: () => {
        const raw =
          (document.getElementById("swal-dept-name") as any)?.value ?? "";
        const name = String(raw).trim().replace(/\s+/g, " ");

        if (!name) {
          Swal.showValidationMessage("กรุณากรอกชื่อแผนก");
          return false;
        }
        if (hasInvalidFolderChars(name)) {
          Swal.showValidationMessage("ห้ามใช้ / หรือ \\ ในชื่อแผนก");
          return false;
        }
        if (isDuplicateDeptName(name)) {
          Swal.showValidationMessage("ชื่อแผนกซ้ำ กรุณาตั้งชื่อใหม่");
          return false;
        }
        if (isUnassignedName(name)) {
          Swal.showValidationMessage(
            "ไม่อนุญาตให้ใช้ชื่อ Unassigned/ไม่ระบุแผนก",
          );
          return false;
        }

        return { departmentName: name };
      },
    });

    if (!isConfirmed) return;

    try {
      alertLoading("กำลังเพิ่มแผนก...");

      const res = await authFetch(`${API_CONFIG.BASE_URL}Departments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      } as any);

      if (!res.ok) {
        const json = await safeJson(res);
        Swal.close();
        if (res.status === 409)
          return alertError("ชื่อแผนกซ้ำ กรุณาตั้งชื่อใหม่");
        return alertError(json?.error || json?.message || "เพิ่มแผนกล้มเหลว");
      }

      Swal.close();
      alertSuccess("เพิ่มแผนกสำเร็จ!");
      await reloadAll();
    } catch (e) {
      console.error(e);
      Swal.close();
      alertError("เพิ่มแผนกล้มเหลว");
    }
  };

  const openEditDeptForm = async (dept: Department) => {
    if (!canManage) return;

    await fetchDepartments();

    const { value, isConfirmed } = await Swal.fire({
      ...swalBase,
      title: "แก้ไขแผนก",
      html: `
        <div style="text-align:left">
          <div class="idoc-dept-swal-sub" style="margin:6px 0 10px">
            แก้ชื่อแผนก • ห้ามมี / หรือ \\ • ห้ามซ้ำ
          </div>
          <input id="swal-dept-name" class="swal2-input idoc-dept-swal-input" value="${escapeHtml(dept.departmentName)}" style="margin-top:8px">
          <div class="idoc-dept-swal-sub" style="margin-top:10px; line-height:1.6">
            <div>• ห้ามใช้ <b>/</b> หรือ <b>\\</b></div>
            <div>• ห้ามตั้งชื่อซ้ำ</div>
          </div>
        </div>
      `,
      showCancelButton: true,
      focusConfirm: false,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      preConfirm: () => {
        const raw =
          (document.getElementById("swal-dept-name") as any)?.value ?? "";
        const name = String(raw).trim().replace(/\s+/g, " ");

        if (!name) {
          Swal.showValidationMessage("กรุณากรอกชื่อแผนก");
          return false;
        }
        if (hasInvalidFolderChars(name)) {
          Swal.showValidationMessage("ห้ามใช้ / หรือ \\ ในชื่อแผนก");
          return false;
        }
        if (isDuplicateDeptName(name, dept.departmentId)) {
          Swal.showValidationMessage("ชื่อแผนกซ้ำ กรุณาตั้งชื่อใหม่");
          return false;
        }
        if (isUnassignedName(name)) {
          Swal.showValidationMessage(
            "ไม่อนุญาตให้ใช้ชื่อ Unassigned/ไม่ระบุแผนก",
          );
          return false;
        }

        return { departmentId: dept.departmentId, departmentName: name };
      },
    });

    if (!isConfirmed) return;

    try {
      alertLoading("กำลังบันทึก...");

      const res = await authFetch(`${API_CONFIG.BASE_URL}Departments/update`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      } as any);

      if (!res.ok) {
        const json = await safeJson(res);
        Swal.close();
        if (res.status === 409)
          return alertError("ชื่อแผนกซ้ำ กรุณาตั้งชื่อใหม่");
        return alertError(json?.error || json?.message || "แก้ไขแผนกล้มเหลว");
      }

      Swal.close();
      alertSuccess("แก้ไขแผนกสำเร็จ!");
      await reloadAll();
    } catch (e) {
      console.error(e);
      Swal.close();
      alertError("แก้ไขแผนกล้มเหลว");
    }
  };

  // ===== deleteDepartment (logic เดิมทั้งหมด) =====
  type DepartmentDeletePreview = {
    folderCount: number;
    documentCount: number;
    userCount: number;
  };

  function normalizePreview(x: any): DepartmentDeletePreview {
    const p = x?.preview ?? x ?? {};
    return {
      folderCount: Number(p.folderCount ?? p.FolderCount ?? 0) || 0,
      documentCount: Number(p.documentCount ?? p.DocumentCount ?? 0) || 0,
      userCount: Number(p.userCount ?? p.UserCount ?? 0) || 0,
    };
  }

  function previewHtml(deptName: string, p: DepartmentDeletePreview) {
    return `
    <div style="text-align:left;line-height:1.75">
      <div>แผนก: <b>${escapeHtml(deptName)}</b></div>
      <div style="margin-top:8px">
        <div>📁 โฟลเดอร์ที่ผูกอยู่: <b>${p.folderCount}</b></div>
        <div>📄 เอกสารที่ผูกอยู่: <b>${p.documentCount}</b></div>
        <div>👤 ผู้ใช้ที่ผูกอยู่: <b>${p.userCount}</b></div>
      </div>
      <div style="margin-top:10px;font-size:12px;opacity:.85">
        * ถ้ายังมีรายการผูกอยู่ ระบบจะกันไว้และตอบ 409 (Conflict) เพื่อความปลอดภัย
      </div>
    </div>
  `;
  }

  function getErrStatus(e: any): number | null {
    const s = Number(e?.status);
    return Number.isFinite(s) ? s : null;
  }
  function getErrBody(e: any): any {
    return e?.body ?? null;
  }

  const ORPHAN_DEPARTMENT_ID = 2;

  const deleteDepartment = async (dept: Department) => {
    if (!canManage) return;

    if (isUnassignedName(dept.departmentName || "")) {
      await alertError("ห้ามลบแผนกสำรอง (Unassigned/ไม่ระบุแผนก)");
      return;
    }

    const ok = await alertConfirm(`ต้องการลบแผนก: ${dept.departmentName}?`);
    if (!ok) return;

    let preview: DepartmentDeletePreview = {
      folderCount: 0,
      documentCount: 0,
      userCount: 0,
    };
    try {
      const pr = await authFetch(
        `${API_CONFIG.BASE_URL}Departments/${dept.departmentId}/delete-preview`,
        { method: "GET" } as any,
      );
      const pj = pr.ok ? await pr.json().catch(() => null) : await safeJson(pr);
      preview = normalizePreview(pj);
    } catch (e: any) {
      const body = getErrBody(e);
      if (body?.preview) preview = normalizePreview(body);
    }

    const hasRefs =
      preview.folderCount > 0 ||
      preview.documentCount > 0 ||
      preview.userCount > 0;

    if (hasRefs) {
      const hasBlockingRefs = preview.documentCount > 0 || preview.userCount > 0;

      // ✅ ถ้ามีเอกสาร/ผู้ใช้ผูกอยู่ → แจ้งเตือนอย่างเดียว (ปุ่มเดียว) แล้วห้ามลบ
      if (hasBlockingRefs) {
        await Swal.fire({
          ...swalBase,
          icon: "warning",
          title: "ลบไม่ได้",
          html: previewHtml(dept.departmentName, preview),
          showCancelButton: false,
          confirmButtonText: "โอเค",
        });
        return;
      }

      // ✅ กรณีเหลือ “แค่โฟลเดอร์” (doc=0,user=0) → ทำ detach โฟลเดอร์ให้อัตโนมัติ แล้วลบ
      try {
        alertLoading("กำลังลบแผนก (detach โฟลเดอร์)...");

        const url = `${API_CONFIG.BASE_URL}Departments/delete-detach`;

        let res: Response | null = null;
        let thrown: any = null;

        try {
          res = await authFetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              departmentId: dept.departmentId,

              // ✅ auto detach เฉพาะโฟลเดอร์
              detachFolders: true,
              detachDocuments: false,
              detachUsers: false,

              orphanDepartmentId: ORPHAN_DEPARTMENT_ID,
              cleanFolderPermissions: true,
              clearDocumentPermissions: false,
            }),
          } as any);
        } catch (e: any) {
          thrown = e;
        }

        if (!res) {
          const status = getErrStatus(thrown);
          const body = getErrBody(thrown);
          Swal.close();

          if (status === 409) {
            const p = normalizePreview(body?.preview ?? {});
            await Swal.fire({
              ...swalBase,
              icon: "warning",
              title: "ลบไม่ได้",
              html:
                (body?.error
                  ? `<div style="margin-bottom:8px"><b>${escapeHtml(body.error)}</b></div>`
                  : "") + previewHtml(dept.departmentName, p),
              showCancelButton: false,
              confirmButtonText: "โอเค",
            });
            return;
          }

          return alertError(
            body?.error || body?.message || thrown?.message || "ลบแผนกล้มเหลว",
          );
        }

        if (!res.ok) {
          const json = await safeJson(res);
          Swal.close();

          if (res.status === 409) {
            const p = normalizePreview(json?.preview ?? {});
            await Swal.fire({
              ...swalBase,
              icon: "warning",
              title: "ลบไม่ได้",
              html:
                (json?.error
                  ? `<div style="margin-bottom:8px"><b>${escapeHtml(json.error)}</b></div>`
                  : "") + previewHtml(dept.departmentName, p),
              showCancelButton: false,
              confirmButtonText: "โอเค",
            });
            return;
          }

          return alertError(json?.error || json?.message || "ลบแผนกล้มเหลว");
        }

        Swal.close();
        await alertSuccess("ลบแผนกสำเร็จ!");
        await reloadAll();
        return;
      } catch (e: any) {
        console.error(e);
        Swal.close();
        return alertError(e?.message ?? "ลบแผนกล้มเหลว");
      }
    }


    try {
      alertLoading("กำลังลบแผนก...");

      let res: Response | null = null;
      let thrown: any = null;

      try {
        res = await authFetch(`${API_CONFIG.BASE_URL}Departments/delete`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ departmentId: dept.departmentId }),
        } as any);
      } catch (e: any) {
        thrown = e;
      }

      if (!res) {
        const status = getErrStatus(thrown);
        const body = getErrBody(thrown);
        Swal.close();

        if (status === 409) {
          const p = normalizePreview(body?.preview ?? {});
          await Swal.fire({
            ...swalBase,
            icon: "warning",
            title: "ลบไม่ได้",
            html:
              (body?.error
                ? `<div style="margin-bottom:8px"><b>${escapeHtml(body.error)}</b></div>`
                : "") + previewHtml(dept.departmentName, p),
            confirmButtonText: "รับทราบ",
          });
          return;
        }

        return alertError(
          body?.error || body?.message || thrown?.message || "ลบแผนกล้มเหลว",
        );
      }

      if (!res.ok) {
        const json = await safeJson(res);
        Swal.close();

        if (res.status === 409) {
          const p = normalizePreview(json?.preview ?? {});
          await Swal.fire({
            ...swalBase,
            icon: "warning",
            title: "ลบไม่ได้",
            html:
              (json?.error
                ? `<div style="margin-bottom:8px"><b>${escapeHtml(json.error)}</b></div>`
                : "") + previewHtml(dept.departmentName, p),
            confirmButtonText: "รับทราบ",
          });
          return;
        }

        return alertError(json?.error || json?.message || "ลบแผนกล้มเหลว");
      }

      Swal.close();
      alertSuccess("ลบแผนกสำเร็จ!");
      await reloadAll();
    } catch (e) {
      console.error(e);
      Swal.close();
      alertError("ลบแผนกล้มเหลว");
    }
  };

  /* =========================
     Bulk Department change
  ========================= */
  const enterDeptManage = (deptId: number) => {
    setSelectedDeptId(deptId);
    setSearchUser("");
    setDraftByUserId({});
    setSelectedUserIds(new Set());
    setBulkDeptId(0);
    setSecondaryDeptId(0);
  };

  const toggleSelectAll = () => {
    const ids = usersInSelectedDept.map((u) => u.id);
    setSelectedUserIds((prev) => {
      if (prev.size === ids.length && ids.length > 0) return new Set();
      return new Set(ids);
    });
  };

  const toggleSelectOne = (id: number) => {
    setSelectedUserIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const setUserDraft = (userId: number, patch: UserDraft) => {
    setDraftByUserId((prev) => {
      const next = { ...prev };
      next[userId] = { ...(next[userId] ?? {}), ...patch };

      const u = users.find((x) => x.id === userId);
      if (u) {
        const effDept =
          next[userId].primaryDepartmentId ?? u.primaryDepartmentId;
        if (effDept === u.primaryDepartmentId) delete next[userId];
      }
      return next;
    });
  };

  const clearUserDraft = (userId: number) => {
    setDraftByUserId((prev) => {
      const next = { ...prev };
      delete next[userId];
      return next;
    });
  };

  const applyBulkToSelected = () => {
    if (!canManage) return;

    const ids = Array.from(selectedUserIds);
    if (!ids.length) return alertError("กรุณาติ๊กเลือกผู้ใช้อย่างน้อย 1 คน");
    if (!bulkDeptId) return alertError("กรุณาเลือกแผนกที่ต้องการย้าย");

    setDraftByUserId((prev) => {
      const next = { ...prev };
      for (const id of ids) {
        next[id] = { ...(next[id] ?? {}), primaryDepartmentId: bulkDeptId };
      }
      return next;
    });

    alertSuccess("ตั้งค่าแผนกให้ผู้ใช้ที่เลือกแล้ว");
  };

  /* =========================
     ✅ เอาผู้ใช้ออกจากแผนกนี้ (เฉพาะ Secondary)
  ========================= */
  const removeUserFromSelectedDept = async (u: UserInDeptRow) => {
    if (!canManage) return;
    if (!selectedDeptId) return alertError("กรุณาเลือกแผนกก่อน");

    if (u.isPrimaryInThisDept) {
      return alertError(
        "ผู้ใช้นี้เป็น Primary ในแผนกนี้ — ต้องย้ายแผนกหลักก่อน",
      );
    }

    const deptName = selectedDept?.departmentName ?? `Dept#${selectedDeptId}`;
    const ok = await alertConfirm(
      `ต้องการเอา "${u.email || u.username || `User#${u.id}`}" ออกจากแผนก "${deptName}" ใช่ไหม?\n(ระบบจะลบสิทธิ์ไฟล์/โฟลเดอร์ของแผนกนี้ด้วย)`,
    );
    if (!ok) return;

    try {
      alertLoading("กำลังเอาออกจากแผนก + ลบสิทธิ์ไฟล์/โฟลเดอร์...");

      if (!docsCacheRef.current)
        docsCacheRef.current = await fetchAllDocumentsLite();
      if (!foldersCacheRef.current)
        foldersCacheRef.current = await fetchAllFoldersLite();

      const currentDeptIds = Array.from(
        new Set<number>(
          [...getUserDeptIds(u.id), Number(u.primaryDepartmentId || 0)].filter(
            (x) => x > 0,
          ),
        ),
      );

      const nextDeptIds = currentDeptIds.filter(
        (id) => id !== Number(selectedDeptId),
      );

      if (nextDeptIds.length === 0) {
        Swal.close();
        return alertError("ไม่สามารถเอาออกได้ เพราะจะไม่เหลือแผนกเลย");
      }

      const res = await authFetch(`${API_CONFIG.BASE_URL}Users/update`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: u.id,
          roleId: u.roleId,
          primaryDepartmentId: u.primaryDepartmentId,
          departmentIds: nextDeptIds,
        }),
      } as any);

      if (!res.ok) {
        const data = await safeJson(res);
        Swal.close();
        return alertError(
          data?.error ||
            data?.message ||
            `${res.status} ${res.statusText}` ||
            "ทำรายการล้มเหลว",
        );
      }

      clearPermCacheForUser(u.id);

      const deptId = Number(selectedDeptId);
      const r1 = await revokeReadForDepartment({
        departmentId: deptId,
        userId: u.id,
        docsCache: docsCacheRef.current ?? [],
      });
      const r2 = await revokeFolderReadForDepartment({
        departmentId: deptId,
        userId: u.id,
        foldersCache: foldersCacheRef.current ?? [],
      });

      Swal.close();
      await reloadAll();

      await Swal.fire({
        ...swalBase,
        icon: r1.failed > 0 || r2.failed > 0 ? "warning" : "success",
        title:
          r1.failed > 0 || r2.failed > 0 ? "ทำรายการไม่ครบทั้งหมด" : "สำเร็จ",
        html: `
          <div style="text-align:left;line-height:1.6">
            <div><b>เอาออกจากแผนก:</b> สำเร็จ</div>
            <div style="margin-top:6px"><b>ลบสิทธิ์ไฟล์:</b> ${r1.success}/${r1.total}</div>
            <div><b>ลบสิทธิ์โฟลเดอร์:</b> ${r2.success}/${r2.total}</div>
            ${
              r1.failed || r2.failed
                ? `<div style="margin-top:6px;color:var(--idoc-dept-danger);font-size:12px">* บางรายการอาจลบสิทธิ์ไม่ครบ (ดู failed list ในระบบ/หรือ backend อาจตอบ 404)</div>`
                : ""
            }
          </div>
        `,
        confirmButtonText: "ปิด",
      });
    } catch (e: any) {
      console.error(e);
      Swal.close();
      alertError(e?.message ?? "ทำรายการล้มเหลว");
    }
  };

  /* =========================
     ✅ เพิ่มแผนกรอง (Secondary)
  ========================= */
  const addSecondaryDeptForSelected = async () => {
    if (!canManage) return;
    if (!selectedDeptId) return alertError("กรุณาเลือกแผนกก่อน");
    if (!secondaryDeptId)
      return alertError("กรุณาเลือกแผนกที่จะเพิ่มเป็นแผนกรอง");
    if (selectedUserIds.size === 0)
      return alertError("กรุณาติ๊กเลือกผู้ใช้ก่อน");

    const targetDeptId = Number(secondaryDeptId);
    const targetDeptName =
      deptNameById.get(targetDeptId) ?? `Dept#${targetDeptId}`;

    const ok = await alertConfirm(
      `ต้องการเพิ่มแผนกรอง "${targetDeptName}" ให้ผู้ใช้ที่เลือก ${selectedUserIds.size} คนใช่ไหม?\n(ระบบจะให้สิทธิ์ view ทุกไฟล์ + โฟลเดอร์ในแผนกนี้ด้วย)`,
    );
    if (!ok) return;

    let success = 0;
    let failed = 0;
    let skipped = 0;

    const failedList: { name: string; reason: string }[] = [];

    let permDocsTotal = 0;
    let permDocsOk = 0;
    let permFoldersTotal = 0;
    let permFoldersOk = 0;

    const permFailed: { name: string; reason: string }[] = [];

    try {
      alertLoading("กำลังเพิ่มแผนกรอง + ให้สิทธิ์ไฟล์/โฟลเดอร์ (view)...");

      if (!docsCacheRef.current)
        docsCacheRef.current = await fetchAllDocumentsLite();
      if (!foldersCacheRef.current)
        foldersCacheRef.current = await fetchAllFoldersLite();

      const docsCache = docsCacheRef.current ?? [];
      const foldersCache = foldersCacheRef.current ?? [];

      const userIds = Array.from(selectedUserIds);

      for (let i = 0; i < userIds.length; i++) {
        const userId = userIds[i];
        const u = users.find((x) => x.id === userId);

        if (Swal.isVisible()) {
          Swal.update({
            title: "กำลังทำรายการ...",
            html: `
            <div class="idoc-dept-swal-progress">
              รายการ: <b>${i + 1}</b> / <b>${userIds.length}</b>
            </div>
            <div class="idoc-dept-swal-sub">
              ผู้ใช้: <b>${escapeHtml(u?.email || u?.username || `User#${userId}`)}</b>
            </div>
          `,
          });
        }

        if (!u) {
          failed++;
          failedList.push({
            name: `User#${userId}`,
            reason: "ไม่พบข้อมูลผู้ใช้",
          });
          continue;
        }

        const currentDeptIds = Array.from(
          new Set<number>(
            [
              ...getUserDeptIds(userId),
              Number(u.primaryDepartmentId || 0),
            ].filter((x) => x > 0),
          ),
        );

        if (currentDeptIds.includes(targetDeptId)) {
          skipped++;
          continue;
        }

        const nextDeptIds = Array.from(
          new Set<number>([...currentDeptIds, targetDeptId]),
        );

        const res = await authFetch(`${API_CONFIG.BASE_URL}Users/update`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: userId,
            roleId: u.roleId,
            primaryDepartmentId: u.primaryDepartmentId,
            departmentIds: nextDeptIds,
          }),
        } as any);

        if (!res.ok) {
          const data = await safeJson(res);
          failed++;
          failedList.push({
            name: u.email || u.username || `User#${userId}`,
            reason:
              data?.error ||
              data?.message ||
              `${res.status} ${res.statusText}` ||
              "Users/update ล้มเหลว",
          });
          continue;
        }

        success++;

        clearPermCacheForUser(userId);

        try {
          const g1 = await grantDefaultReadForDepartment({
            departmentId: targetDeptId,
            userId,
            accessLevel: "view",
            docsCache,
          });
          permDocsTotal += g1.total;
          permDocsOk += g1.success;
          if (g1.failed > 0) {
            permFailed.push({
              name: u.email || u.username || `User#${userId}`,
              reason: `grant ไฟล์ไม่ครบ: ${g1.success}/${g1.total}`,
            });
          }
        } catch (e: any) {
          permFailed.push({
            name: u.email || u.username || `User#${userId}`,
            reason: e?.message ?? "grant ไฟล์ล้มเหลว",
          });
        }

        try {
          const g2 = await grantDefaultFolderReadForDepartment({
            departmentId: targetDeptId,
            userId,
            accessLevel: "view",
            foldersCache,
          });
          permFoldersTotal += g2.total;
          permFoldersOk += g2.success;
          if (g2.failed > 0) {
            permFailed.push({
              name: u.email || u.username || `User#${userId}`,
              reason: `grant โฟลเดอร์ไม่ครบ: ${g2.success}/${g2.total}`,
            });
          }
        } catch (e: any) {
          permFailed.push({
            name: u.email || u.username || `User#${userId}`,
            reason: e?.message ?? "grant โฟลเดอร์ล้มเหลว",
          });
        }
      }

      Swal.close();
      await reloadAll();

      setSelectedUserIds(new Set());
      setSecondaryDeptId(0);

      const html = `
      <div style="text-align:left;line-height:1.6">
        <div><b>เพิ่มแผนกรองสำเร็จ:</b> ${success} รายการ</div>
        <div><b>ข้าม (มีแผนกนี้อยู่แล้ว):</b> ${skipped} รายการ</div>
        <div><b>ล้มเหลว:</b> ${failed} รายการ</div>

        <div style="margin-top:6px"><b>สิทธิ์ไฟล์ (view):</b> สำเร็จ ${permDocsOk}/${permDocsTotal}</div>
        <div><b>สิทธิ์โฟลเดอร์ (view):</b> สำเร็จ ${permFoldersOk}/${permFoldersTotal}</div>
        <div><b>มีปัญหาสิทธิ์:</b> ${permFailed.length} รายการ</div>

        ${
          failedList.length
            ? `
            <div style="margin-top:10px;font-size:12px;opacity:.8">ตัวอย่างรายการที่ล้มเหลว:</div>
            <div style="margin-top:8px; max-height:160px; overflow:auto; border:1px solid var(--idoc-dept-border-soft); border-radius:14px; padding:10px;">
              ${failedList
                .slice(0, 8)
                .map(
                  (x) => `
                  <div style="padding:6px 0;border-bottom:1px dashed var(--idoc-dept-border-soft)">
                    <div style="font-weight:800">${escapeHtml(x.name)}</div>
                    <div style="color:var(--idoc-dept-danger);font-size:12px">${escapeHtml(x.reason)}</div>
                  </div>
                `,
                )
                .join("")}
            </div>
          `
            : ""
        }
      </div>
    `;

      await Swal.fire({
        ...swalBase,
        icon: failed > 0 || permFailed.length > 0 ? "warning" : "success",
        title:
          failed > 0 || permFailed.length > 0
            ? "ทำรายการไม่ครบทั้งหมด"
            : "ทำรายการสำเร็จ",
        html,
        confirmButtonText: "ปิด",
      });
    } catch (e: any) {
      console.error(e);
      Swal.close();
      alertError(e?.message ?? "ทำรายการล้มเหลว");
    }
  };

  /** ✅ บันทึกการย้ายแผนกหลัก + grant view ไฟล์+โฟลเดอร์ในแผนกใหม่ + revoke แผนกเดิม */
  const saveBulkChanges = async () => {
    if (!canManage) return;
    if (!selectedDeptId) return;

    const changedUsers = usersInSelectedDept.filter((u) => isUserChanged(u));

    const selectedSet = selectedUserIds;
    const targets =
      selectedSet.size > 0
        ? changedUsers.filter((u) => selectedSet.has(u.id))
        : changedUsers;

    if (targets.length === 0) {
      alertError("ยังไม่มีรายการที่เปลี่ยนแปลงให้บันทึก");
      return;
    }

    const ok = await alertConfirm(
      `ต้องการบันทึกการเปลี่ยนแปลง ${targets.length} รายการหรือไม่?\n(ระบบจะให้สิทธิ์ดูไฟล์/โฟลเดอร์ในแผนกใหม่อัตโนมัติ และลบสิทธิ์ของแผนกเดิมด้วย)`,
    );
    if (!ok) return;

    let success = 0;
    const failed: { userId: number; name: string; reason: string }[] = [];

    const permFailed: { userId: number; deptId: number; reason: string }[] = [];

    let grantDocsTotal = 0;
    let grantDocsOk = 0;
    let grantFoldersTotal = 0;
    let grantFoldersOk = 0;

    let revokeDocsTotal = 0;
    let revokeDocsOk = 0;
    let revokeFoldersTotal = 0;
    let revokeFoldersOk = 0;

    try {
      alertLoading("กำลังบันทึกแผนก + sync สิทธิ์ไฟล์/โฟลเดอร์...");

      if (!docsCacheRef.current)
        docsCacheRef.current = await fetchAllDocumentsLite();
      if (!foldersCacheRef.current)
        foldersCacheRef.current = await fetchAllFoldersLite();

      const docsCache = docsCacheRef.current ?? [];
      const foldersCache = foldersCacheRef.current ?? [];

      for (let i = 0; i < targets.length; i++) {
        const u = targets[i];

        const nextPrimaryDeptId = Number(getEffectiveDeptId(u) || 0);
        const oldPrimary = Number(u.primaryDepartmentId || 0);

        if (!nextPrimaryDeptId) {
          failed.push({
            userId: u.id,
            name: u.email || u.username || `User#${u.id}`,
            reason: "ไม่พบค่าแผนกใหม่",
          });
          continue;
        }

        if (Swal.isVisible()) {
          Swal.update({
            title: "กำลังบันทึก...",
            html: `
            <div class="idoc-dept-swal-progress">
              รายการ: <b>${i + 1}</b> / <b>${targets.length}</b>
            </div>
            <div class="idoc-dept-swal-sub">
              กำลังย้ายผู้ใช้: <b>${escapeHtml(u.email || u.username || `User#${u.id}`)}</b>
              → DeptId: <b>${nextPrimaryDeptId}</b>
            </div>
          `,
          });
        }

        const currentDeptIds = Array.from(
          new Set<number>(
            [
              ...getUserDeptIds(u.id),
              Number(u.primaryDepartmentId || 0),
            ].filter((x) => x > 0),
          ),
        );

        let nextDeptIds = currentDeptIds.filter((id) => id !== oldPrimary);
        nextDeptIds = Array.from(
          new Set<number>([...nextDeptIds, nextPrimaryDeptId]),
        );

        const res = await authFetch(`${API_CONFIG.BASE_URL}Users/update`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: u.id,
            roleId: u.roleId,
            primaryDepartmentId: nextPrimaryDeptId,
            departmentIds: nextDeptIds,
          }),
        } as any);

        if (!res.ok) {
          const data = await safeJson(res);
          failed.push({
            userId: u.id,
            name: u.email || u.username || `User#${u.id}`,
            reason:
              data?.error ||
              data?.message ||
              `${res.status} ${res.statusText}` ||
              "Users/update ล้มเหลว",
          });
          continue;
        }

        success++;

        clearPermCacheForUser(u.id);

        try {
          const g1 = await grantDefaultReadForDepartment({
            departmentId: nextPrimaryDeptId,
            userId: u.id,
            accessLevel: "view",
            docsCache,
          });
          grantDocsTotal += g1.total;
          grantDocsOk += g1.success;
          if (g1.failed > 0) {
            permFailed.push({
              userId: u.id,
              deptId: nextPrimaryDeptId,
              reason: `grant ไฟล์ไม่ครบ: ${g1.success}/${g1.total}`,
            });
          }
        } catch (e: any) {
          permFailed.push({
            userId: u.id,
            deptId: nextPrimaryDeptId,
            reason: e?.message ?? "grant ไฟล์ล้มเหลว",
          });
        }

        try {
          const g2 = await grantDefaultFolderReadForDepartment({
            departmentId: nextPrimaryDeptId,
            userId: u.id,
            accessLevel: "view",
            foldersCache,
          });
          grantFoldersTotal += g2.total;
          grantFoldersOk += g2.success;
          if (g2.failed > 0) {
            permFailed.push({
              userId: u.id,
              deptId: nextPrimaryDeptId,
              reason: `grant โฟลเดอร์ไม่ครบ: ${g2.success}/${g2.total}`,
            });
          }
        } catch (e: any) {
          permFailed.push({
            userId: u.id,
            deptId: nextPrimaryDeptId,
            reason: e?.message ?? "grant โฟลเดอร์ล้มเหลว",
          });
        }

        if (oldPrimary && oldPrimary !== nextPrimaryDeptId) {
          try {
            const r1 = await revokeReadForDepartment({
              departmentId: oldPrimary,
              userId: u.id,
              docsCache,
            });
            revokeDocsTotal += r1.total;
            revokeDocsOk += r1.success;
            if (r1.failed > 0) {
              permFailed.push({
                userId: u.id,
                deptId: oldPrimary,
                reason: `revoke ไฟล์มี error: ${r1.failed}`,
              });
            }
          } catch (e: any) {
            permFailed.push({
              userId: u.id,
              deptId: oldPrimary,
              reason: e?.message ?? "revoke ไฟล์ล้มเหลว",
            });
          }

          try {
            const r2 = await revokeFolderReadForDepartment({
              departmentId: oldPrimary,
              userId: u.id,
              foldersCache,
            });
            revokeFoldersTotal += r2.total;
            revokeFoldersOk += r2.success;
            if (r2.failed > 0) {
              permFailed.push({
                userId: u.id,
                deptId: oldPrimary,
                reason: `revoke โฟลเดอร์มี error: ${r2.failed}`,
              });
            }
          } catch (e: any) {
            permFailed.push({
              userId: u.id,
              deptId: oldPrimary,
              reason: e?.message ?? "revoke โฟลเดอร์ล้มเหลว",
            });
          }
        }
      }

      Swal.close();
      await reloadAll();

      setDraftByUserId({});
      setSelectedUserIds(new Set());
      setBulkDeptId(0);

      const html = `
      <div style="text-align:left;line-height:1.6">
        <div><b>อัปเดตแผนกสำเร็จ:</b> ${success} รายการ</div>
        <div><b>อัปเดตแผนกล้มเหลว:</b> ${failed.length} รายการ</div>

        <div style="margin-top:6px"><b>ให้สิทธิ์ไฟล์ (view):</b> ${grantDocsOk}/${grantDocsTotal}</div>
        <div><b>ให้สิทธิ์โฟลเดอร์ (view):</b> ${grantFoldersOk}/${grantFoldersTotal}</div>

        <div style="margin-top:6px"><b>ลบสิทธิ์ไฟล์ (แผนกเดิม):</b> ${revokeDocsOk}/${revokeDocsTotal}</div>
        <div><b>ลบสิทธิ์โฟลเดอร์ (แผนกเดิม):</b> ${revokeFoldersOk}/${revokeFoldersTotal}</div>

        <div style="margin-top:6px"><b>มีปัญหา permission:</b> ${permFailed.length} รายการ</div>

        ${
          failed.length
            ? `
            <div style="margin-top:10px;font-size:12px;opacity:.8">ตัวอย่างรายการอัปเดตแผนกที่ล้มเหลว:</div>
            <div style="margin-top:8px; max-height:160px; overflow:auto; border:1px solid var(--idoc-dept-border-soft); border-radius:14px; padding:10px;">
              ${failed
                .slice(0, 6)
                .map(
                  (x) => `
                <div style="padding:6px 0;border-bottom:1px dashed var(--idoc-dept-border-soft)">
                  <div style="font-weight:800">${escapeHtml(x.name)}</div>
                  <div style="color:var(--idoc-dept-danger);font-size:12px">${escapeHtml(x.reason)}</div>
                </div>
              `,
                )
                .join("")}
            </div>
          `
            : ""
        }
      </div>
    `;

      await Swal.fire({
        ...swalBase,
        icon:
          failed.length > 0 || permFailed.length > 0 ? "warning" : "success",
        title:
          failed.length > 0 || permFailed.length > 0
            ? "บันทึก/ให้สิทธิ์ไม่ครบทั้งหมด"
            : "บันทึกสำเร็จ",
        html,
        confirmButtonText: "ปิด",
      });
    } catch (err) {
      console.error(err);
      Swal.close();
      alertError("บันทึกล้มเหลว");
    }
  };

  /* =========================
     UI (Responsive: มือถือเป็น Card / Desktop เป็น Table)
  ========================= */
  return (
    <div className="idoc-dept-page relative min-h-screen w-full px-3 sm:px-8 py-5 sm:py-10 outline-none overflow-hidden print:bg-white print:p-0">
      {/* Background */}
      <div className="page-bg idoc-dept-bg fixed inset-0 -z-10 pointer-events-none">
        <div className="idoc-dept-bg__grad" />
        <div className="idoc-dept-bg__grid" />
        <div className="idoc-dept-bg__blob idoc-dept-bg__blob--a" />
        <div className="idoc-dept-bg__blob idoc-dept-bg__blob--b" />
        <div className="idoc-dept-bg__blob idoc-dept-bg__blob--c" />
        <div className="idoc-dept-bg__vignette" />
      </div>

      {/* Anim + Print helpers (page-local, no color hardcode) */}
      <style jsx global>{`
        @keyframes idocDeptWarpIn {
          0% {
            opacity: 0;
            transform: translateY(18px) scale(0.985);
            filter: blur(10px);
          }
          60% {
            opacity: 1;
            transform: translateY(-2px) scale(1.002);
            filter: blur(0px);
          }
          100% {
            opacity: 1;
            transform: translateY(0px) scale(1);
            filter: blur(0px);
          }
        }
        .idoc-dept-warp-in {
          animation: idocDeptWarpIn 720ms cubic-bezier(0.2, 0.9, 0.2, 1) both;
          animation-delay: var(--d, 0ms);
          will-change: transform, filter, opacity;
        }

        @media print {
          nav,
          button,
          .idoc-dept-bg {
            display: none !important;
          }
          .idoc-dept-warp-in {
            animation: none !important;
            filter: none !important;
            transform: none !important;
            opacity: 1 !important;
          }
          .main-card {
            border: none !important;
            box-shadow: none !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
          }
        }
      `}</style>

      <main className="relative z-10 mx-auto flex w-full max-w-[1700px] flex-col gap-6 sm:gap-10">
        <div
          className={[
            "main-card idoc-dept-shell w-full overflow-hidden rounded-[2rem] sm:rounded-[2.5rem]",
            "transition-all duration-300 transform-gpu",
            "idoc-dept-warp-in",
          ].join(" ")}
          style={delay(0)}
        >
          {/* HEADER */}
          <header
            className={[
              "idoc-dept-header px-4 sm:px-6 py-4 sm:py-6",
              "idoc-dept-warp-in",
            ].join(" ")}
            style={delay(80)}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 group">
                <div
                  className={[
                    "idoc-dept-header-icon",
                    "transition-transform duration-200 transform-gpu",
                    "group-hover:scale-[1.06]",
                  ].join(" ")}
                >
                  <span className="text-xl sm:text-2xl">🏢</span>
                </div>

                <div className="transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                  <h1 className="idoc-dept-h1">Departments</h1>
                  <p className="idoc-dept-sub">
                    จัดการแผนก + ผู้ใช้ในแผนก (Primary/Secondary)
                  </p>
                </div>
              </div>

              {me?.username ? (
                <div className="idoc-dept-sub">
                  ผู้ใช้: <b>{me.username}</b> | Role: <b>{me.roleName}</b>
                  {!canManage ? (
                    <span className="ml-2">(ดูได้อย่างเดียว)</span>
                  ) : null}
                </div>
              ) : null}
            </div>
          </header>

          {/* CONTENT */}
          <section className="idoc-dept-content p-4 sm:p-10 space-y-5 sm:space-y-6">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 sm:gap-6">
              {/* LEFT: Departments */}
              <section
                className={[
                  "idoc-dept-panel idoc-dept-panel--amber",
                  "idoc-dept-warp-in",
                ].join(" ")}
                style={delay(160)}
              >
                <div className="idoc-dept-panel-top">
                  <div className="flex flex-wrap gap-2 sm:gap-3 items-center">
                    <input
                      type="text"
                      placeholder="ค้นหาแผนก..."
                      value={searchDept}
                      onChange={(e) => setSearchDept(e.target.value)}
                      className="idoc-dept-input flex-1 min-w-[180px]"
                    />

                    {canManage ? (
                      <button
                        onClick={openAddDeptForm}
                        className="idoc-dept-btn idoc-dept-btn--primary"
                      >
                        + เพิ่มแผนก
                      </button>
                    ) : null}
                  </div>
                </div>

                {/* MOBILE: cards */}
                <div className="md:hidden p-2 space-y-2">
                  {filteredDepts.map((d) => {
                    const cnt = deptCountMap.get(d.departmentId) ?? 0;
                    const isActive = d.departmentId === selectedDeptId;
                    return (
                      <div
                        key={d.departmentId}
                        className={[
                          "idoc-dept-card",
                          isActive ? "idoc-dept-card--active" : "",
                        ].join(" ")}
                      >
                        <div className="p-3 flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => enterDeptManage(d.departmentId)}
                            className="text-left flex-1 active:scale-[0.99]"
                          >
                            <DepartmentBadge deptName={d.departmentName} />
                            <div className="mt-2 idoc-dept-muted flex items-center gap-2">
                              <span className="idoc-dept-count">{cnt}</span>
                              คน
                            </div>
                          </button>

                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => enterDeptManage(d.departmentId)}
                              className="idoc-dept-btn idoc-dept-btn--ghost"
                            >
                              จัดการ
                            </button>
                            {canManage ? (
                              <ActionMenu
                                onEdit={() => openEditDeptForm(d)}
                                onDelete={() => deleteDepartment(d)}
                              />
                            ) : null}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* DESKTOP: table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="idoc-dept-table w-full text-sm">
                    <thead>
                      <tr>
                        <th className="p-3 text-left">ชื่อแผนก</th>
                        <th className="p-3 text-left">จำนวนผู้ใช้</th>
                        <th className="p-3 text-right">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDepts.map((d) => {
                        const cnt = deptCountMap.get(d.departmentId) ?? 0;
                        const isActive = d.departmentId === selectedDeptId;
                        return (
                          <tr
                            key={d.departmentId}
                            className={[
                              "idoc-dept-row",
                              isActive ? "idoc-dept-row--active" : "",
                            ].join(" ")}
                          >
                            <td className="p-3">
                              <button
                                type="button"
                                onClick={() => enterDeptManage(d.departmentId)}
                                className="text-left group transition-transform active:scale-95"
                                title="คลิกเพื่อดูผู้ใช้ในแผนกนี้"
                              >
                                <DepartmentBadge deptName={d.departmentName} />
                              </button>
                            </td>
                            <td className="p-3">
                              <div className="flex items-center gap-2">
                                <span className="idoc-dept-count">{cnt}</span>
                                <span className="idoc-dept-muted">คน</span>
                              </div>
                            </td>
                            <td className="p-3 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  onClick={() =>
                                    enterDeptManage(d.departmentId)
                                  }
                                  className="idoc-dept-btn idoc-dept-btn--ghost"
                                >
                                  จัดการผู้ใช้
                                </button>
                                {canManage ? (
                                  <ActionMenu
                                    onEdit={() => openEditDeptForm(d)}
                                    onDelete={() => deleteDepartment(d)}
                                  />
                                ) : (
                                  <span className="idoc-dept-muted">-</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* RIGHT: Users in dept */}
              <section
                className={[
                  "idoc-dept-panel idoc-dept-panel--violet",
                  "idoc-dept-warp-in",
                ].join(" ")}
                style={delay(240)}
              >
                <div className="idoc-dept-panel-top space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="idoc-dept-title">
                      ผู้ใช้ในแผนก:{" "}
                      <span className="ml-2">
                        {selectedDept ? selectedDept.departmentName : "-"}
                      </span>
                    </div>
                    <div className="ml-auto idoc-dept-hint">
                      ติ๊กเลือก → ย้ายแผนกหลัก / เพิ่มแผนกรอง → บันทึก
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 items-stretch sm:items-center">
                    <input
                      value={searchUser}
                      onChange={(e) => setSearchUser(e.target.value)}
                      placeholder="ค้นหาผู้ใช้ในแผนกนี้..."
                      className="idoc-dept-input flex-1"
                      disabled={!selectedDeptId}
                    />
                    <button
                      onClick={toggleSelectAll}
                      className="idoc-dept-btn idoc-dept-btn--ghost"
                      disabled={!selectedDeptId || usersInSelectedDept.length === 0}
                      title="ติ๊กเลือกทั้งหมด/ยกเลิกทั้งหมด"
                    >
                      เลือกทั้งหมด
                    </button>
                  </div>

                  {/* แถวเพิ่มแผนกรอง */}
                  {canManage ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 items-stretch sm:items-center">
                      <select
                        className="idoc-dept-select"
                        value={secondaryDeptId ? String(secondaryDeptId) : ""}
                        onChange={(e) =>
                          setSecondaryDeptId(Number(e.target.value || 0))
                        }
                        disabled={!selectedDeptId}
                      >
                        <option value="">เพิ่มแผนกรองไปแผนก...</option>
                        {departments
                          .filter((d) => d.departmentId !== selectedDeptId)
                          .map((d) => (
                            <option
                              key={d.departmentId}
                              value={String(d.departmentId)}
                            >
                              {d.departmentName}
                            </option>
                          ))}
                      </select>

                      <button
                        onClick={addSecondaryDeptForSelected}
                        className="idoc-dept-btn idoc-dept-btn--secondary"
                        disabled={
                          !selectedDeptId ||
                          selectedUserIds.size === 0 ||
                          !secondaryDeptId
                        }
                      >
                        เพิ่มแผนกรอง ({selectedUserIds.size})
                      </button>

                      <div className="idoc-dept-hint">
                        * ห้ามซ้ำทั้งหลัก/รอง + ให้สิทธิ์ view
                      </div>
                    </div>
                  ) : null}

                  {/* Bulk ย้ายแผนกหลัก */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 items-stretch sm:items-center">
                    <select
                      className="idoc-dept-select"
                      value={bulkDeptId ? String(bulkDeptId) : ""}
                      onChange={(e) => setBulkDeptId(Number(e.target.value || 0))}
                      disabled={!selectedDeptId || !canManage}
                    >
                      <option value="">ย้ายไปแผนกใหม่ (แผนกหลัก)</option>
                      {departments.map((d) => (
                        <option key={d.departmentId} value={String(d.departmentId)}>
                          {d.departmentName}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={applyBulkToSelected}
                      className="idoc-dept-btn idoc-dept-btn--primary"
                      disabled={
                        !selectedDeptId || !canManage || selectedUserIds.size === 0
                      }
                    >
                      ใช้กับผู้ที่เลือก ({selectedUserIds.size})
                    </button>

                    <button
                      onClick={saveBulkChanges}
                      className="idoc-dept-btn idoc-dept-btn--ghost"
                      disabled={!selectedDeptId || !canManage || changedCount === 0}
                    >
                      บันทึก ({changedCount})
                    </button>
                  </div>
                </div>

                {/* MOBILE: cards */}
                <div className="md:hidden p-2 space-y-2">
                  {!selectedDeptId ? (
                    <div className="p-5 text-center idoc-dept-muted">
                      เลือกแผนกทางซ้ายเพื่อแสดงรายชื่อผู้ใช้
                    </div>
                  ) : isLoading ? (
                    <div className="p-5 text-center idoc-dept-muted">
                      กำลังโหลดข้อมูล...
                    </div>
                  ) : usersInSelectedDept.length === 0 ? (
                    <div className="p-5 text-center idoc-dept-muted">
                      ไม่พบผู้ใช้ในแผนกนี้
                    </div>
                  ) : (
                    usersInSelectedDept.map((u) => {
                      const checked = selectedUserIds.has(u.id);
                      const changed = isUserChanged(u);
                      const effDeptId = getEffectiveDeptId(u);

                      return (
                        <div key={u.id} className="idoc-dept-usercard">
                          <div className="flex items-start gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelectOne(u.id)}
                              className="mt-1 w-4 h-4 idoc-dept-check"
                              disabled={!canManage}
                            />

                            <div className="min-w-0 flex-1">
                              <div className="font-extrabold idoc-dept-text truncate text-[13px]">
                                {u.email || u.username || `User#${u.id}`}
                              </div>
                              <div className="text-[11px] idoc-dept-muted mt-0.5">
                                {u.username ? `@${u.username}` : "-"} •{" "}
                                {u.firstName} {u.lastName}
                              </div>

                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <span
                                  className={[
                                    "idoc-dept-pill",
                                    u.isPrimaryInThisDept
                                      ? "idoc-dept-pill--primary"
                                      : "idoc-dept-pill--secondary",
                                  ].join(" ")}
                                >
                                  {u.isPrimaryInThisDept ? "Primary" : "Secondary"}
                                </span>

                                {changed ? (
                                  <span className="idoc-dept-pill idoc-dept-pill--changed">
                                    มีการแก้ไข
                                  </span>
                                ) : (
                                  <span className="idoc-dept-pill idoc-dept-pill--normal">
                                    ปกติ
                                  </span>
                                )}

                                {!u.isPrimaryInThisDept ? (
                                  <button
                                    type="button"
                                    onClick={() => removeUserFromSelectedDept(u)}
                                    className="idoc-dept-btn idoc-dept-btn--ghost"
                                    disabled={!canManage}
                                  >
                                    เอาออก
                                  </button>
                                ) : null}

                                {changed ? (
                                  <button
                                    type="button"
                                    onClick={() => clearUserDraft(u.id)}
                                    className="idoc-dept-btn idoc-dept-btn--ghost"
                                    disabled={!canManage}
                                  >
                                    รีเซ็ต
                                  </button>
                                ) : null}
                              </div>

                              <div className="mt-3">
                                <div className="text-xs idoc-dept-muted mb-1">
                                  แผนกใหม่ (แผนกหลัก)
                                </div>
                                <select
                                  className="idoc-dept-select w-full"
                                  value={effDeptId ? String(effDeptId) : ""}
                                  onChange={(e) =>
                                    setUserDraft(u.id, {
                                      primaryDepartmentId: Number(
                                        e.target.value || 0,
                                      ),
                                    })
                                  }
                                  disabled={!canManage || !selectedDeptId}
                                >
                                  <option value="">— เลือกแผนก —</option>
                                  {departments.map((d) => (
                                    <option
                                      key={d.departmentId}
                                      value={String(d.departmentId)}
                                    >
                                      {d.departmentName}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* DESKTOP: table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="idoc-dept-table min-w-[860px] w-full text-sm">
                    <thead>
                      <tr>
                        <th className="p-3 text-left w-[56px]">เลือก</th>
                        <th className="p-3 text-left">Email</th>
                        <th className="p-3 text-left">Username</th>
                        <th className="p-3 text-left">ชื่อ – นามสกุล</th>
                        <th className="p-3 text-left">แผนกใหม่ (แผนกหลัก)</th>
                        <th className="p-3 text-right">สถานะ</th>
                      </tr>
                    </thead>

                    <tbody>
                      {!selectedDeptId && (
                        <tr>
                          <td colSpan={6} className="p-6 text-center idoc-dept-muted">
                            เลือกแผนกทางซ้ายเพื่อแสดงรายชื่อผู้ใช้
                          </td>
                        </tr>
                      )}

                      {selectedDeptId && isLoading && (
                        <tr>
                          <td colSpan={6} className="p-6 text-center idoc-dept-muted">
                            กำลังโหลดข้อมูล...
                          </td>
                        </tr>
                      )}

                      {selectedDeptId && !isLoading && usersInSelectedDept.length === 0 && (
                        <tr>
                          <td colSpan={6} className="p-6 text-center idoc-dept-muted">
                            ไม่พบผู้ใช้ในแผนกนี้
                          </td>
                        </tr>
                      )}

                      {selectedDeptId &&
                        !isLoading &&
                        usersInSelectedDept.map((u) => {
                          const checked = selectedUserIds.has(u.id);
                          const changed = isUserChanged(u);
                          const effDeptId = getEffectiveDeptId(u);

                          return (
                            <tr key={u.id} className="idoc-dept-row">
                              <td className="p-3">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleSelectOne(u.id)}
                                  className="w-4 h-4 idoc-dept-check"
                                  disabled={!canManage}
                                />
                              </td>

                              <td className="p-3">{u.email || "-"}</td>
                              <td className="p-3">{u.username || "-"}</td>
                              <td className="p-3">
                                {u.firstName} {u.lastName}
                              </td>

                              <td className="p-3">
                                <select
                                  className="idoc-dept-select"
                                  value={effDeptId ? String(effDeptId) : ""}
                                  onChange={(e) =>
                                    setUserDraft(u.id, {
                                      primaryDepartmentId: Number(
                                        e.target.value || 0,
                                      ),
                                    })
                                  }
                                  disabled={!canManage || !selectedDeptId}
                                >
                                  <option value="">— เลือกแผนก —</option>
                                  {departments.map((d) => (
                                    <option
                                      key={d.departmentId}
                                      value={String(d.departmentId)}
                                    >
                                      {d.departmentName}
                                    </option>
                                  ))}
                                </select>
                              </td>

                              <td className="p-3 text-right">
                                <div className="inline-flex flex-col items-end gap-2">
                                  <span
                                    className={[
                                      "idoc-dept-pill",
                                      u.isPrimaryInThisDept
                                        ? "idoc-dept-pill--primary"
                                        : "idoc-dept-pill--secondary",
                                    ].join(" ")}
                                  >
                                    {u.isPrimaryInThisDept ? "Primary" : "Secondary"}
                                  </span>

                                  {!u.isPrimaryInThisDept ? (
                                    <button
                                      type="button"
                                      onClick={() => removeUserFromSelectedDept(u)}
                                      className="idoc-dept-btn idoc-dept-btn--ghost"
                                      disabled={!canManage}
                                    >
                                      เอาออกจากแผนกนี้
                                    </button>
                                  ) : null}

                                  {changed ? (
                                    <div className="inline-flex items-center gap-2">
                                      <span className="idoc-dept-pill idoc-dept-pill--changed">
                                        มีการแก้ไข
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => clearUserDraft(u.id)}
                                        className="idoc-dept-btn idoc-dept-btn--ghost"
                                        disabled={!canManage}
                                      >
                                        รีเซ็ต
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="idoc-dept-pill idoc-dept-pill--normal">
                                      ปกติ
                                    </span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>

                {selectedDeptId ? (
                  <div className="p-4 text-xs idoc-dept-muted">
                    แผนกปัจจุบันที่เลือก:{" "}
                    <b>{selectedDept?.departmentName ?? "-"}</b>
                  </div>
                ) : null}
              </section>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
