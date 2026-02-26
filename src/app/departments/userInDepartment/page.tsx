"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import ActionMenu from "@/app/components/documents/ActionMenu";
import { authFetch } from "@/lib/authFetch";
import { API_CONFIG } from "@/api_config";
import { DepartmentBadge } from "../../components/department/DepartmentBadge";
import { RoleBadge } from "../../components/role/RoleBadge";
import { Users as UsersIcon, RefreshCw } from "lucide-react";

/* ============================================================
   SweetAlert2: customClass (theme via globals.css variables)
============================================================ */
const DU_SWAL = {
  popup: "idoc-du-swal-popup",
  title: "idoc-du-swal-title",
  htmlContainer: "idoc-du-swal-html",
  actions: "idoc-du-swal-actions",
  confirmButton: "idoc-du-swal-confirm",
  cancelButton: "idoc-du-swal-cancel",
  input: "idoc-du-swal-input",
  validationMessage: "idoc-du-swal-validation",
} as const;

/* ============================================================
   Safe JSON (ใช้ตอน error เท่านั้น)
============================================================ */
async function safeJson(res: Response) {
  const text = await res.text().catch(() => "");
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/* ============================================================
   Helpers
============================================================ */
function pickString(v: any, fallback = "") {
  const s = String(v ?? "").trim();
  return s ? s : fallback;
}

function pickNumber(v: any, fallback = 0) {
  const n = Number(v);
  return !isNaN(n) ? n : fallback;
}

function escapeHtml(s: string) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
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
function getBaseUrl(): string {
  const cfg = API_CONFIG as any;
  return String(cfg.BASE_URL ?? cfg.Base_URL ?? cfg.API_URL ?? "");
}
function api(path: string) {
  return joinUrl(getBaseUrl(), path);
}

function uniqNums(xs: number[]) {
  const s = new Set<number>();
  xs.forEach((x) => {
    const n = Number(x);
    if (n) s.add(n);
  });
  return Array.from(s);
}
function diff(a: number[], b: number[]) {
  const bs = new Set(b);
  return a.filter((x) => !bs.has(x));
}
function intersect(a: number[], b: number[]) {
  const bs = new Set(b);
  return a.filter((x) => bs.has(x));
}

// ✅ normalize email
const normalizeEmail = (email: string) => String(email ?? "").trim().toLowerCase();

function extractApiError(data: any) {
  if (!data) return "";
  if (typeof data === "string") return data;

  // ASP.NET validation shape: { title, status, errors: { Field: ["msg"] } }
  if (data?.errors && typeof data.errors === "object") {
    const parts: string[] = [];
    for (const [k, v] of Object.entries<any>(data.errors)) {
      if (Array.isArray(v)) parts.push(`${k}: ${v.join(", ")}`);
      else parts.push(`${k}: ${String(v)}`);
    }
    return parts.join(" | ");
  }

  return String(data?.error || data?.message || data?.title || "");
}

/* ===========================================
   Password generator (สุ่มตอนสร้างผู้ใช้)
============================================ */
function generatePassword(length = 12) {
  const chars =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*";
  const arr = new Uint32Array(length);

  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < length; i++) arr[i] = Math.floor(Math.random() * 1e9);
  }

  let out = "";
  for (let i = 0; i < length; i++) out += chars[arr[i] % chars.length];
  return out;
}

const isTempUsername = (u: string) => String(u || "").startsWith("temp_");
const displayUsername = (u: string) => {
  const s = pickString(u, "");
  if (!s) return "-";
  if (isTempUsername(s)) return "-";
  return s;
};

/* ============================================================
   AccessLevel options (สำหรับ mapping แผนก)
   ✅ ใช้ view / edit / share ให้ตรงตาราง permission
============================================================ */
const ACCESS_LEVELS = [
  { value: 1, label: "view - ดูอย่างเดียว" },
  { value: 2, label: "edit - แก้ไข/อัปโหลด" },
  { value: 3, label: "share - อนุมัติ/จัดการ" },
] as const;

function clampAccessLevel(v: any) {
  const n = Number(v);
  if (n === 1 || n === 2 || n === 3) return n;
  return 1;
}

function accessText(level: number) {
  const lv = clampAccessLevel(level);
  if (lv === 2) return { short: "Edit", th: "แก้ไข" };
  if (lv === 3) return { short: "Share", th: "จัดการ" };
  return { short: "View", th: "ดู" };
}

/** ✅ map AccessLevel (1/2/3) -> permission string ที่ backend ใช้ */
function permKeyFromLevel(level: number) {
  const lv = clampAccessLevel(level);
  if (lv === 2) return "edit";
  if (lv === 3) return "share";
  return "view";
}

/* ============================================================
   Types
============================================================ */
type Me = {
  userId: number;
  username: string;
  roleName: string;
  primaryDepartmentId: number;
  departmentName?: string | null;
};

type Department = {
  departmentId: number;
  departmentName: string;
};

type Role = {
  roleId: number;
  roleName: string;
};

type UserDeptRow = {
  userId: number;
  departmentId: number;
  isPrimary?: boolean;
  accessLevel?: number;
};

type UserRow = {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  email: string;

  roleId: number;
  role: string;

  primaryDepartmentId: number;
  primaryDepartmentName: string;

  departments: {
    id: number;
    name: string;
    isPrimary?: boolean;
    accessLevel?: number;
  }[];
};

/* ============================================================
   ✅ Permissions lite models
============================================================ */
type ApiDocumentLite = { documentId: number; departmentId: number };
type ApiFolderLite = { folderId: number; departmentId: number };

async function fetchAllDocumentsLite(): Promise<ApiDocumentLite[]> {
  const cfg = API_CONFIG as any;
  const docBase = String(cfg.Document_API_URL ?? cfg.DOCUMENT_API_URL ?? "");

  const urls = [
    api("Documents"),
    api("documents"),
    docBase ? trimSlash(docBase) : "",
    docBase ? joinUrl(docBase, "Documents") : "",
    docBase ? joinUrl(docBase, "documents") : "",
  ].filter(Boolean);

  for (const url of urls) {
    try {
      const res = await authFetch(url);
      if (!res.ok) continue;
      const raw = await res.json().catch(() => null);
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
        }))
        .filter((d) => d.documentId > 0 && d.departmentId > 0);
    } catch {
      // ignore
    }
  }
  return [];
}

async function fetchAllFoldersLite(): Promise<ApiFolderLite[]> {
  const cfg = API_CONFIG as any;
  const folderBase = String(cfg.Folder_API_URL ?? cfg.FOLDER_API_URL ?? "");

  const urls = [
    folderBase ? `${trimSlash(folderBase)}?format=flat` : "",
    folderBase ? `${trimSlash(folderBase)}?tree=false` : "",
    api("DocumentFolders?format=flat"),
    api("DocumentFolders?tree=false"),
    api("DocumentFolders"),
  ].filter(Boolean);

  for (const url of urls) {
    try {
      const res = await authFetch(url);
      if (!res.ok) continue;
      const raw = await res.json().catch(() => null);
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
        }))
        .filter((f) => f.folderId > 0 && f.departmentId > 0);
    } catch {
      // ignore
    }
  }
  return [];
}

/* ============================================================
   ✅ Fetch permissions by user (ใช้ตอน revoke ให้ตรงจริง)
============================================================ */
async function fetchUserDocumentPermissionsByUser(userId: number) {
  const id = Number(userId || 0);
  if (!id) return null as number[] | null;

  const urls = [
    api(`documentpermissions/user/${id}`),
    api(`documentpermissions/by-user/${id}`),
    api(`DocumentPermissions/user/${id}`),
    api(`DocumentPermissions/by-user/${id}`),
  ];

  for (const url of urls) {
    try {
      const res = await authFetch(url);
      if (!res.ok) continue;

      const json: any = await res.json().catch(() => null);
      const arr: any[] = Array.isArray(json)
        ? json
        : Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.items)
        ? json.items
        : [];

      const docIds = arr
        .map((x: any) =>
          typeof x === "number"
            ? x
            : pickNumber(x.documentId ?? x.DocumentId ?? x.id ?? x.Id, 0)
        )
        .filter((n: number) => n > 0);

      return uniqNums(docIds);
    } catch {
      // ignore
    }
  }

  return null;
}

async function fetchUserFolderPermissionsByUser(userId: number) {
  const id = Number(userId || 0);
  if (!id) return null as number[] | null;

  const urls = [
    api(`FolderPermissions/user/${id}`),
    api(`FolderPermissions/by-user/${id}`),
    api(`folderpermissions/user/${id}`),
    api(`folderpermissions/by-user/${id}`),
  ];

  for (const url of urls) {
    try {
      const res = await authFetch(url);
      if (!res.ok) continue;

      const json: any = await res.json().catch(() => null);
      const arr: any[] = Array.isArray(json)
        ? json
        : Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.items)
        ? json.items
        : [];

      const folderIds = arr
        .map((x: any) =>
          typeof x === "number"
            ? x
            : pickNumber(x.folderId ?? x.FolderId ?? x.id ?? x.Id, 0)
        )
        .filter((n: number) => n > 0);

      return uniqNums(folderIds);
    } catch {
      // ignore
    }
  }

  return null;
}

/* ============================================================
   Component
============================================================ */
export default function DepartmentUsersPage() {
  const [me, setMe] = useState<Me | null>(null);

  const [users, setUsers] = useState<UserRow[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);

  const [search, setSearch] = useState("");
  const [filterDept, setFilterDept] = useState<string>("ทั้งหมด");
  const [filterRole, setFilterRole] = useState("ทั้งหมด");

  const [isLoading, setIsLoading] = useState(false);

  // ✅ scroll to top
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // กัน Swal เด้งซ้ำ
  const warnedRef = useRef(false);

  // ✅ กัน users stale ตอนอยู่ใน Swal
  const usersRef = useRef<UserRow[]>([]);
  useEffect(() => {
    usersRef.current = users;
  }, [users]);

  // ✅ เช็คอีเมลซ้ำ (case-insensitive)
  const isDuplicateEmail = (email: string) => {
    const key = normalizeEmail(email);
    if (!key) return false;
    return usersRef.current.some((u) => normalizeEmail(u.email) === key);
  };

  /* ==============================
      SWEET ALERT HELPERS
  =================================*/
  const alertSuccess = (msg: string) =>
    Swal.fire({
      icon: "success",
      title: "สำเร็จ",
      text: msg,
      timer: 1600,
      showConfirmButton: false,
      customClass: DU_SWAL,
    });

  const alertError = (msg: string) =>
    Swal.fire({
      icon: "error",
      title: "เกิดข้อผิดพลาด!",
      text: msg,
      confirmButtonText: "ตกลง",
      customClass: DU_SWAL,
    });

  const alertConfirm = async (msg: string) => {
    const res = await Swal.fire({
      title: "ยืนยัน?",
      text: msg,
      icon: "warning",
      showCancelButton: true,
      cancelButtonText: "ยกเลิก",
      confirmButtonText: "ตกลง",
      customClass: {
        ...DU_SWAL,
        confirmButton: `${DU_SWAL.confirmButton} idoc-du-swal-confirm--danger`,
      },
    });
    return res.isConfirmed;
  };

  const alertLoading = (title = "กำลังบันทึก...") =>
    Swal.fire({
      title,
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading(),
      showConfirmButton: false,
      customClass: DU_SWAL,
    });

  /* ============================================================
      Role flags
  ============================================================ */
  const roleLower = (me?.roleName ?? "").toLowerCase();
  const isAdmin = roleLower.includes("admin");
  const isManager = roleLower.includes("manager");
  const isUserRole = !isAdmin && !isManager;

  // ✅ ให้ “แก้/เพิ่ม/ลบผู้ใช้” เฉพาะ Admin ก่อน
  const canManageUsers = isAdmin;

  /* ============================================================
      Request helper (POST/DELETE)
  ============================================================ */
  const requestTry = async (
    url: string,
    method: "POST" | "DELETE",
    body?: any
  ) => {
    const init: RequestInit = {
      method,
      headers: { "Content-Type": "application/json" },
    };
    if (body !== undefined) (init as any).body = JSON.stringify(body ?? {});
    return authFetch(url, init as any);
  };

  const postTry = async (url: string, body: any) => requestTry(url, "POST", body);

  /* ============================================================
      Cache: docs/folders
  ============================================================ */
  const docsCacheRef = useRef<ApiDocumentLite[] | null>(null);
  const foldersCacheRef = useRef<ApiFolderLite[] | null>(null);

  const ensureDocsCache = async () => {
    if (docsCacheRef.current) return docsCacheRef.current;
    const list = await fetchAllDocumentsLite();
    docsCacheRef.current = list;
    return list;
  };

  const ensureFoldersCache = async () => {
    if (foldersCacheRef.current) return foldersCacheRef.current;
    const list = await fetchAllFoldersLite();
    foldersCacheRef.current = list;
    return list;
  };

  /* ============================================================
      ✅ DocumentPermissions / FolderPermissions
  ============================================================ */
  const DOC_GRANT_URL = api("documentpermissions/grant");
  const DOC_REVOKE_URL = api("documentpermissions/revoke");

  const FOLDER_GRANT_URL = api("FolderPermissions/grant");
  const FOLDER_REVOKE_URL = api("FolderPermissions/revoke");

  const isDuplicateResponse = (res: Response, data: any) => {
    if (res.status === 409) return true;
    const msg = String(extractApiError(data) || "").toLowerCase();
    return (
      msg.includes("duplicate") ||
      msg.includes("already") ||
      msg.includes("exists")
    );
  };

  const grantOneDoc = async (
    documentId: number,
    userId: number,
    deptLevel: number,
    opts?: { ensureUpdate?: boolean }
  ) => {
    const body = {
      documentId,
      userId,
      accessLevel: permKeyFromLevel(deptLevel),
    };

    const res = await postTry(DOC_GRANT_URL, body);
    const data = await safeJson(res);

    if (res.ok) return { ok: true, reason: "" };

    // ถ้าเป็น duplicate และต้องบังคับอัปเดต → revoke แล้ว grant ใหม่
    if (opts?.ensureUpdate && isDuplicateResponse(res, data)) {
      await revokeOneDoc(documentId, userId).catch(() => null);
      const res2 = await postTry(DOC_GRANT_URL, body);
      const data2 = await safeJson(res2);
      if (res2.ok) return { ok: true, reason: "" };
      return {
        ok: false,
        reason: extractApiError(data2) || `${res2.status} ${res2.statusText}`,
      };
    }

    return {
      ok: false,
      reason: extractApiError(data) || `${res.status} ${res.statusText}`,
    };
  };

  const revokeOneDoc = async (documentId: number, userId: number) => {
    const body = { documentId, userId };
    const res = await postTry(DOC_REVOKE_URL, body);
    const data = await safeJson(res);

    if (res.ok) return { ok: true, reason: "" };

    const msg = String(extractApiError(data) || "").toLowerCase();
    if (res.status === 404 || msg.includes("not found") || msg.includes("no permission")) {
      return { ok: true, reason: "notfound" };
    }

    return {
      ok: false,
      reason: extractApiError(data) || `${res.status} ${res.statusText}`,
    };
  };

  const grantOneFolder = async (
    folderId: number,
    userId: number,
    deptLevel: number,
    opts?: { ensureUpdate?: boolean }
  ) => {
    const body = {
      folderId,
      userId,
      accessLevel: permKeyFromLevel(deptLevel),
    };

    const res = await postTry(FOLDER_GRANT_URL, body);
    const data = await safeJson(res);

    if (res.ok) return { ok: true, reason: "" };

    if (opts?.ensureUpdate && isDuplicateResponse(res, data)) {
      await revokeOneFolder(folderId, userId).catch(() => null);
      const res2 = await postTry(FOLDER_GRANT_URL, body);
      const data2 = await safeJson(res2);
      if (res2.ok) return { ok: true, reason: "" };
      return {
        ok: false,
        reason: extractApiError(data2) || `${res2.status} ${res2.statusText}`,
      };
    }

    return {
      ok: false,
      reason: extractApiError(data) || `${res.status} ${res.statusText}`,
    };
  };

  const revokeOneFolder = async (folderId: number, userId: number) => {
    const body = { folderId, userId };
    const res = await postTry(FOLDER_REVOKE_URL, body);
    const data = await safeJson(res);

    if (res.ok) return { ok: true, reason: "" };

    const msg = String(extractApiError(data) || "").toLowerCase();
    if (res.status === 404 || msg.includes("not found") || msg.includes("no permission")) {
      return { ok: true, reason: "notfound" };
    }

    return {
      ok: false,
      reason: extractApiError(data) || `${res.status} ${res.statusText}`,
    };
  };

  /* ============================================================
      Grant/Revoke/Update by Department (ไฟล์+โฟลเดอร์)
  ============================================================ */
  const setDocsForDepartment = async (params: {
    userId: number;
    departmentId: number;
    deptAccessLevel: number; // 1/2/3
    titlePrefix?: string;
    ensureUpdate?: boolean;
  }) => {
    const { userId, departmentId, deptAccessLevel } = params;
    const titlePrefix = params.titlePrefix ?? "กำลังให้สิทธิ์ไฟล์...";
    const ensureUpdate = !!params.ensureUpdate;

    const docs = await ensureDocsCache();
    const docIds = docs
      .filter((d) => Number(d.departmentId) === Number(departmentId))
      .map((d) => d.documentId);

    if (docIds.length === 0) return { total: 0, success: 0, failed: 0 };

    let okCount = 0;
    for (let i = 0; i < docIds.length; i++) {
      if (
        Swal.isVisible() &&
        (i === 0 || (i + 1) % 12 === 0 || i === docIds.length - 1)
      ) {
        const pct = Math.round(((i + 1) / docIds.length) * 100);
        const at = accessText(deptAccessLevel);
        Swal.update({
          title: titlePrefix,
          html: `
            <div class="idoc-du-swal-progress">
              <div>DeptId: <b>${departmentId}</b> • UserId: <b>${userId}</b></div>
              <div>ไฟล์: <b>${i + 1}</b> / <b>${docIds.length}</b> (${pct}%)</div>
              <div class="muted">AccessLevel: <b>${escapeHtml(`${at.short} (${at.th})`)}</b></div>
            </div>
          `,
        });
      }

      const r = await grantOneDoc(docIds[i], userId, deptAccessLevel, {
        ensureUpdate,
      });

      if (r.ok) okCount++;
      else {
        console.warn("DOC_GRANT_FAIL", {
          documentId: docIds[i],
          userId,
          departmentId,
          accessLevel: permKeyFromLevel(deptAccessLevel),
          reason: r.reason,
        });
      }
    }

    return {
      total: docIds.length,
      success: okCount,
      failed: docIds.length - okCount,
    };
  };

  const revokeDocsForDepartment = async (
    userId: number,
    departmentId: number,
    titlePrefix = "กำลังลบสิทธิ์ไฟล์..."
  ) => {
    const docs = await ensureDocsCache();

    // ✅ พยายามดึง docIds ที่ user มี permission จริง
    const userDocIds = await fetchUserDocumentPermissionsByUser(userId).catch(
      () => null
    );

    const docIdsAllDept = docs
      .filter((d) => Number(d.departmentId) === Number(departmentId))
      .map((d) => d.documentId);

    const targetDocIds = Array.isArray(userDocIds)
      ? docIdsAllDept.filter((id) => userDocIds.includes(id))
      : docIdsAllDept;

    if (targetDocIds.length === 0) return { total: 0, success: 0, failed: 0 };

    let okCount = 0;
    for (let i = 0; i < targetDocIds.length; i++) {
      if (
        Swal.isVisible() &&
        (i === 0 || (i + 1) % 12 === 0 || i === targetDocIds.length - 1)
      ) {
        const pct = Math.round(((i + 1) / targetDocIds.length) * 100);
        Swal.update({
          title: titlePrefix,
          html: `
            <div class="idoc-du-swal-progress">
              <div>DeptId: <b>${departmentId}</b> • UserId: <b>${userId}</b></div>
              <div>ไฟล์: <b>${i + 1}</b> / <b>${targetDocIds.length}</b> (${pct}%)</div>
            </div>
          `,
        });
      }

      const r = await revokeOneDoc(targetDocIds[i], userId);
      if (r.ok) okCount++;
      else {
        console.warn("DOC_REVOKE_FAIL", {
          documentId: targetDocIds[i],
          userId,
          departmentId,
          reason: r.reason,
        });
      }
    }

    return {
      total: targetDocIds.length,
      success: okCount,
      failed: targetDocIds.length - okCount,
    };
  };

  const setFoldersForDepartment = async (params: {
    userId: number;
    departmentId: number;
    deptAccessLevel: number;
    titlePrefix?: string;
    ensureUpdate?: boolean;
  }) => {
    const { userId, departmentId, deptAccessLevel } = params;
    const titlePrefix = params.titlePrefix ?? "กำลังให้สิทธิ์โฟลเดอร์...";
    const ensureUpdate = !!params.ensureUpdate;

    const folders = await ensureFoldersCache();
    const folderIds = folders
      .filter((f) => Number(f.departmentId) === Number(departmentId))
      .map((f) => f.folderId);

    if (folderIds.length === 0) return { total: 0, success: 0, failed: 0 };

    let okCount = 0;
    for (let i = 0; i < folderIds.length; i++) {
      if (
        Swal.isVisible() &&
        (i === 0 || (i + 1) % 20 === 0 || i === folderIds.length - 1)
      ) {
        const pct = Math.round(((i + 1) / folderIds.length) * 100);
        const at = accessText(deptAccessLevel);
        Swal.update({
          title: titlePrefix,
          html: `
            <div class="idoc-du-swal-progress">
              <div>DeptId: <b>${departmentId}</b> • UserId: <b>${userId}</b></div>
              <div>โฟลเดอร์: <b>${i + 1}</b> / <b>${folderIds.length}</b> (${pct}%)</div>
              <div class="muted">AccessLevel: <b>${escapeHtml(`${at.short} (${at.th})`)}</b></div>
            </div>
          `,
        });
      }

      const r = await grantOneFolder(folderIds[i], userId, deptAccessLevel, {
        ensureUpdate,
      });

      if (r.ok) okCount++;
      else {
        console.warn("FOLDER_GRANT_FAIL", {
          folderId: folderIds[i],
          userId,
          departmentId,
          accessLevel: permKeyFromLevel(deptAccessLevel),
          reason: r.reason,
        });
      }
    }

    return {
      total: folderIds.length,
      success: okCount,
      failed: folderIds.length - okCount,
    };
  };

  const revokeFoldersForDepartment = async (
    userId: number,
    departmentId: number,
    titlePrefix = "กำลังลบสิทธิ์โฟลเดอร์..."
  ) => {
    const folders = await ensureFoldersCache();

    // ✅ พยายามดึง folderIds ที่ user มี permission จริง
    const userFolderIds = await fetchUserFolderPermissionsByUser(userId).catch(
      () => null
    );

    const folderIdsAllDept = folders
      .filter((f) => Number(f.departmentId) === Number(departmentId))
      .map((f) => f.folderId);

    const targetFolderIds = Array.isArray(userFolderIds)
      ? folderIdsAllDept.filter((id) => userFolderIds.includes(id))
      : folderIdsAllDept;

    if (targetFolderIds.length === 0) return { total: 0, success: 0, failed: 0 };

    let okCount = 0;
    for (let i = 0; i < targetFolderIds.length; i++) {
      if (
        Swal.isVisible() &&
        (i === 0 || (i + 1) % 20 === 0 || i === targetFolderIds.length - 1)
      ) {
        const pct = Math.round(((i + 1) / targetFolderIds.length) * 100);
        Swal.update({
          title: titlePrefix,
          html: `
            <div class="idoc-du-swal-progress">
              <div>DeptId: <b>${departmentId}</b> • UserId: <b>${userId}</b></div>
              <div>โฟลเดอร์: <b>${i + 1}</b> / <b>${targetFolderIds.length}</b> (${pct}%)</div>
            </div>
          `,
        });
      }

      const r = await revokeOneFolder(targetFolderIds[i], userId);
      if (r.ok) okCount++;
      else {
        console.warn("FOLDER_REVOKE_FAIL", {
          folderId: targetFolderIds[i],
          userId,
          departmentId,
          reason: r.reason,
        });
      }
    }

    return {
      total: targetFolderIds.length,
      success: okCount,
      failed: targetFolderIds.length - okCount,
    };
  };

  const syncPermissionsForUserByDeptDiff = async (params: {
    userId: number;
    oldDeptIds: number[];
    newDeptIds: number[];
    oldAccessMap?: Map<number, number>;
    newAccessMap?: Map<number, number>;
  }) => {
    const userId = Number(params.userId);
    const oldDeptIds = uniqNums(params.oldDeptIds);
    const newDeptIds = uniqNums(params.newDeptIds);

    const oldAccessMap = params.oldAccessMap ?? new Map<number, number>();
    const newAccessMap = params.newAccessMap ?? new Map<number, number>();

    const added = diff(newDeptIds, oldDeptIds);
    const removed = diff(oldDeptIds, newDeptIds);

    const common = intersect(oldDeptIds, newDeptIds);
    const changed = common.filter((deptId) => {
      const oldLv = clampAccessLevel(oldAccessMap.get(deptId) ?? 1);
      const newLv = clampAccessLevel(newAccessMap.get(deptId) ?? 1);
      return oldLv !== newLv;
    });

    let docGrantTotal = 0,
      docGrantOk = 0,
      docRevokeTotal = 0,
      docRevokeOk = 0;

    let folderGrantTotal = 0,
      folderGrantOk = 0,
      folderRevokeTotal = 0,
      folderRevokeOk = 0;

    // revoke ก่อน (removed)
    for (const deptId of removed) {
      const r1 = await revokeDocsForDepartment(
        userId,
        deptId,
        "กำลังลบสิทธิ์ไฟล์ของแผนกที่เอาออก..."
      );
      docRevokeTotal += r1.total;
      docRevokeOk += r1.success;

      const r2 = await revokeFoldersForDepartment(
        userId,
        deptId,
        "กำลังลบสิทธิ์โฟลเดอร์ของแผนกที่เอาออก..."
      );
      folderRevokeTotal += r2.total;
      folderRevokeOk += r2.success;
    }

    // update access level (changed)
    for (const deptId of changed) {
      const newLv = clampAccessLevel(newAccessMap.get(deptId) ?? 1);

      const u1 = await setDocsForDepartment({
        userId,
        departmentId: deptId,
        deptAccessLevel: newLv,
        titlePrefix: "กำลังอัปเดตสิทธิ์ไฟล์ตาม AccessLevel ที่เปลี่ยน...",
        ensureUpdate: true,
      });
      docGrantTotal += u1.total;
      docGrantOk += u1.success;

      const u2 = await setFoldersForDepartment({
        userId,
        departmentId: deptId,
        deptAccessLevel: newLv,
        titlePrefix: "กำลังอัปเดตสิทธิ์โฟลเดอร์ตาม AccessLevel ที่เปลี่ยน...",
        ensureUpdate: true,
      });
      folderGrantTotal += u2.total;
      folderGrantOk += u2.success;
    }

    // grant ทีหลัง (added)
    for (const deptId of added) {
      const newLv = clampAccessLevel(newAccessMap.get(deptId) ?? 1);

      const g1 = await setDocsForDepartment({
        userId,
        departmentId: deptId,
        deptAccessLevel: newLv,
        titlePrefix: "กำลังให้สิทธิ์ไฟล์ของแผนกที่เพิ่ม...",
        ensureUpdate: false,
      });
      docGrantTotal += g1.total;
      docGrantOk += g1.success;

      const g2 = await setFoldersForDepartment({
        userId,
        departmentId: deptId,
        deptAccessLevel: newLv,
        titlePrefix: "กำลังให้สิทธิ์โฟลเดอร์ของแผนกที่เพิ่ม...",
        ensureUpdate: false,
      });
      folderGrantTotal += g2.total;
      folderGrantOk += g2.success;
    }

    return {
      addedDeptIds: added,
      removedDeptIds: removed,
      changedDeptIds: changed,
      docGrantTotal,
      docGrantOk,
      docRevokeTotal,
      docRevokeOk,
      folderGrantTotal,
      folderGrantOk,
      folderRevokeTotal,
      folderRevokeOk,
    };
  };

  /* ============================================================
      VIEW: Modal แสดงแผนกทั้งหมดของ User
  ============================================================ */
  const openUserDepartments = async (u: UserRow) => {
    const depts = (u.departments ?? []).slice().sort((a, b) => {
      const ap = a.isPrimary ? 1 : 0;
      const bp = b.isPrimary ? 1 : 0;
      return bp - ap;
    });

    const chipsHtml =
      depts.length === 0
        ? `<div class="idoc-du-muted">ยังไม่มีข้อมูลแผนก</div>`
        : depts
            .map((d) => {
              const lv = clampAccessLevel(d.accessLevel ?? 1);
              const at = accessText(lv);

              const isPrimary = !!d.isPrimary;
              const name = escapeHtml(d.name);

              return `
                <div class="idoc-du-deptchip ${isPrimary ? "is-primary" : ""}">
                  <div class="idoc-du-deptchip__left">
                    <div class="idoc-du-deptchip__name">
                      ${name}
                      ${
                        isPrimary
                          ? `<span class="idoc-du-pill idoc-du-pill--primary">Primary</span>`
                          : ""
                      }
                    </div>
                  </div>
                  <div class="idoc-du-deptchip__right">
                    <span class="idoc-du-pill idoc-du-pill--level">
                      ${escapeHtml(at.short)} · ${escapeHtml(at.th)}
                    </span>
                  </div>
                </div>
              `;
            })
            .join("");

    const titleName = u.username || u.email || `User#${u.id}`;

    await Swal.fire({
      title: `แผนกของ ${escapeHtml(titleName)}`,
      width: 720,
      customClass: DU_SWAL,
      html: `
        <div class="idoc-du-swal-box">
          <div class="idoc-du-swal-meta">
            ชื่อ: <b>${escapeHtml(`${u.firstName} ${u.lastName}`.trim())}</b>
            <span class="sep">|</span>
            Role: <b>${escapeHtml(u.role)}</b>
          </div>

          <div class="idoc-du-swal-subtitle">รายการแผนก (Primary จะขึ้นก่อน)</div>

          <div class="idoc-du-swal-list">
            ${chipsHtml}
          </div>

          <div class="idoc-du-swal-note">
            * ถ้าเห็นแค่ 1 แผนก แปลว่าฝั่ง Backend ยังไม่ได้ส่ง mapping UserDepartments จริง
          </div>
        </div>
      `,
      confirmButtonText: "ปิด",
    });
  };

  /* ============================================================
      LOAD ALL (me + users + dept + roles + user-dept mapping)
  ============================================================ */
  const loadAll = async () => {
    try {
      setIsLoading(true);

      // 1) Load me
      let meMapped: Me | null = null;
      try {
        const meRes = await authFetch(api("Users/me"));
        if (meRes.ok) {
          const meJson: any = await meRes.json().catch(() => null);
          meMapped = {
            userId: pickNumber(meJson?.userId ?? meJson?.UserId ?? meJson?.id),
            username: pickString(meJson?.username ?? meJson?.Username),
            roleName: pickString(meJson?.roleName ?? meJson?.RoleName ?? meJson?.role),
            primaryDepartmentId: pickNumber(
              meJson?.primaryDepartmentId ??
                meJson?.PrimaryDepartmentId ??
                meJson?.departmentId ??
                meJson?.DepartmentId ??
                meJson?.primaryDepartment?.departmentId ??
                meJson?.PrimaryDepartment?.DepartmentId
            ),
            departmentName:
              pickString(
                meJson?.departmentName ??
                  meJson?.DepartmentName ??
                  meJson?.primaryDepartment?.departmentName ??
                  meJson?.PrimaryDepartment?.DepartmentName
              ) || null,
          };
          setMe(meMapped);
        }
      } catch {
        // ignore
      }

      // ✅ ถ้า me ไม่มา: เพื่อความปลอดภัย ไม่โชว์ข้อมูล
      if (!meMapped?.userId) {
        if (!warnedRef.current) {
          warnedRef.current = true;
          await Swal.fire({
            title: "แจ้งเตือน",
            text: "โหลดข้อมูลผู้ใช้จาก /Users/me ไม่ได้ — ไม่แสดงข้อมูลผู้ใช้เพื่อความปลอดภัย",
            icon: "warning",
            customClass: DU_SWAL,
          });
        }
        setUsers([]);
        return;
      }

      const roleLowerLocal = (meMapped.roleName ?? "").toLowerCase();
      const meIsAdmin = roleLowerLocal.includes("admin");
      const meIsManager = roleLowerLocal.includes("manager");
      const meIsUser = !meIsAdmin && !meIsManager;

      // 2) Load Departments + Roles + Users
      const [deptRes, roleRes, userRes] = await Promise.all([
        authFetch(api("Departments")),
        authFetch(api("Roles")),
        authFetch(api("Users")),
      ]);

      const deptJson = deptRes.ok ? await deptRes.json().catch(() => null) : null;
      const roleJson = roleRes.ok ? await roleRes.json().catch(() => null) : null;
      const userJson = userRes.ok ? await userRes.json().catch(() => null) : null;

      const deptList: Department[] = Array.isArray(deptJson)
        ? deptJson.map((d: any) => ({
            departmentId: pickNumber(d.departmentId ?? d.DepartmentId ?? d.id),
            departmentName: pickString(d.departmentName ?? d.DepartmentName ?? d.name),
          }))
        : [];

      const roleList: Role[] = Array.isArray(roleJson)
        ? roleJson.map((r: any) => ({
            roleId: pickNumber(r.roleId ?? r.RoleId ?? r.id),
            roleName: pickString(r.roleName ?? r.RoleName ?? r.name),
          }))
        : [];

      const rawUsers: any[] = Array.isArray(userJson) ? userJson : [];

      setDepartments(deptList);
      setRoles(roleList);

      const deptNameById = new Map<number, string>();
      deptList.forEach((d) => {
        if (d.departmentId)
          deptNameById.set(
            d.departmentId,
            d.departmentName || `Dept#${d.departmentId}`
          );
      });

      // 3) Load UserDepartments mapping (ถ้ามี)
      let userDeptRows: UserDeptRow[] = [];
      try {
        const userDeptsRes = await authFetch(api("UserDepartments"));
        if (userDeptsRes.ok) {
          const userDeptsJson = await userDeptsRes.json().catch(() => null);
          userDeptRows = Array.isArray(userDeptsJson)
            ? userDeptsJson.map((x: any) => ({
                userId: pickNumber(x.userId ?? x.UserId ?? x.id),
                departmentId: pickNumber(
                  x.departmentId ?? x.DepartmentId ?? x.deptId ?? x.DeptId
                ),
                isPrimary: Boolean(x.isPrimary ?? x.IsPrimary),
                accessLevel: clampAccessLevel(x.accessLevel ?? x.AccessLevel),
              }))
            : [];
        }
      } catch {
        // ignore
      }

      // userId -> { deptMap(deptId->accessLevel), primaryDeptId }
      const deptMapByUser = new Map<
        number,
        { deptMap: Map<number, number>; primary: number }
      >();
      if (userDeptRows.length) {
        for (const r of userDeptRows) {
          if (!r.userId || !r.departmentId) continue;
          if (!deptMapByUser.has(r.userId)) {
            deptMapByUser.set(r.userId, { deptMap: new Map(), primary: 0 });
          }
          const obj = deptMapByUser.get(r.userId)!;
          obj.deptMap.set(r.departmentId, clampAccessLevel(r.accessLevel));
          if (r.isPrimary) obj.primary = r.departmentId;
        }
      }

      // 4) Map Users -> UserRow
      let mappedUsers: UserRow[] = rawUsers.map((u: any) => {
        const id = pickNumber(u.userId ?? u.UserId ?? u.id);
        const username = pickString(u.username ?? u.Username, "");
        const firstName = pickString(u.firstName ?? u.FirstName);
        const lastName = pickString(u.lastName ?? u.LastName);
        const email = pickString(u.email ?? u.Email);

        const roleId = pickNumber(u.roleId ?? u.RoleId);
        const roleName = pickString(u.roleName ?? u.RoleName ?? u.role);

        const primaryDepartmentIdFromUser = pickNumber(
          u.primaryDepartmentId ?? u.PrimaryDepartmentId
        );
        const primaryDepartmentNameFallback =
          pickString(u.departmentName ?? u.DepartmentName) ||
          (primaryDepartmentIdFromUser
            ? deptNameById.get(primaryDepartmentIdFromUser)
            : "") ||
          "-";

        const mapEntry = deptMapByUser.get(id);

        let deptIds: number[] = [];
        let primaryFromMap = 0;
        const accessByDept = new Map<number, number>();

        if (mapEntry) {
          deptIds = Array.from(mapEntry.deptMap.keys());
          primaryFromMap = mapEntry.primary || 0;
          mapEntry.deptMap.forEach((lv, deptId) =>
            accessByDept.set(deptId, clampAccessLevel(lv))
          );
        } else {
          // fallback: ถ้ายังไม่มีตารางกลาง ให้ใช้ primary อย่างเดียว
          if (primaryDepartmentIdFromUser) {
            deptIds = [primaryDepartmentIdFromUser];
            accessByDept.set(primaryDepartmentIdFromUser, 1);
          }
        }

        const finalPrimary =
          primaryFromMap ||
          primaryDepartmentIdFromUser ||
          (deptIds[0] ?? 0);

        if (finalPrimary && !deptIds.includes(finalPrimary)) {
          deptIds = [finalPrimary, ...deptIds];
          if (!accessByDept.has(finalPrimary)) accessByDept.set(finalPrimary, 1);
        }

        const departmentsForUser = deptIds
          .filter((x) => !!x)
          .map((deptId) => ({
            id: deptId,
            name: deptNameById.get(deptId) || `Dept#${deptId}`,
            isPrimary: deptId === finalPrimary,
            accessLevel: clampAccessLevel(accessByDept.get(deptId) ?? 1),
          }));

        return {
          id,
          username,
          firstName,
          lastName,
          email,

          roleId,
          role: roleName || "-",

          primaryDepartmentId: finalPrimary,
          primaryDepartmentName: finalPrimary
            ? deptNameById.get(finalPrimary) || primaryDepartmentNameFallback
            : primaryDepartmentNameFallback,

          departments: departmentsForUser,
        };
      });

      /* =========================================================
         ✅ Scope ตาม Role (ปลอดภัยสุด)
      ========================================================= */
      const myUserId = meMapped.userId;
      const myDeptId = pickNumber(meMapped.primaryDepartmentId, 0);
      const myDeptName = pickString(meMapped.departmentName, "");

      if (meIsAdmin) {
        setFilterDept("ทั้งหมด");
      } else if (meIsManager) {
        if (myDeptId) {
          mappedUsers = mappedUsers.filter((x) =>
            x.departments.some((d) => d.id === myDeptId)
          );
          setFilterDept(String(myDeptId));
        } else if (myDeptName) {
          mappedUsers = mappedUsers.filter((x) =>
            x.departments.some((d) => d.name === myDeptName)
          );
        } else {
          mappedUsers = mappedUsers.filter((x) => x.id === myUserId);
          if (!warnedRef.current) {
            warnedRef.current = true;
            await Swal.fire({
              title: "แจ้งเตือน",
              text: "Role=Manager แต่ /Users/me ยังไม่มี primaryDepartmentId/departmentName — แสดงเฉพาะบัญชีตัวเองชั่วคราว",
              icon: "warning",
              customClass: DU_SWAL,
            });
          }
        }
      } else if (meIsUser) {
        mappedUsers = mappedUsers.filter((x) => x.id === myUserId);
      }

      setUsers(mappedUsers);
    } catch (err) {
      console.error(err);
      await alertError("โหลดข้อมูลล้มเหลว");
      setUsers([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reloadUsers = async () => {
    await loadAll();
  };

  /* ============================================================
      SweetAlert: Departments (checkbox) + AccessLevel(select) + Primary(select)
  ============================================================ */
  const buildDepartmentsPickerHtml = (
    checkedIds: number[],
    defaultPrimaryId?: number,
    accessMap?: Map<number, number>
  ) => {
    const checkedSet = new Set<number>(checkedIds.filter(Boolean));
    const primaryId = Number(defaultPrimaryId ?? 0);

    const listHtml =
      departments.length === 0
        ? `<div class="idoc-du-muted">ยังไม่มีรายการแผนก</div>`
        : departments
            .map((d) => {
              const id = pickNumber(d.departmentId);
              const name = escapeHtml(pickString(d.departmentName, `Dept#${id}`));

              const isPrimary = primaryId && id === primaryId;
              const isChecked = isPrimary ? true : checkedSet.has(id);
              const lv = clampAccessLevel(accessMap?.get(id) ?? 1);

              return `
                <div class="idoc-du-deptrow ${isPrimary ? "is-primary" : ""}">
                  <label class="idoc-du-deptrow__label">
                    <input
                      type="checkbox"
                      name="deptIds"
                      class="dept-check idoc-du-checkbox"
                      value="${id}"
                      data-deptid="${id}"
                      ${isChecked ? "checked" : ""}
                      ${isPrimary ? "disabled" : ""}
                    />
                    <span class="idoc-du-deptrow__name">
                      ${name}
                      ${
                        isPrimary
                          ? `<span class="idoc-du-pill idoc-du-pill--primary">Primary</span>`
                          : ""
                      }
                    </span>
                  </label>

                  <select
                    class="dept-level idoc-du-select"
                    data-deptid="${id}"
                    ${isChecked ? "" : "disabled"}
                  >
                    ${ACCESS_LEVELS.map((opt) => {
                      const sel = opt.value === lv ? "selected" : "";
                      return `<option value="${opt.value}" ${sel}>${escapeHtml(
                        opt.label
                      )}</option>`;
                    }).join("")}
                  </select>
                </div>
              `;
            })
            .join("");

    return `
      <div class="idoc-du-deptpicker">
        <div class="idoc-du-deptpicker__title">เลือกแผนก</div>

        <div class="idoc-du-deptpicker__list">
          ${listHtml}
        </div>

        <div class="idoc-du-deptpicker__title2">แผนกหลัก (Primary)</div>
        <select id="u-primary-dept" class="swal2-input idoc-du-select idoc-du-primary-select"></select>

        <div class="idoc-du-deptpicker__hint">
          * เพิ่มแผนก: ระบบจะให้สิทธิ์ <b>ไฟล์ + โฟลเดอร์</b> ตาม <b>AccessLevel</b> ของแผนกอัตโนมัติ<br/>
          * เอาแผนกออก: ระบบจะลบสิทธิ์ <b>ไฟล์ + โฟลเดอร์</b> อัตโนมัติ (ใช้ revoke)
        </div>
      </div>
    `;
  };

  const wireDeptPicker = (defaultPrimaryId?: number) => {
    let currentPrimary = Number(defaultPrimaryId ?? 0);

    const getCheckedIds = () =>
      Array.from(
        document.querySelectorAll<HTMLInputElement>(
          'input[name="deptIds"]:checked'
        )
      )
        .map((x) => Number(x.value))
        .filter(Boolean);

    const primarySelect = document.getElementById(
      "u-primary-dept"
    ) as HTMLSelectElement | null;

    const getCheck = (deptId: number) =>
      document.querySelector<HTMLInputElement>(
        `.dept-check[data-deptid="${deptId}"]`
      );
    const getLevel = (deptId: number) =>
      document.querySelector<HTMLSelectElement>(
        `.dept-level[data-deptid="${deptId}"]`
      );

    const syncLevelEnabled = (deptId: number) => {
      const chk = getCheck(deptId);
      const sel = getLevel(deptId);
      if (!chk || !sel) return;
      sel.disabled = !chk.checked;
      if (chk.checked && !sel.value) sel.value = "1";
    };

    const setPrimary = (newPrimaryId: number) => {
      const id = Number(newPrimaryId ?? 0);
      if (!id) return;

      if (currentPrimary && currentPrimary !== id) {
        const oldCb = getCheck(currentPrimary);
        if (oldCb) oldCb.disabled = false;
      }

      const newCb = getCheck(id);
      if (newCb) {
        newCb.checked = true;
        newCb.disabled = true;
      }

      const newSel = getLevel(id);
      if (newSel) newSel.disabled = false;

      currentPrimary = id;
    };

    const refreshPrimaryOptions = () => {
      if (!primarySelect) return;

      const checked = getCheckedIds();
      if (checked.length === 0) {
        primarySelect.innerHTML = `<option value="">— กรุณาติ๊กเลือกแผนกก่อน —</option>`;
        primarySelect.value = "";
        return;
      }

      primarySelect.innerHTML = checked
        .map((id) => {
          const name =
            departments.find((d) => Number(d.departmentId) === id)
              ?.departmentName ?? `Dept#${id}`;
          return `<option value="${id}">${escapeHtml(name)}</option>`;
        })
        .join("");

      const nextPrimary = checked.includes(currentPrimary)
        ? currentPrimary
        : checked[0];
      primarySelect.value = String(nextPrimary);

      setPrimary(nextPrimary);

      checked.forEach((id) => syncLevelEnabled(id));
      departments.forEach((d) => {
        const id = Number(d.departmentId);
        if (!checked.includes(id)) syncLevelEnabled(id);
      });
    };

    document
      .querySelectorAll<HTMLInputElement>(".dept-check")
      .forEach((cb) => {
        const deptId = Number(cb.getAttribute("data-deptid"));
        cb.addEventListener("change", () => {
          syncLevelEnabled(deptId);
          refreshPrimaryOptions();
        });
      });

    primarySelect?.addEventListener("change", () => {
      const id = Number(primarySelect.value ?? 0);
      if (!id) return;
      setPrimary(id);
      refreshPrimaryOptions();
    });

    refreshPrimaryOptions();
  };

  /* ============================================================
      ADD USER FORM
  ============================================================ */
  const openAddUser = async () => {
    if (!canManageUsers) return;

    const roleOptionHtml = roles
      .map((r) => `<option value="${r.roleId}">${escapeHtml(r.roleName)}</option>`)
      .join("");

    const { value, isConfirmed } = await Swal.fire({
      title: `
        <div class="idoc-du-swal-head">
          <div class="idoc-du-swal-head__title">✨ เพิ่มสมาชิกใหม่</div>
          <div class="idoc-du-swal-head__subtitle">กรอกข้อมูลให้ครบเพื่อสร้างบัญชีผู้ใช้งาน</div>
        </div>
      `,
      width: 850,
      showCancelButton: true,
      confirmButtonText: "บันทึกข้อมูล",
      cancelButtonText: "ยกเลิก",
      customClass: {
        ...DU_SWAL,
        popup: `${DU_SWAL.popup} idoc-du-swal-popup--wide`,
      },
      html: `
        <div class="idoc-du-form">
          <div class="idoc-du-form-grid">
            <div class="span-2">
              <label class="idoc-du-label">อีเมลผู้ใช้งาน (Email) *</label>
              <input id="u-email" type="email" class="idoc-du-input" placeholder="example@mail.com">
            </div>

            <div>
              <label class="idoc-du-label">ชื่อจริง *</label>
              <input id="u-first" class="idoc-du-input" placeholder="ชื่อ">
            </div>
            <div>
              <label class="idoc-du-label">นามสกุล *</label>
              <input id="u-last" class="idoc-du-input" placeholder="นามสกุล">
            </div>

            <div class="span-2">
              <label class="idoc-du-label">เลือกระดับสิทธิ์ (Role) *</label>
              <select id="u-role" class="idoc-du-select">
                <option value="">-- เลือกสิทธิ์การใช้งาน --</option>
                ${roleOptionHtml}
              </select>
            </div>

            <div class="span-2 idoc-du-deptcard">
              <div class="idoc-du-deptcard__title">📍 จัดการแผนกที่ดูแล</div>
              ${buildDepartmentsPickerHtml([], undefined, new Map())}
            </div>
          </div>

          <div class="idoc-du-form-hint">
            รหัสผ่านจะถูกสุ่มสร้างและ Username จะถูกสร้างชั่วคราวให้โดยอัตโนมัติ
          </div>
        </div>
      `,
      didOpen: () => {
        wireDeptPicker(undefined);
      },
      preConfirm: () => {
        const email = (document.getElementById("u-email") as HTMLInputElement)?.value?.trim();
        const firstName = (document.getElementById("u-first") as HTMLInputElement)?.value?.trim();
        const lastName = (document.getElementById("u-last") as HTMLInputElement)?.value?.trim();
        const roleId = Number((document.getElementById("u-role") as HTMLSelectElement)?.value ?? 0);
        const password = generatePassword(12);

        const deptIds = Array.from(document.querySelectorAll<HTMLInputElement>('input[name="deptIds"]:checked'))
          .map((x) => Number(x.value)).filter(Boolean);

        const primaryDepartmentId = Number((document.getElementById("u-primary-dept") as HTMLSelectElement)?.value ?? 0);
        const departmentAccesses = deptIds.map((deptId) => {
          const sel = document.querySelector<HTMLSelectElement>(`.dept-level[data-deptid="${deptId}"]`);
          return { departmentId: deptId, accessLevel: clampAccessLevel(sel?.value ?? 1) };
        });

        if (!email || !firstName || !lastName) return Swal.showValidationMessage("กรุณากรอกข้อมูลส่วนตัวให้ครบถ้วน");
        if (!email.includes("@")) return Swal.showValidationMessage("รูปแบบอีเมลไม่ถูกต้อง");
        if (isDuplicateEmail(email)) return Swal.showValidationMessage("อีเมลนี้ถูกใช้งานไปแล้ว");
        if (!roleId) return Swal.showValidationMessage("กรุณาเลือกสิทธิ์การใช้งาน");
        if (!deptIds.length) return Swal.showValidationMessage("เลือกแผนกอย่างน้อย 1 แผนก");
        if (!primaryDepartmentId || !deptIds.includes(primaryDepartmentId)) return Swal.showValidationMessage("เลือกแผนกหลักให้ถูกต้อง");

        return {
          username: "temp_" + Date.now().toString(36),
          password, email, firstName, lastName, roleId, primaryDepartmentId,
          departmentIds: deptIds, departmentAccesses,
        };
      },
    });

    if (!isConfirmed) return;
    await addUser(value);
  };

  /* ============================================================
      ADD USER (logic เดิม)
  ============================================================ */
  const addUser = async (v: any) => {
    try {
      if (isDuplicateEmail(v?.email)) {
        return alertError("อีเมลนี้ถูกใช้งานแล้ว กรุณาใช้อีเมลอื่น");
      }

      alertLoading("กำลังเพิ่มผู้ใช้...");

      const url = api("Users");
      const payload = {
        username: v?.username,
        password: v?.password,
        email: v?.email,
        firstName: v?.firstName,
        lastName: v?.lastName,
        roleId: Number(v?.roleId ?? 0),
        primaryDepartmentId: Number(v?.primaryDepartmentId ?? 0),
        departmentIds: Array.isArray(v?.departmentIds) ? v.departmentIds : [],
        departmentAccesses: Array.isArray(v?.departmentAccesses)
          ? v.departmentAccesses
          : [],
      };

      const res = await postTry(url, payload);
      const data = await safeJson(res);

      if (!res.ok) {
        Swal.close();
        const msg =
          extractApiError(data) || `${res.status} ${res.statusText}` || "เพิ่มผู้ใช้ล้มเหลว";
        return alertError(msg);
      }

      const newUserId = pickNumber(
        data?.userId ?? data?.UserId ?? data?.id ?? data?.Id,
        0
      );

      // ✅ auto grant หลังสร้าง user
      try {
        const deptAccesses: Array<{ departmentId: number; accessLevel: number }> =
          Array.isArray(payload.departmentAccesses) ? payload.departmentAccesses : [];

        const map = new Map<number, number>();
        deptAccesses.forEach((x) => {
          const did = Number(x?.departmentId || 0);
          if (!did) return;
          map.set(did, clampAccessLevel(x?.accessLevel ?? 1));
        });

        const deptIds = uniqNums(payload.departmentIds ?? []);
        if (newUserId && deptIds.length) {
          await ensureDocsCache().catch(() => null);
          await ensureFoldersCache().catch(() => null);

          alertLoading("กำลังให้สิทธิ์ไฟล์ + โฟลเดอร์ (ตาม AccessLevel) ของผู้ใช้ใหม่...");

          for (const deptId of deptIds) {
            const lv = clampAccessLevel(map.get(deptId) ?? 1);

            await setDocsForDepartment({
              userId: newUserId,
              departmentId: deptId,
              deptAccessLevel: lv,
              titlePrefix: "กำลังให้สิทธิ์ไฟล์ของผู้ใช้ใหม่...",
              ensureUpdate: false,
            });

            await setFoldersForDepartment({
              userId: newUserId,
              departmentId: deptId,
              deptAccessLevel: lv,
              titlePrefix: "กำลังให้สิทธิ์โฟลเดอร์ของผู้ใช้ใหม่...",
              ensureUpdate: false,
            });
          }
        }
      } catch {
        // ไม่ทำให้ add user fail
      }

      Swal.close();
      await reloadUsers();
      alertSuccess("เพิ่มผู้ใช้งานสำเร็จ!");
    } catch (e) {
      console.error(e);
      Swal.close();
      alertError("เพิ่มผู้ใช้ล้มเหลว");
    }
  };

  /* ============================================================
      EDIT USER FORM
  ============================================================ */
  const openEditUser = async (u: UserRow) => {
    if (!canManageUsers) return;

    const roleOptionHtml = roles
      .map(
        (r) =>
          `<option value="${r.roleId}" ${r.roleId === u.roleId ? "selected" : ""}>${escapeHtml(
            r.roleName
          )}</option>`
      )
      .join("");

    const checkedDeptIds =
      u.departments?.map((d) => d.id) || (u.primaryDepartmentId ? [u.primaryDepartmentId] : []);
    const accessMap = new Map<number, number>();
    u.departments?.forEach((d) => accessMap.set(d.id, clampAccessLevel(d.accessLevel ?? 1)));

    const { value, isConfirmed } = await Swal.fire({
      title: `
        <div class="idoc-du-swal-head">
          <div class="idoc-du-swal-head__title">📝 แก้ไขข้อมูลสมาชิก</div>
          <div class="idoc-du-swal-head__subtitle">อัปเดตข้อมูลผู้ใช้งานให้เป็นปัจจุบัน</div>
        </div>
      `,
      width: 780,
      showCancelButton: true,
      confirmButtonText: "บันทึกการเปลี่ยนแปลง",
      cancelButtonText: "ยกเลิก",
      customClass: {
        ...DU_SWAL,
        popup: `${DU_SWAL.popup} idoc-du-swal-popup--wide`,
      },
      html: `
        <div class="idoc-du-form">
          <div class="idoc-du-form-grid idoc-du-form-grid--top">
            <div class="idoc-du-readonly">
              <div class="idoc-du-readonly__label">Username</div>
              <div class="idoc-du-readonly__text">@${escapeHtml(displayUsername(u.username))}</div>
            </div>
            <div class="idoc-du-readonly">
              <div class="idoc-du-readonly__label">Email</div>
              <div class="idoc-du-readonly__text">${escapeHtml(u.email || "-")}</div>
            </div>
          </div>

          <div class="idoc-du-form-grid">
            <div>
              <label class="idoc-du-label">ชื่อจริง *</label>
              <input id="u-first" class="idoc-du-input" value="${escapeHtml(u.firstName)}" placeholder="ระบุชื่อจริง">
            </div>

            <div>
              <label class="idoc-du-label">นามสกุล *</label>
              <input id="u-last" class="idoc-du-input" value="${escapeHtml(u.lastName)}" placeholder="ระบุนามสกุล">
            </div>

            <div class="span-2">
              <label class="idoc-du-label">ระดับสิทธิ์การใช้งาน *</label>
              <select id="u-role" class="idoc-du-select">
                ${roleOptionHtml}
              </select>
            </div>

            <div class="span-2 idoc-du-deptcard">
              <div class="idoc-du-deptcard__title">📍 จัดการแผนกที่ดูแล</div>
              ${buildDepartmentsPickerHtml(checkedDeptIds, u.primaryDepartmentId, accessMap)}
            </div>
          </div>
        </div>
      `,
      didOpen: () => {
        wireDeptPicker(u.primaryDepartmentId);
      },
      preConfirm: () => {
        const firstName = (document.getElementById("u-first") as HTMLInputElement)?.value?.trim();
        const lastName = (document.getElementById("u-last") as HTMLInputElement)?.value?.trim();
        const roleId = Number((document.getElementById("u-role") as HTMLSelectElement)?.value ?? 0);

        const deptIds = Array.from(document.querySelectorAll<HTMLInputElement>('input[name="deptIds"]:checked'))
          .map((x) => Number(x.value)).filter(Boolean);

        const primaryDepartmentId = Number((document.getElementById("u-primary-dept") as HTMLSelectElement)?.value ?? 0);

        if (!firstName || !lastName) return Swal.showValidationMessage("ชื่อและนามสกุลจำเป็นต้องกรอก");
        if (!roleId) return Swal.showValidationMessage("กรุณาเลือกสิทธิ์");
        if (!deptIds.length) return Swal.showValidationMessage("ต้องเลือกอย่างน้อย 1 แผนก");
        if (!primaryDepartmentId || !deptIds.includes(primaryDepartmentId))
          return Swal.showValidationMessage("แผนกหลักต้องเป็นแผนกที่คุณติ๊กเลือกไว้");

        return {
          id: u.id,
          username: u.username,
          email: u.email,
          firstName,
          lastName,
          roleId,
          primaryDepartmentId,
          departmentIds: deptIds,
          departmentAccesses: deptIds.map((id) => ({
            departmentId: id,
            accessLevel: clampAccessLevel(
              (document.querySelector(`.dept-level[data-deptid="${id}"]`) as any)?.value ?? 1
            ),
          })),
        };
      },
    });

    if (isConfirmed) await editUser(value, { oldDeptIds: checkedDeptIds, oldAccessMap: accessMap });
  };

  const editUser = async (
    v: any,
    old: { oldDeptIds: number[]; oldAccessMap: Map<number, number> }
  ) => {
    try {
      alertLoading("กำลังบันทึก + sync สิทธิ์ไฟล์/โฟลเดอร์...");

      const url = api("Users/update");
      const payload = {
        id: Number(v?.id ?? 0),
        firstName: v?.firstName,
        lastName: v?.lastName,
        roleId: Number(v?.roleId ?? 0),
        primaryDepartmentId: Number(v?.primaryDepartmentId ?? 0),
        departmentIds: Array.isArray(v?.departmentIds) ? v.departmentIds : [],
        departmentAccesses: Array.isArray(v?.departmentAccesses)
          ? v.departmentAccesses
          : [],
      };

      const res = await postTry(url, payload);
      const data = await safeJson(res);

      if (!res.ok) {
        Swal.close();
        const msg =
          extractApiError(data) || `${res.status} ${res.statusText}` || "แก้ไขข้อมูลล้มเหลว";
        return alertError(msg);
      }

      // ✅ auto grant/revoke/update ตาม dept ที่เพิ่ม/เอาออก + access level ที่เปลี่ยน
      let syncSummary: any = null;
      try {
        await ensureDocsCache().catch(() => null);
        await ensureFoldersCache().catch(() => null);

        const newDeptIds = uniqNums(payload.departmentIds ?? []);

        const newAccessMap = new Map<number, number>();
        (Array.isArray(payload.departmentAccesses)
          ? payload.departmentAccesses
          : []
        ).forEach((x: any) => {
          const did = Number(x?.departmentId || 0);
          if (!did) return;
          newAccessMap.set(did, clampAccessLevel(x?.accessLevel ?? 1));
        });

        syncSummary = await syncPermissionsForUserByDeptDiff({
          userId: Number(payload.id),
          oldDeptIds: old.oldDeptIds ?? [],
          newDeptIds,
          oldAccessMap: old.oldAccessMap,
          newAccessMap,
        });
      } catch {
        // ไม่ทำให้ edit fail
      }

      Swal.close();
      await reloadUsers();

      if (syncSummary) {
        const added = (syncSummary.addedDeptIds ?? []).length;
        const removed = (syncSummary.removedDeptIds ?? []).length;
        const changed = (syncSummary.changedDeptIds ?? []).length;

        const docGrantTotal = Number(syncSummary.docGrantTotal ?? 0);
        const docGrantOk = Number(syncSummary.docGrantOk ?? 0);
        const docRevokeTotal = Number(syncSummary.docRevokeTotal ?? 0);
        const docRevokeOk = Number(syncSummary.docRevokeOk ?? 0);

        const folderGrantTotal = Number(syncSummary.folderGrantTotal ?? 0);
        const folderGrantOk = Number(syncSummary.folderGrantOk ?? 0);
        const folderRevokeTotal = Number(syncSummary.folderRevokeTotal ?? 0);
        const folderRevokeOk = Number(syncSummary.folderRevokeOk ?? 0);

        const parts: string[] = ["แก้ไขข้อมูลสำเร็จ!"];
        if (added || removed || changed) {
          parts.push(
            `แผนกเพิ่ม: ${added} | แผนกเอาออก: ${removed} | แผนกเปลี่ยนสิทธิ์: ${changed}`
          );
        }
        if (docGrantTotal) parts.push(`ไฟล์(set): ${docGrantOk}/${docGrantTotal}`);
        if (docRevokeTotal) parts.push(`ไฟล์ลบสิทธิ์: ${docRevokeOk}/${docRevokeTotal}`);
        if (folderGrantTotal) parts.push(`โฟลเดอร์(set): ${folderGrantOk}/${folderGrantTotal}`);
        if (folderRevokeTotal) parts.push(`โฟลเดอร์ลบสิทธิ์: ${folderRevokeOk}/${folderRevokeTotal}`);

        alertSuccess(parts.join(" • "));
      } else {
        alertSuccess("แก้ไขข้อมูลสำเร็จ!");
      }
    } catch (e) {
      console.error(e);
      Swal.close();
      alertError("แก้ไขข้อมูลล้มเหลว");
    }
  };

  /* ============================================================
      DELETE USER (logic เดิม)
  ============================================================ */
  const deleteUser = async (u: UserRow) => {
    if (!canManageUsers) return;

    const showName = u.username || u.email || `User#${u.id}`;
    const ok = await alertConfirm(
      `ต้องการลบ "${showName}" หรือไม่?\nระบบจะลบสิทธิ์ไฟล์ + โฟลเดอร์ (ทุกแผนกหลัก/รองของผู้ใช้นี้) ก่อน แล้วค่อยลบผู้ใช้`
    );
    if (!ok) return;

    try {
      alertLoading("กำลังลบสิทธิ์ไฟล์/โฟลเดอร์ ก่อนลบผู้ใช้...");

      await ensureDocsCache().catch(() => null);
      await ensureFoldersCache().catch(() => null);

      const deptIds = uniqNums([
        ...(u.departments ?? []).map((d) => Number(d.id)),
        Number(u.primaryDepartmentId || 0),
      ]);

      let docTotal = 0,
        docOk = 0,
        folderTotal = 0,
        folderOk = 0;

      for (const deptId of deptIds) {
        const r1 = await revokeDocsForDepartment(
          u.id,
          deptId,
          "กำลังลบสิทธิ์ไฟล์ของผู้ใช้ (ทุกแผนกก่อนลบผู้ใช้)..."
        );
        docTotal += r1.total;
        docOk += r1.success;

        const r2 = await revokeFoldersForDepartment(
          u.id,
          deptId,
          "กำลังลบสิทธิ์โฟลเดอร์ของผู้ใช้ (ทุกแผนกก่อนลบผู้ใช้)..."
        );
        folderTotal += r2.total;
        folderOk += r2.success;
      }

      // 2) ค่อยลบ user
      Swal.update({ title: "กำลังลบผู้ใช้...", html: "โปรดรอสักครู่…" });

      const url = api("Users/delete");
      const res = await postTry(url, { id: u.id });
      const data = await safeJson(res);

      if (!res.ok) {
        Swal.close();
        const msg =
          extractApiError(data) || `${res.status} ${res.statusText}` || "ลบผู้ใช้งานล้มเหลว";
        return alertError(
          `${msg}\n\nถ้ายังติด FK อยู่ แปลว่า backend ยังไม่ได้ cascade/delete ความสัมพันธ์ (เช่น UserDepartments / Permissions) ตอนลบผู้ใช้`
        );
      }

      Swal.close();
      setUsers((prev) => prev.filter((x) => x.id !== u.id));
      await Swal.fire({
        icon: docOk < docTotal || folderOk < folderTotal ? "warning" : "success",
        title: "ลบผู้ใช้สำเร็จ!",
        customClass: DU_SWAL,
        html: `
          <div class="idoc-du-swal-box">
            <div><b>User:</b> ${escapeHtml(showName)}</div>
            <div class="mt"><b>ลบสิทธิ์ไฟล์:</b> ${docOk}/${docTotal}</div>
            <div><b>ลบสิทธิ์โฟลเดอร์:</b> ${folderOk}/${folderTotal}</div>
          </div>
        `,
        confirmButtonText: "ปิด",
      });
    } catch (e) {
      console.error(e);
      Swal.close();
      alertError("ลบผู้ใช้งานล้มเหลว");
    }
  };

  /* ============================================================
      FILTER
  ============================================================ */
  const searchLower = search.toLowerCase();

  const filtered = useMemo(() => {
    return users.filter((u) => {
      const fullName = `${u.firstName} ${u.lastName}`.trim();

      const matchSearch =
        (u.username || "").toLowerCase().includes(searchLower) ||
        fullName.toLowerCase().includes(searchLower) ||
        (u.email || "").toLowerCase().includes(searchLower);

      const matchDept =
        filterDept === "ทั้งหมด"
          ? true
          : u.departments?.some((d) => d.id === Number(filterDept));
      const matchRole = filterRole === "ทั้งหมด" ? true : u.role === filterRole;

      return matchSearch && matchDept && matchRole;
    });
  }, [users, searchLower, filterDept, filterRole]);

  const deptOptions = useMemo(() => {
    return departments
      .map((d) => ({ id: Number(d.departmentId), name: String(d.departmentName) }))
      .filter((x) => x.id);
  }, [departments]);

  /* ============================================================
      UI helpers
  ============================================================ */
  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  /* ============================================================
      UI RENDER
  ============================================================ */
  return (
    <div className="idoc-du-page relative min-h-screen w-full px-4 sm:px-8 py-6 sm:py-10 outline-none overflow-hidden print:bg-white print:p-0">
      {/* Background (colors via CSS vars) */}
      <div className="page-bg fixed inset-0 -z-10 pointer-events-none idoc-du-bg">
        <div className="idoc-du-bg__grad" />
        <div className="idoc-du-bg__dots" />
        <div className="idoc-du-bg__blob idoc-du-bg__blob--1" />
        <div className="idoc-du-bg__blob idoc-du-bg__blob--2" />
        <div className="idoc-du-bg__blob idoc-du-bg__blob--3" />
        <div className="idoc-du-bg__vignette" />
      </div>

      <main className="relative z-10 mx-auto flex w-full max-w-[1700px] flex-col gap-10 px-0 py-0 lg:py-0">
        {/* Card หลัก */}
        <div
          className={[
            "main-card w-full overflow-hidden rounded-[2.5rem] border",
            "idoc-du-card idoc-du-warp-in",
            "transition-all duration-300 transform-gpu",
          ].join(" ")}
          style={delay(0)}
        >
          {/* HEADER */}
          <header
            className={[
              "border-b px-6 py-5 sm:py-6",
              "idoc-du-header idoc-du-warp-in",
            ].join(" ")}
            style={delay(80)}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 group">
                <div className="idoc-du-header__icon">
                  <UsersIcon className="h-6 w-6" />
                </div>

                <div className="transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight idoc-du-title">
                    ผู้ใช้งานในแผนก
                  </h1>
                  <p className="text-xs sm:text-[13px] font-semibold idoc-du-subtitle">
                    จัดการผู้ใช้ + แผนก/AccessLevel + Sync สิทธิ์ไฟล์/โฟลเดอร์
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={reloadUsers}
                  disabled={isLoading}
                  className={[
                    "idoc-du-btn idoc-du-btn--ghost idoc-du-warp-in",
                    isLoading ? "is-disabled" : "",
                  ].join(" ")}
                  style={delay(110)}
                  title="รีโหลดข้อมูล"
                >
                  <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
                  รีโหลด
                </button>

                {canManageUsers && (
                  <button
                    onClick={openAddUser}
                    disabled={isLoading}
                    className={[
                      "idoc-du-btn idoc-du-btn--primary idoc-du-warp-in",
                      isLoading ? "is-disabled" : "",
                    ].join(" ")}
                    style={delay(140)}
                  >
                    + เพิ่มผู้ใช้
                  </button>
                )}
              </div>
            </div>

            {me?.username && (
              <div
                className="mt-4 text-xs sm:text-[13px] font-semibold idoc-du-meta idoc-du-warp-in"
                style={delay(160)}
              >
                ผู้ใช้: <b>{me.username}</b> | Role: <b>{me.roleName}</b>
                {me.departmentName ? (
                  <>
                    {" "}
                    | แผนก: <b>{me.departmentName}</b>
                  </>
                ) : null}
              </div>
            )}

            <div className="mt-5 h-[1px] w-full idoc-du-divider" />
          </header>

          {/* CONTENT */}
          <section className="p-6 sm:p-10 space-y-6 idoc-du-body">
            {/* Title block */}
            <div className="idoc-du-titleblock idoc-du-warp-in" style={delay(200)}>
              <div className="flex items-start sm:items-center gap-3 mb-1">
                <div className="idoc-du-accentbar" />
                <div className="transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                  <h2 className="text-lg sm:text-xl font-extrabold idoc-du-h2">
                    รายการผู้ใช้งาน
                  </h2>
                  <p className="text-xs sm:text-[13px] font-medium idoc-du-h2sub">
                    ค้นหา/กรองตามแผนกและสิทธิ์ • กด “ดูแผนกเพิ่ม” เพื่อดูทุกแผนกของผู้ใช้
                  </p>
                </div>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="idoc-du-panel idoc-du-panel--filter idoc-du-warp-in" style={delay(260) as any}>
              <div className="idoc-du-panel__accent" />
              <div className="idoc-du-panel__glow" />

              <div className="p-4 sm:p-6 pl-5 sm:pl-7">
                <div className="flex flex-col lg:flex-row gap-2 sm:gap-3 lg:items-center">
                  <input
                    placeholder="ค้นหาผู้ใช้..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="idoc-du-field idoc-du-input w-full lg:flex-1 min-w-0 sm:min-w-[220px]"
                  />

                  <div className="grid grid-cols-1 sm:flex sm:flex-row gap-2 sm:gap-3 sm:items-center w-full lg:w-auto">
                    <select
                      value={filterDept}
                      onChange={(e) => setFilterDept(e.target.value)}
                      disabled={!isAdmin}
                      title={!isAdmin ? "สิทธิ์ของคุณเห็นได้ตาม Role" : ""}
                      className={[
                        "idoc-du-field idoc-du-select w-full sm:w-auto",
                        !isAdmin ? "is-disabled" : "",
                      ].join(" ")}
                    >
                      <option value="ทั้งหมด">แผนก: ทั้งหมด</option>
                      {deptOptions.map((d) => (
                        <option key={d.id} value={String(d.id)}>
                          แผนก: {d.name}
                        </option>
                      ))}
                    </select>

                    <select
                      value={filterRole}
                      onChange={(e) => setFilterRole(e.target.value)}
                      className="idoc-du-field idoc-du-select w-full sm:w-auto"
                    >
                      <option value="ทั้งหมด">สิทธิ์: ทั้งหมด</option>
                      {roles.map((r) => (
                        <option key={r.roleId} value={r.roleName}>
                          สิทธิ์: {r.roleName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-2 sm:mt-3 text-[11px] sm:text-[13px] font-medium leading-snug idoc-du-help">
                  {isAdmin ? (
                    <>
                      คุณเป็น <b>Admin</b> สามารถดูทุกแผนกและจัดการผู้ใช้ได้
                    </>
                  ) : isManager ? (
                    <>
                      คุณเป็น <b>Manager</b> เห็นข้อมูลตามแผนกของคุณ
                    </>
                  ) : (
                    <>
                      คุณเป็น <b>User</b> จะเห็นเฉพาะบัญชีของคุณ
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="idoc-du-panel idoc-du-panel--table idoc-du-warp-in" style={delay(320) as any}>
              <div className="idoc-du-panel__accent" />
              <div className="idoc-du-panel__glow" />

              {/* MOBILE */}
              <div className="sm:hidden">
                {isLoading ? (
                  <div className="p-5 text-center idoc-du-muted-text font-semibold">
                    กำลังโหลดข้อมูล...
                  </div>
                ) : filtered.length === 0 ? (
                  <div className="p-5 text-center idoc-du-muted-text font-semibold">
                    ไม่พบข้อมูลผู้ใช้
                  </div>
                ) : (
                  <div className="p-3 space-y-2">
                    {filtered.map((u) => {
                      const deptCount = (u.departments ?? []).length || 0;
                      const deptName = u.primaryDepartmentName || "ไม่มีแผนก";
                      const roleName = u.role || "-";

                      return (
                        <div key={u.id} className="idoc-du-mcard">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="text-[15px] font-extrabold idoc-du-text truncate">
                                {displayUsername(u.username)}
                              </div>

                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <span className="idoc-du-chip idoc-du-chip--dept">
                                  {deptName}
                                </span>

                                <span className="idoc-du-chip idoc-du-chip--role">
                                  {roleName}
                                </span>

                                <button
                                  type="button"
                                  onClick={() => void openUserDepartments(u)}
                                  className="idoc-du-chipbtn"
                                  title="ดูแผนกทั้งหมดของผู้ใช้นี้"
                                >
                                  แผนก
                                  <span className="idoc-du-chipbtn__count">
                                    {deptCount}
                                  </span>
                                </button>
                              </div>

                              <div className="mt-1 text-[12px] idoc-du-muted-text truncate">
                                {u.email || "-"}
                              </div>
                            </div>

                            <div className="shrink-0 pt-0.5">
                              {canManageUsers ? (
                                <ActionMenu
                                  onEdit={() => void openEditUser(u)}
                                  onDelete={() => void deleteUser(u)}
                                />
                              ) : (
                                <span className="idoc-du-dash">-</span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* DESKTOP */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="idoc-du-table min-w-[1100px] w-full text-sm">
                  <thead className="idoc-du-thead">
                    <tr>
                      <th className="idoc-du-th">Email</th>
                      <th className="idoc-du-th">Username</th>
                      <th className="idoc-du-th">ชื่อ – นามสกุล</th>
                      <th className="idoc-du-th">แผนกหลัก</th>
                      <th className="idoc-du-th">สิทธิ์</th>
                      <th className="idoc-du-th idoc-du-th--right">จัดการ</th>
                    </tr>
                  </thead>

                  <tbody>
                    {isLoading ? (
                      <tr>
                        <td colSpan={6} className="idoc-du-td idoc-du-td--center">
                          กำลังโหลดข้อมูล...
                        </td>
                      </tr>
                    ) : filtered.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="idoc-du-td idoc-du-td--center">
                          ไม่พบข้อมูลผู้ใช้
                        </td>
                      </tr>
                    ) : (
                      filtered.map((u) => {
                        const deptCount = (u.departments ?? []).length || 0;
                        return (
                          <tr key={u.id} className="idoc-du-tr">
                            <td className="idoc-du-td idoc-du-text font-semibold">
                              {u.email || "-"}
                            </td>
                            <td className="idoc-du-td idoc-du-text font-semibold">
                              {displayUsername(u.username)}
                            </td>
                            <td className="idoc-du-td idoc-du-text font-semibold">
                              {u.firstName} {u.lastName}
                            </td>

                            <td className="idoc-du-td">
                              <div className="flex items-center gap-2 flex-wrap">
                                <DepartmentBadge deptName={u.primaryDepartmentName || "ไม่มีแผนก"} />

                                <button
                                  type="button"
                                  onClick={() => void openUserDepartments(u)}
                                  className="idoc-du-linkpill"
                                  title="ดูแผนกทั้งหมดของผู้ใช้นี้"
                                >
                                  ดูแผนกเพิ่ม
                                  <span className="idoc-du-linkpill__count">
                                    {deptCount}
                                  </span>
                                </button>
                              </div>
                            </td>

                            <td className="idoc-du-td">
                              <span className="flex items-center gap-2 flex-wrap">
                                <RoleBadge roleName={u.role} />
                              </span>
                            </td>

                            <td className="idoc-du-td idoc-du-td--right">
                              {canManageUsers ? (
                                <ActionMenu
                                  onEdit={() => void openEditUser(u)}
                                  onDelete={() => void deleteUser(u)}
                                />
                              ) : (
                                <span className="idoc-du-dash">-</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Footer */}
            <footer className="text-center pt-4 opacity-80 idoc-du-warp-in" style={delay(420)}>
              <p className="idoc-du-footer">
                GEMs I-DOC • User Management
              </p>
            </footer>
          </section>
        </div>
      </main>
    </div>
  );
}