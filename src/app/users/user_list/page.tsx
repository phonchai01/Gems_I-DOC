// src/app/users/user_list/page.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import ActionMenu from "@/app/components/documents/ActionMenu";
import { authFetch } from "@/lib/authFetch";
import { API_CONFIG } from "../../../api_config";
import { DepartmentBadge } from "../../components/department/DepartmentBadge";
import { RoleBadge } from "../../components/role/RoleBadge";

/* =========================================================
   Config
========================================================= */
const PASSWORD_LEN = 10; // ✅ สั้นลง + เท่ากันทุกครั้ง

/* =========================================================
   Helpers
========================================================= */
async function safeJson(res: Response) {
  const text = await res.text().catch(() => "");
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function fetchUserDocumentPermissions(userId: number) {
  const res = await authFetch("documentpermissions/my/documents");
  if (!res.ok) return [];

  const json = await res.json().catch(() => []);
  const arr = Array.isArray(json) ? json : json?.data ?? [];

  return arr
    .filter((x: any) => Number(x.userId ?? x.UserId) === userId)
    .map((x: any) => Number(x.documentId ?? x.DocumentId))
    .filter(Boolean);
}

async function fetchUserFolderPermissions(userId: number) {
  const res = await authFetch("FolderPermissions/my/folders");
  if (!res.ok) return [];

  const json = await res.json().catch(() => []);
  const arr = Array.isArray(json) ? json : json?.data ?? [];

  return arr
    .filter((x: any) => Number(x.userId ?? x.UserId) === userId)
    .map((x: any) => Number(x.folderId ?? x.FolderId))
    .filter(Boolean);
}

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
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function nl2br(s: string) {
  return escapeHtml(s).replace(/\n/g, "<br/>");
}

async function fetchFirstOk(urls: string[]) {
  for (const url of urls) {
    const u = String(url ?? "").trim();
    if (!u) continue;
    try {
      const res = await authFetch(u);
      if (!res.ok) continue;
      const json = await res.json().catch(() => null);
      if (json) return json;
    } catch {
      // ignore
    }
  }
  return null;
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

const normalizeEmail = (email: string) => String(email ?? "").trim().toLowerCase();

/* =========================================================
   ✅ SweetAlert2 UX helpers (Enter confirm + Tokenized Theme)
========================================================= */
function bindSwalEnterToConfirm(options?: { skipIfLoading?: boolean }) {
  const popup = Swal.getPopup() as HTMLElement | null;
  if (!popup) return;

  const handler = (ev: KeyboardEvent) => {
    if (ev.key !== "Enter") return;
    if ((ev as any).isComposing) return;
    if (ev.shiftKey || ev.altKey || ev.ctrlKey || ev.metaKey) return;

    if (options?.skipIfLoading && Swal.isLoading()) return;

    const ae = document.activeElement as HTMLElement | null;
    if (ae && ae.tagName === "TEXTAREA") return;

    ev.preventDefault();
    ev.stopPropagation();
    try {
      Swal.clickConfirm();
    } catch {
      // ignore
    }
  };

  (popup as any).__enterConfirmHandler = handler;
  popup.addEventListener("keydown", handler);
}

function unbindSwalEnterToConfirm() {
  const popup = Swal.getPopup() as HTMLElement | null;
  if (!popup) return;
  const handler = (popup as any).__enterConfirmHandler as
    | ((ev: KeyboardEvent) => void)
    | undefined;
  if (handler) popup.removeEventListener("keydown", handler);
  (popup as any).__enterConfirmHandler = undefined;
}

/** ✅ กลุ่ม class สำหรับ SweetAlert2 (ไปกำหนดที่ globals.css แบบ append) */
const SWAL_CLASS = {
  popup: "idoc-swal-popup",
  title: "idoc-swal-title",
  htmlContainer: "idoc-swal-html",
  confirmButton: "idoc-swal-confirm",
  cancelButton: "idoc-swal-cancel",
  actions: "idoc-swal-actions",
};

const ThemeToast = Swal.mixin({
  toast: true,
  position: "top-end",
  showConfirmButton: false,
  timer: 1500,
  timerProgressBar: true,
  customClass: {
    popup: "idoc-swal-toast",
  },
  didOpen: (toast) => {
    try {
      const bar = toast.querySelector(
        ".swal2-timer-progress-bar"
      ) as HTMLElement | null;
      if (bar) {
        bar.style.background = "var(--idoc-swal-progress)";
      }
      toast.addEventListener("mouseenter", Swal.stopTimer);
      toast.addEventListener("mouseleave", Swal.resumeTimer);
    } catch {
      // ignore
    }
  },
});

function toastSuccess(msg: string, timer = 1500) {
  return ThemeToast.fire({
    icon: "success",
    timer,
    title: msg,
  } as any);
}

function toastWarning(title: string, html?: string, timer = 2200) {
  return ThemeToast.fire({
    icon: "warning",
    timer,
    title,
    html: html ? `<div class="idoc-swal-toastBody">${html}</div>` : undefined,
  } as any);
}

/* =========================================================
   Password generator (Autogen)
========================================================= */
function generateRandomPassword(length = PASSWORD_LEN) {
  const finalLen = Math.max(8, Number(length) || PASSWORD_LEN);

  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*?";
  const all = upper + lower + digits + symbols;

  const pick = (chars: string) => {
    if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
      const arr = new Uint32Array(1);
      window.crypto.getRandomValues(arr);
      return chars[arr[0] % chars.length];
    }
    return chars[Math.floor(Math.random() * chars.length)];
  };

  const required = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  const restLen = Math.max(finalLen - required.length, 0);
  const rest = Array.from({ length: restLen }, () => pick(all));

  const full = [...required, ...rest];
  for (let i = full.length - 1; i > 0; i--) {
    const j =
      typeof window !== "undefined" && window.crypto?.getRandomValues
        ? (() => {
            const arr = new Uint32Array(1);
            window.crypto.getRandomValues(arr);
            return arr[0] % (i + 1);
          })()
        : Math.floor(Math.random() * (i + 1));
    [full[i], full[j]] = [full[j], full[i]];
  }
  return full.join("");
}

/* =========================================================
   Types
========================================================= */
type Me = {
  userId: number;
  username: string;
  roleName: string;
};

type Department = {
  departmentId: number;
  departmentName: string;
};

type Role = {
  roleId: number;
  roleName: string;
};

type UserRow = {
  id: number;
  username: string; // อาจเป็น "" ได้
  firstName: string;
  lastName: string;
  email: string;

  departmentId: number;
  departmentName: string;

  roleId: number;
  roleName: string;
};

/* =========================================================
   Alerts (✅ Tokenized + Enter confirm)
========================================================= */
const alertSuccess = (msg: string) => toastSuccess(msg);

const alertError = (msg: string) =>
  Swal.fire({
    icon: "error",
    title: `เกิดข้อผิดพลาด!`,
    html: `<div class="idoc-swal-body">${nl2br(msg)}</div>`,
    showCancelButton: false,
    buttonsStyling: false,
    customClass: SWAL_CLASS,
    didOpen: () => bindSwalEnterToConfirm({ skipIfLoading: true }),
    willClose: () => unbindSwalEnterToConfirm(),
  });

const alertConfirm = async (msg: string) => {
  const result = await Swal.fire({
    icon: "warning",
    title: `ยืนยันการทำรายการ?`,
    html: `
      <div class="idoc-swal-body">
        ${nl2br(msg)}
        <div class="idoc-swal-hint">
          กด <b>Enter</b> เพื่อยืนยัน • กด <b>Esc</b> เพื่อยกเลิก
        </div>
      </div>
    `,
    showCancelButton: true,
    confirmButtonText: "ใช่ (Enter)",
    cancelButtonText: "ยกเลิก (Esc)",
    buttonsStyling: false,
    customClass: SWAL_CLASS,
    didOpen: () => bindSwalEnterToConfirm({ skipIfLoading: true }),
    willClose: () => unbindSwalEnterToConfirm(),
  } as any);
  return result.isConfirmed;
};

const alertLoading = (title = "กำลังบันทึก...") =>
  Swal.fire({
    title,
    html: `<div class="idoc-swal-body">โปรดรอสักครู่…</div>`,
    allowOutsideClick: false,
    showConfirmButton: false,
    buttonsStyling: false,
    customClass: SWAL_CLASS,
    didOpen: () => Swal.showLoading(),
  });

/* =========================================================
   ✅ Permissions (ให้สิทธิ์/ลบสิทธิ์ไฟล์+โฟลเดอร์ ตามแผนก)
========================================================= */
type ApiDocumentLite = { documentId: number; departmentId: number };
type ApiFolderLite = { folderId: number; departmentId: number };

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

  const raw = await fetchFirstOk(urls);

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
}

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
  ].filter(Boolean);

  const raw = await fetchFirstOk(urls);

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
}

/* =========================================================
   Page
========================================================= */
export default function UserManagementPage() {
  const [me, setMe] = useState<Me | null>(null);

  const [users, setUsers] = useState<UserRow[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);

  const [search, setSearch] = useState("");
  const [filterDept, setFilterDept] = useState<string>("ทั้งหมด");
  const [filterRole, setFilterRole] = useState<string>("ทั้งหมด");

  const [isLoading, setIsLoading] = useState(false);
  const warnedRef = useRef(false);

  // ✅ Pagination (เพิ่มใหม่) — 5/10/20
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // ✅ animation delay helper
  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  // ✅ ref กัน stale ใน Swal preConfirm
  const usersRef = useRef<UserRow[]>([]);
  useEffect(() => {
    usersRef.current = users;
  }, [users]);

  const hasDuplicateEmail = (email: string, excludeUserId?: number) => {
    const key = normalizeEmail(email);
    if (!key) return false;
    return usersRef.current.some((u) => {
      if (excludeUserId && u.id === excludeUserId) return false;
      return normalizeEmail(u.email) === key;
    });
  };

  /* =========================================================
     Role flags
  ========================================================= */
  const roleLower = (me?.roleName ?? "").toLowerCase();
  const isAdmin = roleLower.includes("admin");
  const canManageUsers = isAdmin;

  /* =========================================================
     Request helpers
  ========================================================= */
  const postTry = async (url: string, body: any) => {
    return authFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    } as any);
  };

  /* =========================================================
     ✅ Cache: docs/folders
  ========================================================= */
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

  /* =========================================================
    ✅ documentpermissions
    POST /api/documentpermissions/grant
    POST /api/documentpermissions/revoke
  ========================================================= */
  const DOC_GRANT_URL = "documentpermissions/grant";
  const DOC_REVOKE_URL = "documentpermissions/revoke";

  const grantOneDocView = async (documentId: number, userId: number) => {
    try {
      const res = await postTry(DOC_GRANT_URL, {
        documentId,
        userId,
        accessLevel: "view",
      });

      if (res.ok) return { ok: true, reason: "" };

      const data = await safeJson(res);
      return {
        ok: false,
        reason: data?.error || data?.message || `${res.status} ${res.statusText}`,
      };
    } catch (err) {
      return { ok: false, reason: String(err) };
    }
  };

  const revokeOneDoc = async (documentId: number, userId: number) => {
    const res = await postTry(DOC_REVOKE_URL, { documentId, userId });

    // ✅ permission ไม่มีอยู่ = ถือว่าลบสำเร็จ
    if (res.ok || res.status === 404) return { ok: true };

    const data = await safeJson(res);
    return { ok: false, reason: data?.message };
  };

  const grantDocsForDepartment = async (
    userId: number,
    departmentId: number,
    titlePrefix: string
  ) => {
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
        Swal.update({
          title: titlePrefix,
          html: `
            <div class="idoc-swal-body">
              <div>DeptId: <b>${departmentId}</b> • UserId: <b>${userId}</b></div>
              <div style="margin-top:6px">ไฟล์: <b>${i + 1}</b> / <b>${docIds.length}</b> (${pct}%)</div>
              <div class="idoc-swal-hint">AccessLevel: <b>view</b></div>
            </div>
          `,
        });
      }

      const r = await grantOneDocView(docIds[i], userId);
      if (r.ok) okCount++;
    }

    return { total: docIds.length, success: okCount, failed: docIds.length - okCount };
  };

  const revokeDocsForDepartment = async (
    userId: number,
    departmentId: number,
    _titlePrefix: string
  ) => {
    const docs = await ensureDocsCache();
    const userDocIds = await fetchUserDocumentPermissions(userId);

    const targetDocIds = docs
      .filter(
        (d) =>
          Number(d.departmentId) === Number(departmentId) &&
          userDocIds.includes(d.documentId)
      )
      .map((d) => d.documentId);

    if (targetDocIds.length === 0) return { total: 0, success: 0, failed: 0 };

    let okCount = 0;
    for (let i = 0; i < targetDocIds.length; i++) {
      const r = await revokeOneDoc(targetDocIds[i], userId);
      if (r.ok) okCount++;
    }

    return { total: targetDocIds.length, success: okCount, failed: targetDocIds.length - okCount };
  };

  /* =========================================================
    ✅ FolderPermissions
    POST /api/FolderPermissions/grant
    POST /api/FolderPermissions/revoke
  ========================================================= */
  const FOLDER_GRANT_URL = "FolderPermissions/grant";
  const FOLDER_REVOKE_URL = "FolderPermissions/revoke";

  const grantOneFolderView = async (folderId: number, userId: number) => {
    try {
      const res = await postTry(FOLDER_GRANT_URL, {
        folderId,
        userId,
        accessLevel: "view",
      });

      if (res.ok) return { ok: true, reason: "" };

      const data = await safeJson(res);
      return {
        ok: false,
        reason: data?.error || data?.message || `${res.status} ${res.statusText}`,
      };
    } catch (err) {
      return { ok: false, reason: String(err) };
    }
  };

  const revokeOneFolder = async (folderId: number, userId: number) => {
    try {
      const res = await postTry(FOLDER_REVOKE_URL, { folderId, userId });

      // revoke ซ้ำ = ok
      if (res.ok || res.status === 404) return { ok: true, reason: "" };

      const data = await safeJson(res);
      return {
        ok: false,
        reason: data?.error || data?.message || `${res.status} ${res.statusText}`,
      };
    } catch (err) {
      return { ok: false, reason: String(err) };
    }
  };

  const grantFoldersForDepartment = async (
    userId: number,
    departmentId: number,
    titlePrefix: string
  ) => {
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
        Swal.update({
          title: titlePrefix,
          html: `
            <div class="idoc-swal-body">
              <div>DeptId: <b>${departmentId}</b> • UserId: <b>${userId}</b></div>
              <div style="margin-top:6px">โฟลเดอร์: <b>${i + 1}</b> / <b>${folderIds.length}</b> (${pct}%)</div>
              <div class="idoc-swal-hint">AccessLevel: <b>view</b></div>
            </div>
          `,
        });
      }

      const r = await grantOneFolderView(folderIds[i], userId);
      if (r.ok) okCount++;
    }

    return { total: folderIds.length, success: okCount, failed: folderIds.length - okCount };
  };

  const revokeFoldersForDepartment = async (
    userId: number,
    departmentId: number,
    _titlePrefix: string
  ) => {
    const folders = await ensureFoldersCache();
    const userFolderIds = await fetchUserFolderPermissions(userId);

    const targetFolderIds = folders
      .filter(
        (f) =>
          Number(f.departmentId) === Number(departmentId) &&
          userFolderIds.includes(f.folderId)
      )
      .map((f) => f.folderId);

    if (targetFolderIds.length === 0) return { total: 0, success: 0, failed: 0 };

    let okCount = 0;
    for (let i = 0; i < targetFolderIds.length; i++) {
      const r = await revokeOneFolder(targetFolderIds[i], userId);
      if (r.ok) okCount++;
    }

    return { total: targetFolderIds.length, success: okCount, failed: targetFolderIds.length - okCount };
  };

  /* =========================================================
     Load all
  ========================================================= */
/* =========================================================
     Load all (Optimized: Parallel Fetch)
  ========================================================= */
  const loadAll = async () => {
    try {
      setIsLoading(true);

      // ✅ 1. แก้ตรงนี้: ยิงทุก Request ออกไปพร้อมกันทันที (Parallel)
      // ไม่ต้องรอ me เสร็จก่อน ค่อยไปโหลด users
      const [meResRaw, deptJson, roleJson, userJson] = await Promise.all([
        // me: ยิงแล้วรอรับ response (ใส่ catch กันไว้เผื่อพัง จะได้ไม่พาเพื่อนพัง)
        authFetch(`${API_CONFIG.BASE_URL}Users/me`).catch(() => null),
        
        // lists: ใช้ helper เดิมที่เขียนไว้
        fetchFirstOk(["Departments", "Department"]),
        fetchFirstOk(["Roles", "Role"]),
        fetchFirstOk(["Users"]),
      ]);

      // ✅ 2. จัดการข้อมูล Me (User ปัจจุบัน)
      let meMapped: Me | null = null;
      // เช็คว่า meResRaw มีของไหม และ status ok ไหม
      if (meResRaw && meResRaw.ok) {
        const j: any = await meResRaw.json().catch(() => null);
        if (j) {
          meMapped = {
            userId: pickNumber(j?.userId ?? j?.UserId ?? j?.id),
            username: pickString(j?.username ?? j?.Username),
            roleName: pickString(j?.roleName ?? j?.RoleName ?? j?.role),
          };
        }
      }
      setMe(meMapped);

      // ✅ 3. เช็คความปลอดภัย (Logic เดิม: ถ้าโหลด me ไม่ได้ ให้หยุดทำงาน)
      if (!meMapped?.userId) {
        if (!warnedRef.current) {
          warnedRef.current = true;
          await Swal.fire({
            icon: "warning",
            title: `แจ้งเตือน`,
            html: `<div class="idoc-swal-body">
              โหลดข้อมูลผู้ใช้จาก <b>/Users/me</b> ไม่ได้ — ไม่แสดงข้อมูลผู้ใช้เพื่อความปลอดภัย
            </div>`,
            confirmButtonText: "ปิด",
            showCancelButton: false,
            buttonsStyling: false,
            customClass: SWAL_CLASS,
            didOpen: () => bindSwalEnterToConfirm({ skipIfLoading: true }),
            willClose: () => unbindSwalEnterToConfirm(),
          } as any);
        }
        setUsers([]);
        setDepartments([]);
        setRoles([]);
        return;
      }

      // ✅ 4. Map ข้อมูล Lists (ตอนนี้ข้อมูลมารออยู่แล้ว ไม่ต้อง fetch ใหม่)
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

      const rawUsers: any[] = Array.isArray(userJson)
        ? userJson
        : Array.isArray(userJson?.data)
        ? userJson.data
        : [];

      // สร้าง Map สำหรับค้นหาชื่อแผนก/ตำแหน่งเร็วๆ
      const deptNameById = new Map<number, string>();
      deptList.forEach((d) => {
        if (d.departmentId)
          deptNameById.set(d.departmentId, d.departmentName || `Dept#${d.departmentId}`);
      });

      const roleNameById = new Map<number, string>();
      roleList.forEach((r) => {
        if (r.roleId) roleNameById.set(r.roleId, r.roleName || `Role#${r.roleId}`);
      });

      // Map Users
      const mappedUsers: UserRow[] = rawUsers.map((u: any) => {
        const id = pickNumber(u.userId ?? u.UserId ?? u.id);
        const username = pickString(u.username ?? u.Username, "");
        const firstName = pickString(u.firstName ?? u.FirstName);
        const lastName = pickString(u.lastName ?? u.LastName);
        const email = pickString(u.email ?? u.Email);

        const departmentId = pickNumber(
          u.primaryDepartmentId ?? u.PrimaryDepartmentId ?? u.departmentId ?? u.DepartmentId,
          0
        );
        const departmentName =
          pickString(u.departmentName ?? u.DepartmentName) ||
          (departmentId ? deptNameById.get(departmentId) : "") ||
          "-";

        const roleId = pickNumber(u.roleId ?? u.RoleId, 0);
        const roleName =
          pickString(u.roleName ?? u.RoleName ?? u.role) ||
          (roleId ? roleNameById.get(roleId) : "") ||
          "-";

        return {
          id,
          username,
          firstName,
          lastName,
          email,
          departmentId,
          departmentName,
          roleId,
          roleName,
        };
      });

      setDepartments(deptList);
      setRoles(roleList);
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

  /* =========================================================
     Resolve userId (fallback) by email
  ========================================================= */
  const resolveUserIdByEmail = async (email: string) => {
    const list = await fetchFirstOk([`${API_CONFIG.BASE_URL}Users`]);
    const arr: any[] = Array.isArray(list) ? list : Array.isArray(list?.data) ? list.data : [];
    const key = normalizeEmail(email);
    const found = arr.find((u: any) => normalizeEmail(u?.email ?? u?.Email) === key);
    return pickNumber(found?.userId ?? found?.UserId ?? found?.id ?? found?.Id, 0);
  };

  /* =========================================================
     Reset password (✅ ไม่โชว์รหัส)
  ========================================================= */
  const resetUserPassword = async (u: UserRow) => {
    if (!canManageUsers) return;

    const showName = u.username || u.email || `User#${u.id}`;
    const ok = await alertConfirm(`ต้องการรีเซ็ตรหัสผ่านของ "${showName}" หรือไม่?`);
    if (!ok) return;

    const newPassword = generateRandomPassword(PASSWORD_LEN);

    try {
      alertLoading("กำลังรีเซ็ตรหัสผ่าน...");

      const body = {
        id: u.id,
        username: u.username || null,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        primaryDepartmentId: u.departmentId,
        roleId: u.roleId,
        password: newPassword,
      };

      const res = await authFetch(`${API_CONFIG.BASE_URL}Users/update`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      } as any);

      if (!res.ok) {
        const data = await safeJson(res);
        Swal.close();
        return alertError(data?.error || data?.message || "รีเซ็ตรหัสผ่านล้มเหลว");
      }

      Swal.close();
      await reloadUsers();
      await alertSuccess("รีเซ็ตรหัสผ่านเสร็จแล้ว");
    } catch (err) {
      console.error(err);
      Swal.close();
      alertError("รีเซ็ตรหัสผ่านล้มเหลว");
    }
  };

  /* =========================================================
    Add user + grant permissions
  ========================================================= */
  const addUser = async (v: {
    email: string;
    firstName: string;
    lastName: string;
    departmentId: number;
    roleId: number;
  }) => {
    if (!canManageUsers) return;

    if (hasDuplicateEmail(v.email)) {
      return alertError("อีเมลนี้ถูกใช้งานแล้ว กรุณาใช้อีเมลอื่น");
    }

    const password = generateRandomPassword(PASSWORD_LEN);

    try {
      alertLoading("กำลังเพิ่มผู้ใช้...");

      const createBody = {
        username: v.email.split("@")[0],
        email: v.email,
        firstName: v.firstName,
        lastName: v.lastName,
        primaryDepartmentId: v.departmentId,
        roleId: v.roleId,
        password,
      };

      const createRes = await authFetch(`${API_CONFIG.BASE_URL}Users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createBody),
      });

      if (!createRes.ok) {
        const data = await safeJson(createRes);
        Swal.close();
        return alertError(
          data?.error ||
            data?.message ||
            `${createRes.status} ${createRes.statusText}` ||
            "เพิ่มผู้ใช้ล้มเหลว"
        );
      }

      const created = await safeJson(createRes);

      let newUserId = pickNumber(
        created?.userId ?? created?.UserId ?? created?.id ?? created?.Id,
        0
      );

      if (!newUserId) {
        newUserId = await resolveUserIdByEmail(v.email).catch(() => 0);
      }

      if (!newUserId) {
        Swal.close();
        return alertError("สร้างผู้ใช้สำเร็จ แต่ไม่สามารถระบุ userId ได้");
      }

      if (v.departmentId) {
        alertLoading("กำลังให้สิทธิ์ไฟล์และโฟลเดอร์ตามแผนก...");

        await ensureDocsCache();
        await ensureFoldersCache();

        await grantDocsForDepartment(
          newUserId,
          v.departmentId,
          "กำลังให้สิทธิ์ไฟล์ (view) ของผู้ใช้ใหม่..."
        );

        await grantFoldersForDepartment(
          newUserId,
          v.departmentId,
          "กำลังให้สิทธิ์โฟลเดอร์ (view) ของผู้ใช้ใหม่..."
        );
      }

      Swal.close();
      await reloadUsers();
      await alertSuccess("เพิ่มผู้ใช้เสร็จแล้ว");

      // ✅ ถ้าอยากแจ้งเตือนเล็ก ๆ เพิ่ม (ไม่บังคับ)
      // toastWarning("หมายเหตุ", "ระบบสุ่มรหัสผ่านให้อัตโนมัติแล้ว", 2200);
    } catch (err) {
      console.error(err);
      Swal.close();
      alertError("เพิ่มผู้ใช้ล้มเหลว");
    }
  };

  const openAddUserForm = async () => {
    if (!canManageUsers) return;

    const deptOptionsHtml = departments
      .map((d) => `<option value="${d.departmentId}">${escapeHtml(d.departmentName)}</option>`)
      .join("");

    const roleOptionsHtml = roles
      .map((r) => `<option value="${r.roleId}">${escapeHtml(r.roleName)}</option>`)
      .join("");

    const { value, isConfirmed } = await Swal.fire({
      title: `
        <div class="idoc-swal-titleWrap">
          <div class="idoc-swal-titleIcon">✨</div>
          <div>
            <div class="idoc-swal-titleBig">เพิ่มสมาชิกใหม่</div>
            <div class="idoc-swal-subTitle">กรอกข้อมูลผู้ใช้งานให้ครบถ้วน</div>
          </div>
        </div>
      `,
      width: 760,
      showCancelButton: true,
      confirmButtonText: "บันทึกข้อมูล",
      cancelButtonText: "ยกเลิก",
      buttonsStyling: false,
      customClass: SWAL_CLASS,
      html: `
        <div class="idoc-form">
          <div class="idoc-form-note">
            <div class="idoc-form-noteTitle">ข้อควรทราบ</div>
            • รหัสผ่านจะถูกสุ่มอัตโนมัติ (${PASSWORD_LEN} ตัวอักษร)<br/>
            • กด <b>Enter</b> เพื่อบันทึก หรือ <b>Esc</b> เพื่อยกเลิก
          </div>

          <div class="idoc-form-grid">
            <div>
              <label class="idoc-form-label">อีเมล (Email) *</label>
              <input id="swal-email" class="idoc-form-input" placeholder="example@company.com">
            </div>

            <div>
              <label class="idoc-form-label">แผนก (Department) *</label>
              <select id="swal-deptId" class="idoc-form-input">
                <option value="">-- เลือกแผนก --</option>
                ${deptOptionsHtml}
              </select>
            </div>

            <div>
              <label class="idoc-form-label">ชื่อจริง *</label>
              <input id="swal-firstName" class="idoc-form-input" placeholder="ระบุชื่อจริง">
            </div>

            <div>
              <label class="idoc-form-label">นามสกุล *</label>
              <input id="swal-lastName" class="idoc-form-input" placeholder="ระบุนามสกุล">
            </div>

            <div class="idoc-form-span2">
              <label class="idoc-form-label">ระดับสิทธิ์การใช้งาน (Role) *</label>
              <select id="swal-roleId" class="idoc-form-input">
                <option value="">-- เลือกสิทธิ์การใช้งาน --</option>
                ${roleOptionsHtml}
              </select>
            </div>
          </div>
        </div>
      `,
      didOpen: () => {
        bindSwalEnterToConfirm({ skipIfLoading: true });
        (document.getElementById("swal-email") as HTMLInputElement)?.focus();

        ["swal-email", "swal-firstName", "swal-lastName", "swal-deptId", "swal-roleId"].forEach(
          (id) => {
            document.getElementById(id)?.addEventListener("keydown", (ev: any) => {
              if (ev?.key === "Enter") {
                ev.preventDefault();
                Swal.clickConfirm();
              }
            });
          }
        );
      },
      willClose: () => unbindSwalEnterToConfirm(),
      preConfirm: () => {
        const email = (document.getElementById("swal-email") as HTMLInputElement)?.value?.trim();
        const firstName = (document.getElementById("swal-firstName") as HTMLInputElement)?.value?.trim();
        const lastName = (document.getElementById("swal-lastName") as HTMLInputElement)?.value?.trim();
        const departmentId = Number((document.getElementById("swal-deptId") as HTMLSelectElement)?.value ?? 0);
        const roleId = Number((document.getElementById("swal-roleId") as HTMLSelectElement)?.value ?? 0);

        if (!email || !firstName || !lastName || !departmentId || !roleId) {
          Swal.showValidationMessage("กรุณากรอกข้อมูลให้ครบทุกช่องจ้า");
          return false;
        }
        if (!email.includes("@")) {
          Swal.showValidationMessage("รูปแบบอีเมลไม่ถูกต้อง (ต้องมี @)");
          return false;
        }
        if (hasDuplicateEmail(email)) {
          Swal.showValidationMessage("อีเมลนี้มีในระบบแล้ว ลองใช้อีเมลอื่นนะ");
          return false;
        }

        return { email, firstName, lastName, departmentId, roleId };
      },
    } as any);

    if (!isConfirmed) return;
    await addUser(value);
  };

  /* =========================================================
      Edit user
    ========================================================= */
  const editUser = async (u: UserRow, values: any) => {
    if (!canManageUsers) return;

    const oldDeptId = Number(u.departmentId || 0);
    const newDeptId = Number(values.departmentId || 0);

    try {
      alertLoading("กำลังบันทึก...");

      const res = await authFetch(`${API_CONFIG.BASE_URL}Users/update`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: u.id,
          username: u.username,
          email: u.email,
          firstName: values.firstName,
          lastName: values.lastName,
          primaryDepartmentId: newDeptId,
          roleId: values.roleId,
          password: null,
        }),
      });

      if (!res.ok) {
        const data = await safeJson(res);
        Swal.close();
        return alertError(data?.error || data?.message || "แก้ไขข้อมูลล้มเหลว");
      }

      if (oldDeptId === newDeptId) {
        Swal.close();
        await reloadUsers();
        return alertSuccess("แก้ไขข้อมูลสำเร็จ!");
      }

      await ensureDocsCache();
      await ensureFoldersCache();

      alertLoading("กำลังย้ายสิทธิ์ตามแผนกใหม่...");

      await revokeDocsForDepartment(u.id, oldDeptId, "กำลังลบสิทธิ์ไฟล์ (แผนกเดิม)...");
      await revokeFoldersForDepartment(u.id, oldDeptId, "กำลังลบสิทธิ์โฟลเดอร์ (แผนกเดิม)...");

      await grantDocsForDepartment(u.id, newDeptId, "กำลังให้สิทธิ์ไฟล์ (แผนกใหม่)...");
      await grantFoldersForDepartment(u.id, newDeptId, "กำลังให้สิทธิ์โฟลเดอร์ (แผนกใหม่)...");

      Swal.close();
      await reloadUsers();
      alertSuccess("แก้ไขข้อมูล + ย้ายแผนกสำเร็จ!");
    } catch (err) {
      console.error(err);
      Swal.close();
      alertError("แก้ไขข้อมูลล้มเหลว");
    }
  };

  const openEditUserForm = async (u: UserRow) => {
    if (!canManageUsers) return;

    const deptOptionsHtml = departments
      .map((d) => {
        const selected = d.departmentId === u.departmentId ? "selected" : "";
        return `<option value="${d.departmentId}" ${selected}>${escapeHtml(d.departmentName)}</option>`;
      })
      .join("");

    const roleOptionsHtml = roles
      .map((r) => {
        const selected = r.roleId === u.roleId ? "selected" : "";
        return `<option value="${r.roleId}" ${selected}>${escapeHtml(r.roleName)}</option>`;
      })
      .join("");

    const showUser = u.username || "-";

    const { value, isConfirmed } = await Swal.fire({
      title: `
        <div class="idoc-swal-titleWrap">
          <div class="idoc-swal-titleIcon">📝</div>
          <div>
            <div class="idoc-swal-titleBig">แก้ไขข้อมูลสมาชิก</div>
            <div class="idoc-swal-subTitle">ปรับปรุงข้อมูล Username: @${escapeHtml(showUser)}</div>
          </div>
        </div>
      `,
      width: 800,
      showCancelButton: true,
      confirmButtonText: "บันทึกการแก้ไข",
      cancelButtonText: "ยกเลิก",
      buttonsStyling: false,
      customClass: SWAL_CLASS,
      html: `
        <div class="idoc-form">
          <div class="idoc-form-grid">
            <div class="idoc-readonly">
              <div class="idoc-readonlyLabel">Username</div>
              <div class="idoc-readonlyVal">@${escapeHtml(showUser)}</div>
            </div>

            <div class="idoc-readonly">
              <div class="idoc-readonlyLabel">Email Address</div>
              <div class="idoc-readonlyVal">${escapeHtml(u.email || "-")}</div>
            </div>

            <div>
              <label class="idoc-form-label">ชื่อจริง *</label>
              <input id="swal-firstName" class="idoc-form-input" value="${escapeHtml(u.firstName)}" placeholder="ชื่อจริง">
            </div>

            <div>
              <label class="idoc-form-label">นามสกุล *</label>
              <input id="swal-lastName" class="idoc-form-input" value="${escapeHtml(u.lastName)}" placeholder="นามสกุล">
            </div>

            <div>
              <label class="idoc-form-label">แผนก (Department) *</label>
              <select id="swal-deptId" class="idoc-form-input">
                ${deptOptionsHtml}
              </select>
            </div>

            <div>
              <label class="idoc-form-label">สิทธิ์การใช้งาน (Role) *</label>
              <select id="swal-roleId" class="idoc-form-input">
                ${roleOptionsHtml}
              </select>
            </div>
          </div>

          <div class="idoc-form-footer">
            <div class="idoc-form-footerHint">* ระบบจะสุ่มรหัสผ่านใหม่ให้ทันที</div>
            <button id="swal-resetpass" type="button" class="idoc-pill">
              <span class="idoc-pillIcon">🔑</span>
              รีเซ็ตรหัสผ่าน
            </button>
          </div>
        </div>
      `,
      didOpen: () => {
        bindSwalEnterToConfirm({ skipIfLoading: true });
        (document.getElementById("swal-firstName") as HTMLInputElement)?.focus();

        ["swal-firstName", "swal-lastName", "swal-deptId", "swal-roleId"].forEach((id) => {
          document.getElementById(id)?.addEventListener("keydown", (ev: any) => {
            if (ev?.key === "Enter") {
              ev.preventDefault();
              Swal.clickConfirm();
            }
          });
        });

        document.getElementById("swal-resetpass")?.addEventListener("click", async () => {
          Swal.close();
          await resetUserPassword(u);
        });
      },
      willClose: () => unbindSwalEnterToConfirm(),
      preConfirm: () => {
        const firstName = (document.getElementById("swal-firstName") as HTMLInputElement)?.value?.trim();
        const lastName = (document.getElementById("swal-lastName") as HTMLInputElement)?.value?.trim();
        const departmentId = Number((document.getElementById("swal-deptId") as HTMLSelectElement)?.value ?? 0);
        const roleId = Number((document.getElementById("swal-roleId") as HTMLSelectElement)?.value ?? 0);

        if (!firstName || !lastName || !departmentId || !roleId) {
          Swal.showValidationMessage("กรุณากรอกข้อมูลให้ครบนะจ๊ะ");
          return false;
        }

        return { firstName, lastName, departmentId, roleId };
      },
    } as any);

    if (!isConfirmed) return;
    await editUser(u, value);
  };

  /* =========================================================
    Delete user
  ========================================================= */
  const deleteUser = async (u: UserRow) => {
    if (!canManageUsers) return;

    const showName = u.username || u.email || `User#${u.id}`;
    const ok = await alertConfirm(
      `ต้องการลบผู้ใช้ "${showName}" หรือไม่?\nระบบจะลบสิทธิ์ไฟล์ + โฟลเดอร์ก่อน`
    );
    if (!ok) return;

    const deptId = Number(u.departmentId || 0);

    try {
      if (deptId) {
        alertLoading("กำลังลบสิทธิ์ไฟล์ + โฟลเดอร์...");
        await ensureDocsCache();
        await ensureFoldersCache();

        await revokeDocsForDepartment(u.id, deptId, "กำลังลบสิทธิ์ไฟล์...");
        await revokeFoldersForDepartment(u.id, deptId, "กำลังลบสิทธิ์โฟลเดอร์...");
      }

      alertLoading("กำลังลบผู้ใช้...");

      const res = await authFetch(`${API_CONFIG.BASE_URL}Users/delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: u.id }),
      });

      if (!res.ok) {
        const data = await safeJson(res);
        Swal.close();
        return alertError(data?.error || data?.message || "ลบผู้ใช้ล้มเหลว");
      }

      Swal.close();
      setUsers((prev) => prev.filter((x) => x.id !== u.id));
      await toastSuccess("ลบผู้ใช้สำเร็จ!", 1600);
    } catch (err) {
      console.error(err);
      Swal.close();
      alertError("ลบผู้ใช้ล้มเหลว");
    }
  };

  /* =========================================================
     Filter + Pagination
  ========================================================= */
  const searchLower = search.toLowerCase();

  const filtered = useMemo(() => {
    return users.filter((u) => {
      const fullName = `${u.firstName} ${u.lastName}`.trim();

      const matchSearch =
        (u.username || "").toLowerCase().includes(searchLower) ||
        fullName.toLowerCase().includes(searchLower) ||
        (u.email || "").toLowerCase().includes(searchLower);

      const matchDept = filterDept === "ทั้งหมด" ? true : u.departmentId === Number(filterDept);
      const matchRole = filterRole === "ทั้งหมด" ? true : u.roleName === filterRole;

      return matchSearch && matchDept && matchRole;
    });
  }, [users, searchLower, filterDept, filterRole]);

  useEffect(() => {
    setPage(1);
  }, [search, filterDept, filterRole, pageSize]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil((total || 1) / pageSize));
  const safePage = Math.min(page, totalPages);

  const startIndex = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = total === 0 ? 0 : Math.min(total, safePage * pageSize);

  const visible = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  /* =========================================================
     UI (Tokenized)
  ========================================================= */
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

      <main className="relative z-10 mx-auto flex w-full max-w-[1700px] flex-col gap-10">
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
                <div className="idoc-du-header__icon" aria-hidden>
                  <span className="text-xl">👤</span>
                </div>

                <div className="transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight idoc-du-title">
                    ผู้ใช้งาน (User Management)
                  </h1>

                  {me?.username ? (
                    <p className="text-xs sm:text-[13px] font-semibold idoc-du-subtitle">
                      ผู้ใช้: <b>{me.username}</b> | Role: <b>{me.roleName}</b>
                    </p>
                  ) : (
                    <p className="text-xs sm:text-[13px] font-semibold idoc-du-subtitle">
                      จัดการผู้ใช้งานในระบบ
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-5 h-[1px] w-full idoc-du-divider" />
          </header>

          {/* CONTENT */}
          <section className="p-6 sm:p-10 space-y-6 idoc-du-body">
            {/* FILTER BAR */}
            <div
              className="idoc-du-panel idoc-du-panel--filter idoc-du-warp-in"
              style={delay(160) as any}
            >
              <div className="idoc-du-panel__accent" />
              <div className="idoc-du-panel__glow" />

              <div className="p-4 sm:p-6 pl-5 sm:pl-7">
                <div className="flex flex-col lg:flex-row gap-2 sm:gap-3 lg:items-center">
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="ค้นหาผู้ใช้ (ชื่อ/อีเมล/username)..."
                    className="idoc-du-field idoc-du-input w-full lg:flex-1 min-w-0 sm:min-w-[240px]"
                  />

                  <div className="grid grid-cols-1 sm:flex sm:flex-row gap-2 sm:gap-3 sm:items-center w-full lg:w-auto">
                    <select
                      value={filterDept}
                      onChange={(e) => setFilterDept(e.target.value)}
                      className="idoc-du-field idoc-du-select w-full sm:w-auto"
                    >
                      <option value="ทั้งหมด">แผนก: ทั้งหมด</option>
                      {departments.map((d) => (
                        <option key={d.departmentId} value={String(d.departmentId)}>
                          แผนก: {d.departmentName}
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

                    {canManageUsers ? (
                      <button
                        onClick={openAddUserForm}
                        className="idoc-du-btn idoc-du-btn--primary w-full sm:w-auto"
                      >
                        + เพิ่มผู้ใช้
                      </button>
                    ) : (
                      <div className="sm:ml-auto text-sm idoc-du-muted-text">
                        * เฉพาะ Admin เท่านั้นที่จัดการผู้ใช้ได้
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex justify-end">
                  <span className="idoc-du-linkpill">
                    รวม: <span className="idoc-du-linkpill__count">{isLoading ? "..." : filtered.length}</span> ผู้ใช้
                  </span>
                </div>
              </div>
            </div>

            {/* TABLE */}
            <div
              className="idoc-du-panel idoc-du-panel--table idoc-du-warp-in"
              style={delay(240) as any}
            >
              <div className="idoc-du-panel__accent" />
              <div className="idoc-du-panel__glow" />

              {/* MOBILE (ใช้การ์ดเหมือนธีม DU) */}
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
                    {visible.map((u) => (
                      <div key={u.id} className="idoc-du-mcard">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="text-[14px] font-extrabold idoc-du-text truncate">
                              {u.firstName} {u.lastName}
                            </div>

                            <div className="mt-1 text-[11px] idoc-du-muted-text truncate">
                              @{u.username || "-"} • {u.email || "-"}
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              <span className="inline-block origin-left scale-[0.88]">
                                <DepartmentBadge deptName={u.departmentName || "-"} />
                              </span>
                              <span className="inline-block origin-left scale-[0.88]">
                                <RoleBadge roleName={u.roleName || "-"} />
                              </span>
                            </div>
                          </div>

                          <div className="shrink-0 pt-0.5">
                            {canManageUsers ? (
                              <ActionMenu
                                onEdit={() => openEditUserForm(u)}
                                onDelete={() => deleteUser(u)}
                              />
                            ) : (
                              <span className="idoc-du-dash">-</span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* DESKTOP */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="idoc-du-table min-w-[900px] w-full text-sm">
                  <thead className="idoc-du-thead">
                    <tr>
                      <th className="idoc-du-th">Email</th>
                      <th className="idoc-du-th">Username</th>
                      <th className="idoc-du-th">ชื่อ</th>
                      <th className="idoc-du-th">แผนก</th>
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
                      visible.map((u) => (
                        <tr key={u.id} className="idoc-du-tr">
                          <td className="idoc-du-td idoc-du-text font-semibold">{u.email || "-"}</td>
                          <td className="idoc-du-td idoc-du-text font-semibold">{u.username || "-"}</td>
                          <td className="idoc-du-td idoc-du-text font-semibold">
                            {u.firstName} {u.lastName}
                          </td>
                          <td className="idoc-du-td">
                            <DepartmentBadge deptName={u.departmentName || "-"} />
                          </td>
                          <td className="idoc-du-td">
                            <RoleBadge roleName={u.roleName || "-"} />
                          </td>
                          <td className="idoc-du-td idoc-du-td--right">
                            {canManageUsers ? (
                              <ActionMenu
                                onEdit={() => openEditUserForm(u)}
                                onDelete={() => deleteUser(u)}
                              />
                            ) : (
                              <span className="idoc-du-dash">-</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* PAGINATION BAR */}
              <div className="px-5 py-4 border-t idoc-du-divider flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3 sm:gap-4 text-xs sm:text-[13px]">
                <div className="flex items-center gap-2">
                  <span className="font-semibold idoc-du-muted-text">Rows per page:</span>
                  <select
                    className="idoc-du-field idoc-du-select"
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                  </select>
                </div>

                <div className="sm:ml-auto flex flex-wrap items-center gap-3 sm:gap-4 justify-between sm:justify-end">
                  <span className="font-semibold idoc-du-muted-text">
                    {total === 0 ? "0–0 of 0" : `${startIndex}–${endIndex} of ${total}`}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      className="idoc-du-btn idoc-du-btn--ghost"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={safePage <= 1}
                      title="ก่อนหน้า"
                    >
                      {"<"}
                    </button>

                    <div className="idoc-du-linkpill">
                      {safePage} / <span className="idoc-du-linkpill__count">{totalPages}</span>
                    </div>

                    <button
                      className="idoc-du-btn idoc-du-btn--ghost"
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={safePage >= totalPages}
                      title="ถัดไป"
                    >
                      {">"}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <footer className="text-center pt-4 opacity-80 idoc-du-warp-in" style={delay(420)}>
              <p className="idoc-du-footer">GEMs I-DOC • User Management</p>
            </footer>
          </section>
        </div>
      </main>
    </div>
  );
}
