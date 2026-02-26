// MyDocumentsPage.tsx
"use client";
/*================= เอกสารของฉัน (Optimized Full Version) ===================*/

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useDeferredValue, // ✅ Optimization 1: ช่วยให้พิมพ์ Search แล้วไม่กระตุก
  useTransition,
  type Dispatch,
  type SetStateAction,
  type MutableRefObject,
} from "react";

import Swal from "sweetalert2";

import { authFetch } from "@/lib/authFetch";
import { API_CONFIG } from "@/api_config";

import { DepartmentBadge } from "../../components/department/DepartmentBadge";
import {
  FileIcon,
  FilterBar,
  UploadButton,
  DocumentTable,
} from "@/app/components/documents";

import FolderToolbar from "../../components/folders/FolderToolbar";
import FolderGrid from "../../components/folders/FolderGrid";

import {
  RowActionsCell,
  ActionRow,
} from "@/app/components/documents/RowActionsCell";

/* =========================
   Types
========================= */
interface ApiDocument {
  documentId: number;
  title: string;
  description?: string | null;
  filePath: string;
  fileType?: string | null;

  uploadedBy: number;
  uploadedByUsername: string;

  departmentId: number | null;
  departmentName?: string | null;

  createdAt?: string | null;
  currentVersionNo?: number | null;
  folderId?: number | null;
  status?: string | null;
}

interface ApiAuditLog {
  logId: number;
  userId: number | null;
  username: string | null;
  documentId: number | null;
  documentTitle: string | null;
  actionType: string;
  timestamp: string | null;
  details: string | null;
}

interface DepartmentFromApi {
  departmentId: number;
  departmentName: string;
}

interface FolderFromApi {
  folderId: number;
  folderName: string;
  parentFolderId?: number | null;

  // ✅ alias กันโค้ดเก่าพัง
  parentId?: number | null;

  departmentId?: number | null;
  ownerUserId?: number | null;
  ownerId?: number | null;
  fullPath?: string | null;
}

// export interface FolderFromApi {
//   folderId: number;
//   folderName: string;
//   parentId?: number | null;
//   fullPath?: string | null;
//   departmentId?: number | null;
//   ownerId?: number | null;
// }

interface ApiUserDepartmentRow {
  userId: number;
  departmentId: number;
  isPrimary?: boolean;
  accessLevel?: string | null;
}

type DocStatus = "Draft" | "Pending" | "Approved" | "Rejected";
type AccessLevel = "view" | "edit" | "share";

interface TableRow extends ActionRow {
  ownerId?: number | null;
  date: string;
  createdAt: string | null;
  createdAtMs?: number | null;

  department: string;
  departmentId: number;

  fileType: string;
  description: string;
  status: DocStatus;

  folderId?: number | null;
  currentVersionNo?: number | null;
}

interface SharedRow extends TableRow {
  accessLevel: AccessLevel;
  ownerName?: string;
}

/* =========================
   Helpers
========================= */
const CSS = {
  brand: "var(--idoc-brand)",
  brandHover: "var(--idoc-brand-hover)",
  danger: "var(--idoc-danger)",
  warning: "var(--idoc-warning)",
  btnMuted: "var(--idoc-btn-muted)",

  text: "var(--idoc-text)",
  text2: "var(--idoc-text-2)",
  muted2: "var(--idoc-muted-2)",
  muted3: "var(--idoc-muted-3)",
  muted4: "var(--idoc-muted-4)",

  border: "var(--idoc-border)",
  border2: "var(--idoc-border-2)",
};
const SWAL_THEME = {
  customClass: {
    popup: "swal-theme-docs",
    confirmButton: "idoc-swal-confirm",
    cancelButton: "idoc-swal-cancel",
  },
  confirmButtonColor: CSS.brand,
  cancelButtonColor: CSS.btnMuted,
};

const fetchNoThrowNoStore = async (url: string, init?: RequestInit) => {
  const token =
    (typeof window !== "undefined" &&
      (localStorage.getItem("token") || localStorage.getItem("Token"))) ||
    "";

  if (token) {
    return fetch(url, {
      ...(init ?? {}),
      cache: "no-store",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...(init?.headers ?? {}),
      },
    });
  }

  return authFetch(url, { ...(init ?? {}), cache: "no-store" });
};

const SYSTEM_OWNER_USER_ID =
  Number(process.env.NEXT_PUBLIC_SYSTEM_OWNER_USER_ID ?? "1") || 1;

function isCentralFolder(depIdRaw: any, ownerIdRaw: any) {
  const depId = depIdRaw == null ? 0 : Number(depIdRaw) || 0;
  const ownerId =
    ownerIdRaw == null || ownerIdRaw === "" ? null : Number(ownerIdRaw);

  // Central = ไม่ผูกแผนก (0/null) + owner เป็น null (ตาม ToDto) หรือเป็น SYSTEM_OWNER_USER_ID (กรณีส่งมาแบบเดิม)
  return depId <= 0 && (ownerId == null || ownerId === SYSTEM_OWNER_USER_ID);
}

const escapeHtml = (s: string) =>
  (s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const normalizeStatus = (s: any): DocStatus => {
  const v = String(s ?? "")
    .trim()
    .toLowerCase();
  if (v === "approved") return "Approved";
  if (v === "rejected") return "Rejected";
  if (v === "pending") return "Pending";
  return "Draft";
};

const normalizeAccess = (v: any): AccessLevel => {
  const s = String(v ?? "").toLowerCase();
  if (s === "edit" || s === "write") return "edit";
  if (s === "share" || s === "owner") return "share";
  return "view";
};

function readLS(...keys: string[]) {
  if (typeof window === "undefined") return "";
  for (const k of keys) {
    const v = window.localStorage.getItem(k);
    if (v != null && String(v).trim() !== "") return String(v).trim();
  }
  return "";
}

function pickNumber(v: any, fallback: number | null = null) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return n;
}

function isAdminNow() {
  const roleId = readLS("roleId", "RoleId", "roleID", "RoleID");
  const roleName = readLS("roleName", "RoleName", "role", "Role").toLowerCase();
  return roleId === "1" || roleName.includes("admin");
}

function isManagerNow() {
  const roleId = readLS("roleId", "RoleId", "roleID", "RoleID");
  const roleName = readLS("roleName", "RoleName", "role", "Role").toLowerCase();
  return (
    roleId === "2" ||
    roleName.includes("manager") ||
    roleName.includes("หัวหน้า")
  );
}

function canSeeCentralFoldersNow() {
  return isAdminNow() || isManagerNow();
}

function mapUserDeptRow(r: any): ApiUserDepartmentRow | null {
  // ✅ departmentId บาง API อาจอยู่ nested เช่น r.department.departmentId
  const departmentId = pickNumber(
    r?.departmentId ??
      r?.DepartmentId ??
      r?.department_id ??
      r?.DEPARTMENT_ID ??
      r?.department?.departmentId ??
      r?.department?.DepartmentId ??
      r?.Department?.departmentId ??
      r?.Department?.DepartmentId,
    null,
  );

  // ✅ userId บาง API อาจอยู่ nested เช่น r.user.userId
  const userId = pickNumber(
    r?.userId ??
      r?.UserId ??
      r?.user_id ??
      r?.USER_ID ??
      r?.user?.userId ??
      r?.user?.UserId ??
      r?.User?.userId ??
      r?.User?.UserId,
    null,
  );

  if (!departmentId || departmentId <= 0) return null;

  const isPrimaryRaw =
    r?.isPrimary ??
    r?.IsPrimary ??
    r?.is_primary ??
    r?.IS_PRIMARY ??
    r?.primary ??
    r?.Primary;

  const accessLevelRaw =
    r?.accessLevel ??
    r?.AccessLevel ??
    r?.access_level ??
    r?.ACCESS_LEVEL ??
    null;

  return {
    userId: userId ?? 0, // 0 = ไม่รู้ userId (ถือว่าเป็นของเรา)
    departmentId: Number(departmentId),
    isPrimary: Boolean(isPrimaryRaw),
    accessLevel: accessLevelRaw != null ? String(accessLevelRaw) : null,
  };
}

function resolveAllowedDeptIds(
  userDeptRaw: any,
  myUserId: number,
  primaryDeptIdLS: number | null,
) {
  const rows = Array.isArray(userDeptRaw) ? userDeptRaw : [];
  const set = new Set<number>();

  for (const r of rows) {
    const m = mapUserDeptRow(r);
    if (!m) continue;

    // ✅ ถ้า row มี userId ให้ match
    // ✅ ถ้า row ไม่มี userId (m.userId=0) ให้ถือว่าเป็นของเรา
    if (m.userId && Number(m.userId) !== Number(myUserId)) continue;

    if (m.departmentId > 0) set.add(Number(m.departmentId));
  }

  if (primaryDeptIdLS && primaryDeptIdLS > 0) set.add(Number(primaryDeptIdLS));
  return Array.from(set);
}

function getAllowedDeptSnapshot(ref: MutableRefObject<number[]>) {
  const ids = ref.current || [];
  if (ids.length > 0) return ids;

  const primaryDeptIdLS = pickNumber(
    readLS("departmentId", "DepartmentId"),
    null,
  );
  return primaryDeptIdLS && primaryDeptIdLS > 0 ? [primaryDeptIdLS] : [];
}

function joinUrl(base: string, path: string) {
  const b = String(base ?? "");
  const p = String(path ?? "");
  if (!b) return p;
  if (!p) return b;
  if (b.endsWith("/")) return b + p.replace(/^\//, "");
  return b + (p.startsWith("/") ? p : `/${p}`);
}

async function readTextSafe(res: Response) {
  return await res.text().catch(() => "");
}
function looksLikeScopeMismatch(bodyText: string) {
  const t = String(bodyText ?? "").toLowerCase();
  return (
    t.includes("scope") ||
    t.includes("department") ||
    t.includes("owner") ||
    t.includes("cross") ||
    t.includes("mismatch") ||
    t.includes("not match") ||
    t.includes("คนละแผนก") ||
    t.includes("ข้ามแผนก") ||
    t.includes("คนละเจ้าของ") ||
    t.includes("ย้ายไม่ได้")
  );
}

async function showScopeMismatchSwal(
  bodyText?: string,
  context: "document" | "folder" = "document",
) {
  let msg =
    context === "folder"
      ? "โฟลเดอร์อยู่ต่างแผนกกัน ไม่สามารถย้ายได้"
      : "อยู่คนละแผนก/คนละเจ้าของ จึงไม่สามารถย้ายได้";

  const raw = String(bodyText ?? "").trim();

  if (raw) {
    try {
      const j = JSON.parse(raw);
      msg = j?.message ?? j?.Message ?? j?.error ?? j?.Error ?? msg;
    } catch {
      if (looksLikeScopeMismatch(raw)) {
        msg =
          context === "folder"
            ? "โฟลเดอร์อยู่ต่างแผนกกัน ไม่สามารถย้ายได้"
            : "อยู่คนละแผนก/คนละเจ้าของ จึงไม่สามารถย้ายได้";
      }
    }
  }

  await Swal.fire({
    icon: "warning",
    title: context === "folder" ? "ย้ายโฟลเดอร์ไม่ได้" : "ย้ายไม่ได้",
    text: msg,
    confirmButtonText: "เข้าใจแล้ว",
    confirmButtonColor: CSS.brand,
  });
}

function looksLikeDuplicate(bodyText: string) {
  const t = String(bodyText ?? "").toLowerCase();
  return (
    t.includes("duplicate") ||
    t.includes("dup") ||
    t.includes("ซ้ำ") ||
    t.includes("duplicatefilename") ||
    t.includes("duplicate_name") ||
    t.includes("duplicate-name") ||
    t.includes("duplicatename")
  );
}
async function showDuplicateNameSwal(bodyText?: string) {
  let msg = "ชื่อไฟล์/ชื่อเอกสารซ้ำในโฟลเดอร์นี้";
  const raw = String(bodyText ?? "").trim();
  if (raw) {
    try {
      const j = JSON.parse(raw);
      msg = j?.message ?? j?.Message ?? j?.error ?? j?.Error ?? j?.code ?? msg;
    } catch {
      if (looksLikeDuplicate(raw)) msg = "ชื่อไฟล์/ชื่อเอกสารซ้ำในโฟลเดอร์นี้";
    }
  }
  await Swal.fire({
    icon: "warning",
    title: "ชื่อซ้ำ",
    text: msg,
    confirmButtonText: "เข้าใจแล้ว",
    confirmButtonColor: CSS.brand,
  });
}

export default function MyDocumentsPage() {
  const [search, setSearch] = useState("");
  // ✅ Optimization 2: ใช้ useDeferredValue สำหรับ Search
  const deferredSearch = useDeferredValue(search);

  const [myName, setMyName] = useState("ผู้ใช้งาน");
  const [myEmail, setMyEmail] = useState("");

  const [status, setStatus] = useState("ทั้งหมด");
  const [department, setDepartment] = useState("ทั้งหมด");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [quick, setQuick] = useState("ทั้งหมด");

  const [myDocs, setMyDocs] = useState<TableRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [pageSize, setPageSize] = useState(10);

  const [folderDocs, setFolderDocs] = useState<ApiDocument[]>([]);

  const [currentFolderId, setCurrentFolderId] = useState<number | null>(null); // null = หน้าแรก
  const [allFolders, setAllFolders] = useState<FolderFromApi[]>([]); // โฟลเดอร์ที่ "อนุญาตให้เห็น" แล้วเท่านั้น
  const [departments, setDepartments] = useState<DepartmentFromApi[]>([]);
  const [folderMap, setFolderMap] = useState<Record<number, string>>({});
  // ✅ Controls สำหรับโฟลเดอร์เยอะ (NEW)
  const [folderSearchText, setFolderSearchText] = useState("");
  const deferredFolderSearchText = useDeferredValue(folderSearchText);

  const [folderScopeFilter, setFolderScopeFilter] = useState<
    "ALL" | "DEPT" | "CENTRAL" | "MY" | "SHARED"
  >("ALL");

  const [folderHideEmpty, setFolderHideEmpty] = useState(false);

  const [folderLayout, setFolderLayout] = useState<"grid" | "row">("grid");

  // กัน Swal เด้งซ้อนหลายอัน
  const scopeSwalLockRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      try {
        const r: any = event.reason;

        const status = Number(r?.status ?? r?.info?.status ?? 0);
        const url = String(r?.url ?? r?.info?.url ?? "");
        const message = String(r?.message ?? "");
        const body =
          typeof r?.body === "string"
            ? r.body
            : r?.info?.body != null
              ? JSON.stringify(r.info.body)
              : "";

        const combined = `${message} ${body}`.trim();

        // ✅ ดักเฉพาะ "ย้ายโฟลเดอร์" แล้วต่างแผนก
        const isFolderMove =
          url.includes("/api/documentfolders/") && url.includes("/move");
        const isDeptMismatch =
          combined.toLowerCase().includes("department mismatch") ||
          looksLikeScopeMismatch(combined);

        if (isFolderMove && status === 400 && isDeptMismatch) {
          // กันหน้าแดง/Runtime error overlay (dev)
          event.preventDefault();

          if (scopeSwalLockRef.current) return;
          scopeSwalLockRef.current = true;

          void showScopeMismatchSwal(body || message, "folder").finally(() => {
            scopeSwalLockRef.current = false;
          });
        }
      } catch {
        // ไม่ต้องทำอะไร
      }
    };

    window.addEventListener("unhandledrejection", onUnhandledRejection);
    return () =>
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
  }, []);

  // ✅ แผนกที่ user “มีสิทธิ์เห็น” (primary + secondary)
  const [allowedDeptIds, setAllowedDeptIds] = useState<number[]>([]);
  const allowedDeptIdsRef = useRef<number[]>([]);
  useEffect(() => {
    allowedDeptIdsRef.current = allowedDeptIds;
  }, [allowedDeptIds]);

  // ✅ ให้โทน/วิธีใช้เหมือน manual page
  useEffect(() => {
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, []);

  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  // ✅ Optimization 3: Memoize isAdmin
  const isAdmin = useMemo(() => {
    if (typeof window === "undefined") return false;
    return isAdminNow();
  }, []);

  // ✅ รวมสิทธิ์ “สร้างโฟลเดอร์” ให้ Admin/Manager/User (ตามที่ขอ)
  const canCreateFolder = useMemo(() => {
    if (typeof window === "undefined") return false;

    const roleId = readLS("roleId", "RoleId", "roleID", "RoleID");
    const roleName = readLS(
      "roleName",
      "RoleName",
      "role",
      "Role",
    ).toLowerCase();

    // Admin
    if (roleId === "1" || roleName.includes("admin")) return true;

    // Manager
    if (
      roleId === "2" ||
      roleName.includes("manager") ||
      roleName.includes("หัวหน้า")
    )
      return true;

    // User
    if (
      roleId === "3" ||
      roleName.includes("user") ||
      roleName.includes("พนักงาน")
    )
      return true;

    // fallback: มี token ก็ให้สร้างได้ (กัน role ไม่ชัวร์)
    return !!readLS("token");
  }, []);

  const myUserIdLS = useMemo(() => {
    const uid = pickNumber(readLS("userId", "UserId"), 0) ?? 0;
    return Number(uid) || 0;
  }, []);

  // ✅ PATCH: ใช้ fetch ที่ไม่ throw (กัน 404 แล้วหน้าแดง)
  const apiFetchNoStore = useCallback(
    (url: string, init?: RequestInit) =>
      fetchNoThrowNoStore(url, { ...(init ?? {}), cache: "no-store" }),
    [],
  );
  const authFetchNoStore = apiFetchNoStore; // ✅ ทำให้ของเดิมไม่พัง

  const formatDate = useCallback((iso?: string | null): string => {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const dd = d.getDate().toString().padStart(2, "0");
    const mm = (d.getMonth() + 1).toString().padStart(2, "0");
    const yyyy = d.getFullYear().toString();
    return `${dd}/${mm}/${yyyy}`;
  }, []);

  const parseInputDate = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day, 0, 0, 0, 0);
  };

  /* =========================
      Folder helpers
  ========================= */

  function allowFolderByClient(
    f: FolderFromApi,
    allowSet: Set<number>,
    myUserId: number,
  ) {
    const depId = f.departmentId == null ? 0 : Number(f.departmentId) || 0;

    const ownerRaw = f.ownerUserId ?? f.ownerId; // ✅ เก็บ null ไว้
    const ownerId = ownerRaw == null ? null : Number(ownerRaw);

    // depId<=0 => personal / central / shared
    if (depId <= 0) {
      // ของฉัน (personal)
      if (ownerId != null && ownerId === myUserId) return true;

      // ส่วนกลาง
      if (isCentralFolder(depId, ownerId)) return canSeeCentralFoldersNow();

      // shared/personal ของคนอื่นที่ backend ส่งมาแล้ว
      return true;
    }

    // depId>0 => โฟลเดอร์แผนก
    if (isAdminNow() || isManagerNow()) return true;

    // กัน allowSet ว่างแล้วฆ่าโฟลเดอร์ทิ้ง (แต่ backend ก็กรองมาแล้ว)
    if (allowSet.size === 0) return true;

    return allowSet.has(depId);
  }

  // function allowFolderByClient(
  //   f: FolderFromApi,
  //   allowSet: Set<number>,
  //   myUserId: number,
  // ) {
  //   const depId = Number(f.departmentId ?? 0) || 0;
  //   const ownerId = Number(f.ownerId ?? 0) || 0;

  //   // depId=0 => อาจเป็น personal / shared / central
  //   if (depId === 0) {
  //     // ของฉัน
  //     if (ownerId === myUserId) return true;

  //     // ส่วนกลาง
  //     if (isCentralFolder(depId, ownerId)) return canSeeCentralFoldersNow();

  //     // ✅ ownerId หาย/เป็น 0 => ซ่อนก่อน ยกเว้น Admin/Manager
  //     if (!ownerId) return canSeeCentralFoldersNow();

  //     // shared/personal ของคนอื่นที่ backend ส่งมาแล้ว (แปลว่ามีสิทธิ์)
  //     return true;
  //   }

  // depId>0 => โฟลเดอร์แผนก
  //   if (isAdminNow()) return true;
  //   if (allowSet.size === 0) return false;
  //   return allowSet.has(depId);
  // }

  function getFolderById(fid: number | null | undefined) {
    if (!fid || fid <= 0) return null;
    return allFolders.find((x) => Number(x.folderId) === Number(fid)) ?? null;
  }

  function getFolderScope(fid: number | null | undefined, myUserId: number) {
    const f = getFolderById(fid);
    if (!f) return { found: false as const };

    const depId = f.departmentId == null ? 0 : Number(f.departmentId) || 0;

    const ownerRaw = f.ownerUserId ?? f.ownerId; // ✅ เก็บ null
    const ownerId = ownerRaw == null ? null : Number(ownerRaw);

    const isCentral = isCentralFolder(depId, ownerId);
    const isMinePersonal =
      depId <= 0 && ownerId != null && ownerId === myUserId;

    return { found: true as const, depId, ownerId, isCentral, isMinePersonal };
  }

  function getFolderDeptId(fid: number | null | undefined): number | null {
    const f = getFolderById(fid);
    if (!f) return null;

    const depId = Number(f.departmentId ?? 0) || 0;

    // ✅ คืนค่าเฉพาะโฟลเดอร์แผนกจริงเท่านั้น (>0)
    return depId > 0 ? depId : null;
  }

  /* =========================
      FolderCounts (นับ “มองเห็นได้จริง” ต่อโฟลเดอร์)
      ✅ ใช้ key เพื่อสั่งรีเฟรชนับใหม่หลัง upload/move/delete แม้ visibleFolders ไม่เปลี่ยน
  ========================= */
  const [folderCounts, setFolderCounts] = useState<Record<number, number>>({});
  const folderCountsCacheRef = useRef<Record<number, number>>({});
  const [folderCountsKey, setFolderCountsKey] = useState(0);

  const refreshFolderCounts = useCallback(() => {
    folderCountsCacheRef.current = {};
    setFolderCounts({});
    setFolderCountsKey((k) => k + 1);
  }, []);

  /* =========================
      Folders: reload (ให้ Toolbar/Grid เรียก)
      ✅ filter ตาม allowedDeptIds (primary+secondary)
      ✅ โฟลเดอร์ส่วนกลาง (dept null/0) เห็นเฉพาะ Admin/Manager
  ========================= */
  const reloadFolders = useCallback(async () => {
    try {
      const res = await apiFetchNoStore(
        `${API_CONFIG.Folder_API_URL}?format=flat`,
      );

      if (!res.ok) {
        setAllFolders([]);
        setFolderMap({});
        setCurrentFolderId(null);
        refreshFolderCounts();
        return;
      }

      const raw: any[] = await res.json().catch(() => []);
      const list = Array.isArray(raw) ? raw : [];

      const mapped: FolderFromApi[] = list.map((f: any) => {
        const pid =
          f.parentFolderId ??
          f.ParentFolderId ??
          f.parentId ??
          f.ParentId ??
          null;

        const owner =
          f.ownerUserId ??
          f.OwnerUserId ??
          f.ownerUserID ??
          f.OwnerUserID ??
          f.ownerId ??
          f.OwnerId ??
          null;

        return {
          folderId: f.folderId ?? f.FolderId,
          folderName: f.folderName ?? f.FolderName,

          // ✅ ใส่ทั้งสองชื่อ
          parentFolderId: pid,
          parentId: pid,

          fullPath: f.fullPath ?? f.FullPath,
          departmentId: f.departmentId ?? f.DepartmentId ?? null,

          // ✅ ใส่ทั้งสองชื่อ
          ownerUserId: owner,
          ownerId: owner,
        };
      });

      const allowIds = getAllowedDeptSnapshot(allowedDeptIdsRef);
      const allowSet = new Set<number>(allowIds);

      const filtered = mapped.filter((f) =>
        allowFolderByClient(f, allowSet, myUserIdLS),
      );

      setAllFolders(filtered);

      const m: Record<number, string> = {};
      filtered.forEach((f) => {
        m[Number(f.folderId)] = String(f.fullPath || f.folderName);
      });
      setFolderMap(m);

      setCurrentFolderId((prev) => {
        if (prev == null) return prev;
        const exists = filtered.some(
          (x) => Number(x.folderId) === Number(prev),
        );
        return exists ? prev : null;
      });

      // ✅ โฟลเดอร์เปลี่ยนแล้ว รีเฟรชนับใหม่
      refreshFolderCounts();
    } catch (e) {
      setAllFolders([]);
      setFolderMap({});
      setCurrentFolderId(null);
      refreshFolderCounts();
    }
  }, [apiFetchNoStore, myUserIdLS, refreshFolderCounts]);

  // ✅ PATCH: กัน 404/throw ไม่ให้เด้ง overlay
  const loadDocsForFolder = useCallback(
    async (folderId: number | null, search?: string) => {
      try {
        if (!folderId) {
          setFolderDocs([]);
          return;
        }

        const qs = new URLSearchParams();
        qs.set("folderId", String(folderId));
        if (search) qs.set("search", search);

        const res = await apiFetchNoStore(
          `${API_CONFIG.Document_API_URL}?${qs.toString()}`,
        );

        if (!res.ok) {
          // ไม่ต้อง console.error ให้รก (ถ้าต้องการค่อยเปิด)
          setFolderDocs([]);
          return;
        }

        const data = await res.json().catch(() => []);
        setFolderDocs(Array.isArray(data) ? data : []);
      } catch {
        setFolderDocs([]);
      }
    },
    [apiFetchNoStore],
  );

  // กัน folderDocs ค้างตอนกลับ root
  useEffect(() => {
    if (currentFolderId == null) setFolderDocs([]);
  }, [currentFolderId]);

  const visibleFolders = useMemo(() => {
    return allFolders.filter((f) => {
      const pid = (f.parentFolderId ?? f.parentId ?? null) as any;
      if (currentFolderId === null) return pid == null || pid === 0;
      return pid === currentFolderId;
    });
  }, [allFolders, currentFolderId]);

  const breadcrumbs = useMemo(() => {
    if (currentFolderId === null) return [];

    const path: FolderFromApi[] = [];
    let curr = allFolders.find(
      (f) => Number(f.folderId) === Number(currentFolderId),
    );

    while (curr) {
      path.unshift(curr);
      const pid = (curr.parentFolderId ?? curr.parentId ?? null) as any;
      if (pid == null || pid === 0) break;
      curr = allFolders.find((f) => Number(f.folderId) === Number(pid));
    }
    return path;
  }, [allFolders, currentFolderId]);

  // const visibleFolders = useMemo(() => {
  //   return allFolders.filter((f) => {
  //     const pid = f.parentId ?? null;
  //     if (currentFolderId === null) return pid == null || pid === 0; // หน้าแรก
  //     return pid === currentFolderId;
  //   });
  // }, [allFolders, currentFolderId]);

  // const breadcrumbs = useMemo(() => {
  //   if (currentFolderId === null) return [];

  //   const path: FolderFromApi[] = [];
  //   let curr = allFolders.find((f) => f.folderId === currentFolderId);

  //   while (curr) {
  //     path.unshift(curr);
  //     const pid = curr.parentId ?? null;
  //     if (pid == null || pid === 0) break;
  //     curr = allFolders.find((f) => f.folderId === pid);
  //   }
  //   return path;
  // }, [allFolders, currentFolderId]);

  /* =========================
      Latest audit log per document
  ========================= */
  const [latestAuditMap, setLatestAuditMap] = useState<
    Record<number, ApiAuditLog>
  >({});
  const [latestAuditLoading, setLatestAuditLoading] = useState(false);

  const formatDateTime = useCallback((iso?: string | null): string => {
    if (!iso) return "-";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "-";
    return d.toLocaleString("th-TH");
  }, []);

  const folderRows: TableRow[] = useMemo(() => {
    return (Array.isArray(folderDocs) ? folderDocs : []).map((d) => ({
      id: Number(d.documentId),
      name: String(d.title ?? ""),
      filePath: String(d.filePath ?? ""),
      ownerId: Number(d.uploadedBy ?? 0) || null,
      createdAtMs: d.createdAt ? new Date(d.createdAt).getTime() : null,

      date: formatDate(d.createdAt),
      createdAt: d.createdAt ?? null,

      department: String(d.departmentName ?? "-"),
      departmentId: Number(d.departmentId ?? 0),

      fileType: String(d.fileType ?? "-"),
      description: String(d.description ?? "-"),
      status: normalizeStatus(d.status),

      folderId:
        d.folderId && Number(d.folderId) > 0 ? Number(d.folderId) : null,

      currentVersionNo:
        d.currentVersionNo != null ? Number(d.currentVersionNo) : null,
    }));
  }, [folderDocs, formatDate]);

  const docsSource = currentFolderId ? folderRows : myDocs;

  const actionBadgeClass = (action?: string | null) => {
    const v = String(action ?? "")
      .trim()
      .toLowerCase();
    if (v === "approved") return "bg-green-100 text-green-700";
    if (v === "rejected") return "bg-red-100 text-red-700";
    if (v === "pending") return "bg-yellow-100 text-yellow-700";
    if (v === "draft") return "bg-gray-100 text-gray-700";
    if (v === "updated") return "bg-blue-100 text-blue-700";
    if (v === "deleted") return "bg-gray-200 text-gray-700";
    return "bg-slate-100 text-slate-700";
  };

  const refreshLatestAudit = useCallback(
    async (take = 2000) => {
      try {
        setLatestAuditLoading(true);
        const url = `${API_CONFIG.BASE_URL}AuditLogs/latest-per-document?take=${take}`;
        const res = await apiFetchNoStore(url);

        if (!res.ok) {
          setLatestAuditMap({});
          return;
        }

        const logs: ApiAuditLog[] = await res.json().catch(() => []);
        const map: Record<number, ApiAuditLog> = {};
        (Array.isArray(logs) ? logs : []).forEach((l) => {
          if (l?.documentId != null) map[Number(l.documentId)] = l;
        });

        setLatestAuditMap(map);
      } catch {
        setLatestAuditMap({});
      } finally {
        setLatestAuditLoading(false);
      }
    },
    [apiFetchNoStore],
  );

  /* =========================
      Shared docs
      ✅ endpoint เดียวตาม Swagger: GET /api/documentpermissions/my/documents
  ========================= */
  const [sharedDocs, setSharedDocs] = useState<SharedRow[]>([]);
  const [sharedLoading, setSharedLoading] = useState(false);
  const [sharedSearch, setSharedSearch] = useState("");
  // ✅ Optimization 4: Shared Search
  const deferredSharedSearch = useDeferredValue(sharedSearch);
  const [sharedAccess, setSharedAccess] = useState<"ทั้งหมด" | AccessLevel>(
    "ทั้งหมด",
  );
  const [sharedPageSize, setSharedPageSize] = useState(10);
  const [sharedFeatureAvailable, setSharedFeatureAvailable] = useState(true);

  /* =========================
      Load my docs + user depts + depts + folders + shared docs
  ========================= */
  const deptMapObj = useMemo(() => {
    const m: Record<number, string> = {};
    if (departments) {
      departments.forEach((d) => {
        m[d.departmentId] = d.departmentName;
      });
    }
    return m;
  }, [departments]);

  useEffect(() => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("token") : null;
    const userIdStr =
      typeof window !== "undefined" ? localStorage.getItem("userId") : null;
    const emailStr =
      typeof window !== "undefined" ? localStorage.getItem("email") : null;

    const depIdStr =
      typeof window !== "undefined"
        ? localStorage.getItem("departmentId")
        : null;

    if (emailStr) setMyEmail(emailStr);

    if (!token || !userIdStr) {
      console.warn("❗ ไม่มี token หรือ userId ใน localStorage");
      return;
    }

    const userId = Number(userIdStr);
    const primaryDeptIdLS = depIdStr ? Number(depIdStr) : null;

    const fetchData = async () => {
      try {
        setLoading(true);

        const docsUrl = `${API_CONFIG.Document_API_URL}user/${userId}`;
        const userDeptUrl = `${API_CONFIG.BASE_URL}UserDepartments`; // ✅ ตาม Swagger
        const deptUrl = `${API_CONFIG.BASE_URL}Departments`;
        const folderUrl = `${API_CONFIG.Folder_API_URL}?format=flat`;

        const headers = {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        };

        // ✅ ใส่ cache: "no-store" กัน stale
        const [docRes, userDeptRes, deptRes, folderRes] = await Promise.all([
          fetch(docsUrl, { method: "GET", headers, cache: "no-store" }),
          fetch(userDeptUrl, { method: "GET", headers, cache: "no-store" }),
          fetch(deptUrl, { method: "GET", headers, cache: "no-store" }),
          fetch(folderUrl, { method: "GET", headers, cache: "no-store" }),
        ]);

        // ---- UserDepartments (สำคัญสุด) ----
        // ---- UserDepartments (สำคัญสุด) ----
        let allowIds: number[] = [];

        // ✅ 1) ลองอ่านจาก endpoint หลักก่อน
        let userDeptRaw: any = null;
        if (userDeptRes.ok) {
          userDeptRaw = await userDeptRes.json().catch(() => null);
        } else {
          // ✅ 2) ถ้า Manager โดน 403/ไม่ผ่าน ให้ลอง endpoint สำรอง
          const fallbacks = [
            `${API_CONFIG.BASE_URL}UserDepartments/my`,
            `${API_CONFIG.BASE_URL}UserDepartments/user/${userId}`,
          ];

          for (const u of fallbacks) {
            try {
              const r = await fetch(u, {
                method: "GET",
                headers,
                cache: "no-store",
              });
              if (r.ok) {
                userDeptRaw = await r.json().catch(() => null);
                break;
              }
            } catch {
              // ignore
            }
          }
        }

        // ✅ 3) บาง API อาจคืนเป็น object ครอบ array
        const userDeptArray = Array.isArray(userDeptRaw)
          ? userDeptRaw
          : Array.isArray(userDeptRaw?.items)
            ? userDeptRaw.items
            : Array.isArray(userDeptRaw?.data)
              ? userDeptRaw.data
              : Array.isArray(userDeptRaw?.userDepartments)
                ? userDeptRaw.userDepartments
                : [];

        allowIds =
          userDeptArray.length > 0
            ? resolveAllowedDeptIds(userDeptArray, userId, primaryDeptIdLS)
            : primaryDeptIdLS && primaryDeptIdLS > 0
              ? [primaryDeptIdLS]
              : [];

        const allowSet = new Set<number>(allowIds);

        // ✅ สำคัญ: set state หลังได้ allowSet แน่ ๆ
        setAllowedDeptIds(Array.from(allowSet));

        // ---- Documents (ของฉัน) ----
        if (docRes.ok) {
          const data: ApiDocument[] = await docRes.json().catch(() => []);

          const rowsAll: TableRow[] = (Array.isArray(data) ? data : []).map(
            (d) => ({
              id: d.documentId,
              name: d.title,
              filePath: d.filePath,
              ownerId: d.uploadedBy,
              date: formatDate(d.createdAt),
              createdAt: d.createdAt ?? null,
              createdAtMs: d.createdAt ? new Date(d.createdAt).getTime() : null,
              department: String(d.departmentName ?? "-"),
              departmentId: Number(d.departmentId ?? 0), // ✅ null => 0
              fileType: d.fileType || "-",
              description: d.description ?? "-",
              status: normalizeStatus(d.status),
              folderId: d.folderId && d.folderId > 0 ? d.folderId : null,
              currentVersionNo:
                d.currentVersionNo != null ? Number(d.currentVersionNo) : null,
            }),
          );

          // ✅ กัน backend หลุด => เอาเฉพาะ OwnerId = userId (ของคนที่ login)
          const mineOnly = rowsAll.filter(
            (r) => Number(r.ownerId ?? 0) === Number(userId),
          );

          // ✅ กันหลุดสิทธิ์แผนก (primary+secondary)
          const isPriv = isAdminNow() || isManagerNow();

          const rows = isPriv
            ? mineOnly
            : allowSet.size === 0
              ? mineOnly
              : mineOnly.filter((r) => {
                  const depId = Number(r.departmentId ?? 0);
                  if (!depId) return true; // dept null/0 ยังโชว์
                  return allowSet.has(depId);
                });

          setMyDocs(rows);

          // ✅ เอาชื่อจากเอกสารของ "เรา" จริง ๆ เท่านั้น
          const firstMine = (Array.isArray(data) ? data : []).find(
            (x) => Number(x?.uploadedBy ?? 0) === Number(userId),
          );
          if (firstMine?.uploadedByUsername)
            setMyName(firstMine.uploadedByUsername);
        }

        // ---- Departments (ไว้ทำ map ชื่อแผนก + filter bar) ----
        if (deptRes.ok) {
          const deptData: DepartmentFromApi[] = await deptRes
            .json()
            .catch(() => []);

          // ✅ แสดงเฉพาะแผนกที่ user มี (primary+secondary)
          const filteredDepts =
            isAdminNow() || isManagerNow()
              ? deptData
              : allowSet.size > 0
                ? deptData.filter((d) => allowSet.has(Number(d.departmentId)))
                : primaryDeptIdLS && primaryDeptIdLS > 0
                  ? deptData.filter(
                      (d) => Number(d.departmentId) === Number(primaryDeptIdLS),
                    )
                  : [];

          setDepartments(filteredDepts);
        }

        // ---- Folders (DocumentFolders) ----
        if (folderRes.ok) {
          const folderData: any[] = await folderRes.json().catch(() => []);
          const list = Array.isArray(folderData) ? folderData : [];

          const mappedFolders: FolderFromApi[] = list.map((f: any) => ({
            folderId: f.folderId ?? f.FolderId,
            folderName: f.folderName ?? f.FolderName,
            parentId:
              f.parentId ??
              f.ParentId ??
              f.parentFolderId ??
              f.ParentFolderId ??
              null,
            fullPath: f.fullPath ?? f.FullPath,
            departmentId: f.departmentId ?? f.DepartmentId ?? null,
            ownerId:
              f.ownerId ??
              f.OwnerId ??
              f.ownerUserId ??
              f.OwnerUserId ??
              f.ownerUserID ??
              f.OwnerUserID ??
              null, // ✅ สำคัญมาก
          }));

          // ✅ folder แสดงตาม allowSet + central เฉพาะ Admin/Manager
          // ✅ แต่ personal + shared ต้องเห็นได้ (ถ้า backend ส่งมา = มีสิทธิ์เห็น)
          const filtered = mappedFolders.filter((f) =>
            allowFolderByClient(f, allowSet, myUserIdLS),
          );

          setAllFolders(filtered);

          const m: Record<number, string> = {};
          filtered.forEach((f) => {
            m[Number(f.folderId)] = String(f.fullPath || f.folderName);
          });
          setFolderMap(m);

          // ถ้า folder ปัจจุบันไม่อยู่ในสิทธิ์ -> กลับ root
          setCurrentFolderId((prev) => {
            if (prev == null) return prev;
            const exists = filtered.some(
              (x) => Number(x.folderId) === Number(prev),
            );
            return exists ? prev : null;
          });
        }

        // ✅ โหลดครั้งแรกให้รีเฟรชนับ
        refreshFolderCounts();
      } catch (err) {
        console.error("🔥 Error loading data:", err);
      } finally {
        setLoading(false);
      }
    };

    const fetchSharedDocs = async () => {
      try {
        setSharedLoading(true);

        const url = joinUrl(
          API_CONFIG.DocumentPermission_API_URL,
          "my/documents",
        );

        const res = await apiFetchNoStore(url);

        if (res.status === 404) {
          setSharedFeatureAvailable(false);
          setSharedDocs([]);
          return;
        }

        if (res.status === 401 || res.status === 403) {
          setSharedFeatureAvailable(true);
          setSharedDocs([]);
          return;
        }

        if (!res.ok) {
          setSharedFeatureAvailable(true);
          setSharedDocs([]);
          return;
        }

        setSharedFeatureAvailable(true);

        const raw = await res.json().catch(() => []);
        const list = Array.isArray(raw) ? raw : [];

        const rows: SharedRow[] = list
          .map((p: any) => {
            const d = p?.document ?? p?.Document ?? p;

            const id = Number(
              d?.documentId ??
                d?.DocumentId ??
                p?.documentId ??
                p?.DocumentId ??
                0,
            );
            if (!id) return null;

            const title = String(d?.title ?? d?.Title ?? "Untitled");

            const folderIdRaw = d?.folderId ?? d?.FolderId ?? null;
            const folderId = folderIdRaw != null ? Number(folderIdRaw) : null;

            return {
              id,
              name: title,
              filePath: d?.filePath ?? d?.FilePath ?? null,
              date: formatDate(d?.createdAt ?? d?.CreatedAt ?? null),
              createdAt: (d?.createdAt ?? d?.CreatedAt ?? null) as any,
              department: String(d?.departmentName ?? d?.DepartmentName ?? "-"),
              departmentId: Number(d?.departmentId ?? d?.DepartmentId ?? 0), // null => 0
              fileType: String(d?.fileType ?? d?.FileType ?? "-"),
              description: String(d?.description ?? d?.Description ?? "-"),
              status: normalizeStatus(d?.status ?? d?.Status),

              folderId: folderId && folderId > 0 ? folderId : null,
              ownerName:
                d?.uploadedByName ??
                d?.UploadedByName ??
                d?.uploadedByUsername ??
                d?.UploadedByUsername ??
                "ไม่ระบุ",
              ownerId: Number(d?.uploadedBy ?? d?.UploadedBy ?? 0) || null,
              accessLevel: normalizeAccess(
                p?.accessLevel ??
                  p?.AccessLevel ??
                  d?.accessLevel ??
                  d?.AccessLevel ??
                  "view",
              ),
              currentVersionNo:
                d?.currentVersionNo != null ? Number(d.currentVersionNo) : null,
            } as SharedRow;
          })
          .filter(Boolean) as SharedRow[];

        setSharedDocs(rows);
      } catch (e) {
        setSharedDocs([]);
      } finally {
        setSharedLoading(false);
      }
    };

    fetchData();
    fetchSharedDocs();
    refreshLatestAudit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, formatDate, apiFetchNoStore]);

  /* =========================
      Options
  ========================= */
  const departmentOptions = useMemo(
    () => [
      "ทั้งหมด",
      ...Array.from(
        new Set(
          departments
            .map((d) => d.departmentName)
            .filter((name) => !!name && name.trim() !== ""),
        ),
      ),
    ],
    [departments],
  );

  /* =========================
      Filters (Optimization 5: Use Memo + Deferred)
  ========================= */
  const filteredDocs = useMemo(() => {
    return docsSource.filter((doc) => {
      // ❌ อย่ากรอง folder ซ้ำ ถ้าเราอยู่ในโฟลเดอร์
      if (currentFolderId === null) {
        // หน้า root: เอาเฉพาะไฟล์ที่ไม่อยู่ในโฟลเดอร์
        if (doc.folderId) return false;
      }

      const searchLower = deferredSearch.toLowerCase();
      if (
        deferredSearch &&
        !doc.name.toLowerCase().includes(searchLower) &&
        !doc.description.toLowerCase().includes(searchLower)
      ) {
        return false;
      }

      if (status !== "ทั้งหมด" && doc.status !== status) return false;
      if (department !== "ทั้งหมด" && doc.department !== department)
        return false;

      let startDate: Date | null = null;
      let endDate: Date | null = null;

      if (quick === "วันนี้") {
        const now = new Date();
        startDate = new Date(now.setHours(0, 0, 0, 0));
        endDate = new Date(now.setHours(23, 59, 59, 999));
      } else {
        startDate = start ? parseInputDate(start) : null;
        const endDateRaw = end ? parseInputDate(end) : null;
        endDate = endDateRaw
          ? new Date(endDateRaw.setHours(23, 59, 59, 999))
          : null;
      }

      if (doc.createdAt) {
        const created = new Date(doc.createdAt);
        if (startDate && created < startDate) return false;
        if (endDate && created > endDate) return false;
      }

      return true;
    });
  }, [
    docsSource,
    currentFolderId,
    deferredSearch,
    status,
    department,
    quick,
    start,
    end,
  ]);

  /* =========================
      folderCounts: ยิง API ต่อโฟลเดอร์ (เฉพาะโฟลเดอร์ที่กำลังแสดงใน Grid)
      ✅ ลองใช้ /documentfolders/{id}/stats ก่อน (ถ้ามี) แล้ว fallback ไปนับจาก /document?folderId=
  ========================= */
  useEffect(() => {
    let cancelled = false;

    const fids = visibleFolders
      .map((f) => Number(f.folderId))
      .filter((id) => Number.isFinite(id) && id > 0);

    if (fids.length === 0) {
      setFolderCounts({});
      return;
    }

    // โชว์ค่าจาก cache ก่อน (ถ้ามี) จะได้ไม่กระพริบ
    const cached: Record<number, number> = {};
    for (const id of fids) {
      const v = folderCountsCacheRef.current[id];
      if (v != null) cached[id] = v;
    }
    if (Object.keys(cached).length > 0) {
      setFolderCounts((prev) => ({ ...prev, ...cached }));
    }

    const run = async () => {
      const pairs = await Promise.all(
        fids.map(async (fid) => {
          // ใช้ cache ถ้ามี (รอบนี้)
          if (folderCountsCacheRef.current[fid] != null) {
            return [fid, folderCountsCacheRef.current[fid]] as const;
          }

          // 1) Try stats endpoint
          try {
            const statsUrl = joinUrl(API_CONFIG.Folder_API_URL, `${fid}/stats`);
            const sres = await apiFetchNoStore(statsUrl);

            if (sres.ok) {
              const sdata = await sres.json().catch(() => null);
              const c = Number(
                sdata?.documentCount ??
                  sdata?.DocumentCount ??
                  sdata?.docCount ??
                  sdata?.DocCount ??
                  0,
              );
              if (Number.isFinite(c)) return [fid, c] as const;
            }
          } catch {
            // ignore -> fallback
          }

          // 2) Fallback: load docs in that folder and count
          try {
            const res = await authFetchNoStore(
              `${API_CONFIG.Document_API_URL}?folderId=${fid}`,
            );

            if (!res.ok) return [fid, 0] as const;

            const data = await res.json().catch(() => []);
            const count = Array.isArray(data) ? data.length : 0;
            return [fid, count] as const;
          } catch {
            return [fid, 0] as const;
          }
        }),
      );

      if (cancelled) return;

      const next: Record<number, number> = {};
      for (const [fid, c] of pairs) {
        next[fid] = c;
        folderCountsCacheRef.current[fid] = c;
      }

      setFolderCounts((prev) => ({ ...prev, ...next }));
    };

    run();

    return () => {
      cancelled = true;
    };
  }, [visibleFolders, folderCountsKey, apiFetchNoStore, authFetchNoStore]);

  // ✅ shared docs ต้องถูกกรองด้วย allowedDeptIds ด้วย (ไม่โชว์แผนกอื่น)
  // ✅ และ “ส่วนกลาง” ให้เห็นเฉพาะ Admin/Manager
  // ✅ shared docs: ไม่ควรกรองด้วย allowedDeptIds เพราะ "แชร์" คือสิทธิ์ข้ามแผนก
  const filteredShared = useMemo(() => {
    return sharedDocs.filter((doc) => {
      const s = deferredSharedSearch.toLowerCase();

      if (
        deferredSharedSearch &&
        !String(doc.name ?? "")
          .toLowerCase()
          .includes(s) &&
        !String(doc.description ?? "")
          .toLowerCase()
          .includes(s)
      ) {
        return false;
      }

      if (sharedAccess !== "ทั้งหมด") {
        const level = String(doc.accessLevel ?? "").toLowerCase();
        if (level !== sharedAccess) return false;
      }

      return true;
    });
  }, [sharedDocs, deferredSharedSearch, sharedAccess]);

  /* =========================
      Admin: Change Status
  ========================= */
  const handleChangeStatus = async (row: TableRow) => {
    if (!isAdminNow()) {
      await Swal.fire("ไม่มีสิทธิ์", "เฉพาะ Admin เท่านั้น", "warning");
      return;
    }

    const current = normalizeStatus(row.status);

    const result = await Swal.fire({
      title: "เปลี่ยนสถานะเอกสาร",
      input: "select",
      inputOptions: {
        Draft: "Draft",
        Pending: "Pending",
        Approved: "Approved",
        Rejected: "Rejected",
      },
      inputValue: current,
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      reverseButtons: true,
      allowOutsideClick: false,
      width: 520,
    });

    if (!result.isConfirmed) return;

    const next = normalizeStatus(result.value);
    if (next === current) return;

    try {
      Swal.fire({
        title: "กำลังอัปเดตสถานะ...",
        allowOutsideClick: false,
        allowEscapeKey: false,
        didOpen: () => Swal.showLoading(),
      });

      const res = await authFetchNoStore(
        `${API_CONFIG.Document_API_URL}${row.id}/status`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: next }),
        },
      );

      Swal.close();

      if (res.status === 401) {
        await Swal.fire("Session หมดอายุ", "กรุณาเข้าสู่ระบบใหม่", "warning");
        return;
      }
      if (res.status === 403) {
        await Swal.fire("ไม่มีสิทธิ์", "เฉพาะ Admin เท่านั้น", "warning");
        return;
      }
      if (res.status === 404) {
        await Swal.fire("ไม่พบเอกสาร", "เอกสารถูกลบหรือไม่พบในระบบ", "info");
        return;
      }
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        console.error("❌ update status error:", res.status, body);
        await Swal.fire("ผิดพลาด", `อัปเดตไม่สำเร็จ (${res.status})`, "error");
        return;
      }

      const updated = await res.json().catch(() => null);
      const newStatus = normalizeStatus(updated?.status ?? next);

      setMyDocs((prev) =>
        prev.map((x) => (x.id === row.id ? { ...x, status: newStatus } : x)),
      );
      setFolderDocs((prev) =>
        prev.map((d) =>
          Number(d.documentId) === Number(row.id)
            ? { ...d, status: newStatus }
            : d,
        ),
      );

      refreshLatestAudit();

      await Swal.fire({
        icon: "success",
        title: "อัปเดตสถานะแล้ว",
        timer: 900,
        showConfirmButton: false,
      });
    } catch (e) {
      Swal.close();
      await Swal.fire("ผิดพลาด", "เกิดข้อผิดพลาดระหว่างอัปเดตสถานะ", "error");
    }
  };

  /* =========================
    Submit Draft -> Pending (Owner)
  ========================= */
  const handleSubmitDraft = async (row: TableRow) => {
    const myUserId =
      typeof window !== "undefined"
        ? Number(localStorage.getItem("userId") || 0)
        : 0;

    // ✅ โชว์/กดได้เฉพาะ Draft และต้องเป็นเจ้าของ (กันกดมั่ว)
    const current = normalizeStatus(row.status);
    const isOwner = myUserId && Number(row.ownerId ?? 0) === myUserId;

    if (!(current === "Draft" || current === "Rejected")) return;

    if (!isOwner && !isAdminNow()) {
      await Swal.fire(
        "ไม่มีสิทธิ์",
        "เฉพาะเจ้าของไฟล์ (หรือ Admin) เท่านั้น",
        "warning",
      );
      return;
    }

    const ok = await Swal.fire({
      title: "ส่งเอกสาร?",
      html: ``,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "ส่งเอกสาร",
      cancelButtonText: "ยกเลิก",
      reverseButtons: true,
      allowOutsideClick: false,
      width: 520,
    });

    if (!ok.isConfirmed) return;

    try {
      Swal.fire({
        title: "กำลังส่งเอกสาร...",
        allowOutsideClick: false,
        allowEscapeKey: false,
        didOpen: () => Swal.showLoading(),
      });

      // ✅ ใช้ endpoint เดียวกับเปลี่ยนสถานะ (ถ้า backend อนุญาต)
      const res = await authFetchNoStore(
        `${API_CONFIG.Document_API_URL}${row.id}/status`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "Pending" }),
        },
      );

      Swal.close();

      if (res.status === 401) {
        await Swal.fire("Session หมดอายุ", "กรุณาเข้าสู่ระบบใหม่", "warning");
        return;
      }
      if (res.status === 403) {
        await Swal.fire(
          "ส่งไม่ได้",
          "Backend ยังไม่อนุญาตให้ User ส่ง Draft → Pending (ต้องปรับหลังบ้าน)",
          "warning",
        );
        return;
      }
      if (res.status === 404) {
        await Swal.fire("ไม่พบเอกสาร", "เอกสารถูกลบหรือไม่พบในระบบ", "info");
        return;
      }
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        console.error("❌ submit draft error:", res.status, body);
        await Swal.fire("ผิดพลาด", `ส่งไม่สำเร็จ (${res.status})`, "error");
        return;
      }

      // ✅ อัปเดตหน้าแบบไม่ต้อง reload
      setMyDocs((prev) =>
        prev.map((x) => (x.id === row.id ? { ...x, status: "Pending" } : x)),
      );
      setFolderDocs((prev) =>
        prev.map((d) =>
          Number(d.documentId) === Number(row.id)
            ? { ...d, status: "Pending" }
            : d,
        ),
      );

      refreshLatestAudit();

      await Swal.fire({
        icon: "success",
        title: "ส่งเอกสารแล้ว",
        timer: 900,
        showConfirmButton: false,
      });
    } catch (e) {
      Swal.close();
      await Swal.fire("ผิดพลาด", "เกิดข้อผิดพลาดระหว่างส่งเอกสาร", "error");
    }
  };

  /* =========================
      Delete / Edit / Upload
  ========================= */
  const handleDelete = async (row: TableRow) => {
    const result = await Swal.fire({
      title: "ยืนยันการลบเอกสาร?",
      html: `คุณต้องการลบเอกสาร<br><b>"${escapeHtml(row.name)}"</b> หรือไม่?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบเอกสาร",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: CSS.danger,
      cancelButtonColor: CSS.btnMuted,
      reverseButtons: true,
    });

    if (!result.isConfirmed) return;

    const token =
      typeof window !== "undefined" ? localStorage.getItem("token") : null;

    if (!token) {
      Swal.fire(
        "ข้อผิดพลาด",
        "ไม่พบ token กรุณาเข้าสู่ระบบใหม่อีกครั้ง",
        "error",
      );
      return;
    }

    try {
      const url = `${API_CONFIG.Document_API_URL}${row.id}/delete`;
      const res = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 204) {
        setMyDocs((prev) => prev.filter((x) => x.id !== row.id));
        setFolderDocs((prev) =>
          prev.filter((d) => Number(d.documentId) !== Number(row.id)),
        );

        refreshLatestAudit();
        refreshFolderCounts();

        if (currentFolderId) {
          // กัน list ค้าง
          await loadDocsForFolder(currentFolderId, search);
        }

        await Swal.fire({
          title: "ลบสำเร็จ",
          text: `ลบเอกสาร "${row.name}" เรียบร้อยแล้ว`,
          icon: "success",
          timer: 1500,
          showConfirmButton: false,
        });
        return;
      }

      const body = await res.text().catch(() => "");

      if (res.status === 403) {
        Swal.fire("ไม่มีสิทธิ์", "คุณไม่มีสิทธิ์ลบเอกสารนี้", "warning");
      } else if (res.status === 404) {
        Swal.fire(
          "ไม่พบเอกสาร",
          "ไม่พบเอกสารที่ต้องการลบ (อาจถูกลบไปแล้ว)",
          "info",
        );
      } else if (res.status === 401) {
        Swal.fire("Session หมดอายุ", "กรุณาเข้าสู่ระบบใหม่อีกครั้ง", "warning");
      } else {
        Swal.fire("ลบไม่สำเร็จ", `ลบเอกสารไม่สำเร็จ (${res.status})`, "error");
      }

      console.error("❌ delete error:", res.status, body);
    } catch (err) {
      console.error("🔥 delete exception:", err);
      Swal.fire("ข้อผิดพลาด", "เกิดข้อผิดพลาดระหว่างลบเอกสาร", "error");
    }
  };

  const handleEdit = async (row: TableRow) => {
    const result = await Swal.fire({
      title: `<span style="color:${CSS.text}; font-size:24px; font-weight:800;">แก้ไขเอกสาร</span>`,
      html: `
      <div style="font-family: ui-sans-serif, system-ui; text-align:left; padding:0 10px;">
        <div style="margin-bottom:16px;">
          <label style="font-size:14px; font-weight:800; color:${CSS.muted2}; margin-bottom:6px; display:block;">ชื่อเอกสาร</label>
          <input id="swal-title" class="idoc-swal-input" placeholder="ระบุชื่อเอกสาร" value="${escapeHtml(row.name)}" />
        </div>

        <div>
          <label style="font-size:14px; font-weight:800; color:${CSS.muted2}; margin-bottom:6px; display:block;">คำอธิบาย</label>
          <textarea id="swal-description" class="idoc-swal-textarea" placeholder="ระบุรายละเอียดเพิ่มเติม...">${escapeHtml(
            row.description === "-" ? "" : row.description,
          )}</textarea>
        </div>
      </div>
    `,
      width: 500,
      showCancelButton: true,
      confirmButtonText: "บันทึกการแก้ไข",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: CSS.brand,
      cancelButtonColor: CSS.btnMuted,
      focusConfirm: false,
      customClass: {
        popup: "idoc-swal-popup",
        confirmButton: "idoc-swal-confirm",
        cancelButton: "idoc-swal-cancel",
      },
      preConfirm: () => {
        const titleEl = document.getElementById(
          "swal-title",
        ) as HTMLInputElement;
        const descEl = document.getElementById(
          "swal-description",
        ) as HTMLTextAreaElement;

        const title = titleEl?.value.trim() ?? "";
        const description = descEl?.value.trim() ?? "";

        if (!title) {
          Swal.showValidationMessage("กรุณากรอกชื่อเอกสาร");
          return;
        }

        return { title, description };
      },
    });

    const formValues = result.value as
      | { title: string; description: string }
      | undefined;
    if (!formValues) return;

    const token =
      typeof window !== "undefined" ? localStorage.getItem("token") : null;

    if (!token) {
      await Swal.fire({
        icon: "error",
        title: "ข้อผิดพลาด",
        text: "ไม่พบ Token กรุณาเข้าสู่ระบบใหม่",
        confirmButtonColor: CSS.brand,
        customClass: { popup: "rounded-3xl" },
      });
      return;
    }

    try {
      Swal.fire({
        width: 250,
        padding: "24px",
        html: `<div style="display:flex;justify-content:center;"><div class="gold-loader"></div></div>
            <style>.gold-loader{
              width:36px;height:36px;border-radius:50%;
              background: radial-gradient(farthest-side, var(--idoc-brand) 94%, transparent) top/6px 6px no-repeat,
                         conic-gradient(transparent 30%, var(--idoc-brand));
              -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 6px), #000 0);
              animation:s3 1s infinite linear;
            }@keyframes s3{100%{transform:rotate(1turn)}}</style>`,
        showConfirmButton: false,
        allowOutsideClick: false,
        customClass: { popup: "rounded-3xl" },
      });

      const url = `${API_CONFIG.Document_API_URL}${row.id}/update`;
      const formData = new FormData();

      formData.append("title", formValues.title);
      formData.append("description", formValues.description ?? "");

      // ✅ หาค่า department ที่จะส่ง
      const folderDept = getFolderDeptId(row.folderId); // 0=ส่วนกลาง, >0=แผนก, null=ไม่เจอ

      let depToSend =
        row.departmentId && row.departmentId > 0
          ? row.departmentId
          : (pickNumber(readLS("departmentId", "DepartmentId"), 1) ?? 1);

      // ✅ ใช้ scope ที่แยก central/personal/shared ได้จริง
      if (row.folderId && row.folderId > 0) {
        const scope = getFolderScope(row.folderId, myUserIdLS);

        if (!scope.found) {
          Swal.close();
          await Swal.fire(
            "ผิดพลาด",
            "หาโฟลเดอร์ไม่เจอในรายการที่คุณมีสิทธิ์ (ลอง Reload โฟลเดอร์)",
            "warning",
          );
          return;
        }

        // ✅ Central: บล็อกเฉพาะ central จริงเท่านั้น
        if (scope.isCentral && !canSeeCentralFoldersNow()) {
          Swal.close();
          await Swal.fire(
            "ไม่มีสิทธิ์",
            "โฟลเดอร์ส่วนกลางใช้ได้เฉพาะ Admin/Manager",
            "warning",
          );
          return;
        }

        // ✅ Dept folder: ล็อก depToSend ให้ตรงกับแผนกโฟลเดอร์
        if (scope.depId > 0) {
          depToSend = scope.depId;
        }

        // ✅ Personal/Shared (depId=0 แต่ owner != SYSTEM) : ไม่ต้องบล็อก และไม่ต้องเปลี่ยน depToSend
      }

      formData.append("departmentId", String(depToSend));

      // ✅ ไม่ส่ง folderId ถ้าไม่มีจริง
      if (row.folderId && row.folderId > 0) {
        formData.append("folderId", String(row.folderId));
      }

      const res = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      // ✅ ดักชื่อซ้ำ (409)
      if (res.status === 409) {
        const body = await readTextSafe(res);
        Swal.close();
        await showDuplicateNameSwal(body);
        return;
      }

      Swal.close();

      if (!res.ok) {
        const body = await res.text().catch(() => "");
        console.error("❌ update error:", res.status, body);
        await Swal.fire({
          icon: "error",
          title: "บันทึกไม่สำเร็จ",
          text: `เกิดข้อผิดพลาด (${res.status})`,
          confirmButtonColor: CSS.brand,
          customClass: { popup: "rounded-3xl" },
        });
        return;
      }

      const updated = await res.json().catch(() => null);

      const newTitle = String(updated?.title ?? formValues.title ?? row.name);
      const newDesc = String(
        updated?.description ?? formValues.description ?? "",
      );
      const newFilePath = String(updated?.filePath ?? row.filePath ?? "");
      const newFileType = String(updated?.fileType ?? row.fileType ?? "-");
      const newVersion =
        updated?.currentVersionNo != null
          ? Number(updated.currentVersionNo)
          : (row.currentVersionNo ?? null);

      setMyDocs((prev) =>
        prev.map((x) =>
          x.id === row.id
            ? {
                ...x,
                name: newTitle,
                description: newDesc || "-",
                filePath: newFilePath,
                fileType: newFileType,
                currentVersionNo: newVersion,
              }
            : x,
        ),
      );

      setFolderDocs((prev) =>
        prev.map((d) =>
          Number(d.documentId) === Number(row.id)
            ? {
                ...d,
                title: newTitle,
                description: newDesc || "-",
                filePath: newFilePath,
                fileType: newFileType,
                currentVersionNo: newVersion,
              }
            : d,
        ),
      );

      if (currentFolderId) await loadDocsForFolder(currentFolderId, search);

      refreshLatestAudit();

      const Toast = Swal.mixin({
        toast: true,
        position: "top-end",
        showConfirmButton: false,
        timer: 1500,
        timerProgressBar: true,
        customClass: {
          popup: "rounded-xl border border-[color:var(--idoc-border-2)]",
        },
        didOpen: (toast) => {
          const bar = toast.querySelector(
            ".swal2-timer-progress-bar",
          ) as HTMLElement;
          if (bar) bar.style.backgroundColor = CSS.brand;
        },
      });

      Toast.fire({
        icon: "success",
        iconColor: CSS.brand,
        title: `<span style="color:${CSS.text}; font-weight:800;">บันทึกการแก้ไขเรียบร้อย</span>`,
      });
    } catch (err) {
      console.error("🔥 update exception:", err);
      await Swal.fire({
        icon: "error",
        title: "ข้อผิดพลาด",
        text: "เกิดข้อผิดพลาดระหว่างบันทึก",
        confirmButtonColor: CSS.brand,
        customClass: { popup: "rounded-3xl" },
      });
    }
  };

  async function readErrorBody(res: Response) {
    const ct = res.headers.get("content-type") || "";
    const text = await res.text().catch(() => "");
    console.error("UPLOAD status =", res.status, res.statusText);
    console.error("UPLOAD content-type =", ct);
    console.error("UPLOAD body =", text);
    if (text) {
      try {
        console.error("UPLOAD json =", JSON.parse(text));
      } catch {}
    }
  }

  const handleUpload = async (
    files: File[],
    description: string,
    folderId: number | null,
  ) => {
    if (!files.length) return;

    const targetFolderId = folderId ?? currentFolderId;

    let token: string | null = null;
    let userId: number | null = null;
    let departmentIdLS: number | null = null;

    if (typeof window !== "undefined") {
      token = localStorage.getItem("token");
      const userIdStr = localStorage.getItem("userId");
      const depIdStr = localStorage.getItem("departmentId");

      userId = userIdStr ? Number(userIdStr) : null;
      departmentIdLS = depIdStr ? Number(depIdStr) : null;
    }

    if (!token) {
      alert("token หาย กรุณา login ใหม่");
      return;
    }

    const canSeeCentral = canSeeCentralFoldersNow();

    // ✅ หา dept ของโฟลเดอร์ปลายทางให้ชัดเจน (0 = ส่วนกลาง)
    let folderDeptId: number | null = null;

    if (targetFolderId && targetFolderId > 0) {
      const scope = getFolderScope(targetFolderId, myUserIdLS);

      if (!scope.found) {
        alert(
          "หาโฟลเดอร์ปลายทางไม่เจอในรายการที่คุณมีสิทธิ์ (ลองรีเฟรชโฟลเดอร์)",
        );
        return;
      }

      // ✅ บล็อกเฉพาะ Central จริง
      if (scope.isCentral && !canSeeCentral) {
        alert("โฟลเดอร์ส่วนกลางใช้ได้เฉพาะ Admin/Manager");
        return;
      }

      // ✅ ใช้เฉพาะแผนกจริงเท่านั้น
      folderDeptId = scope.depId > 0 ? scope.depId : null;
    }

    // ✅ departmentId ที่ใช้ส่ง:
    // - ถ้าเลือกโฟลเดอร์: ใช้ dept ของโฟลเดอร์นั้น (รวมถึง 0 = ส่วนกลาง)
    // - ถ้าไม่เลือกโฟลเดอร์: ใช้ dept หลักจาก localStorage
    // - fallback: dept แรกใน allowedDeptIds (ถ้ามี) ไม่งั้น 1
    const fallbackAllowed = (allowedDeptIdsRef.current || [])[0] ?? null;

    const baseDept =
      departmentIdLS && Number.isFinite(departmentIdLS) && departmentIdLS > 0
        ? departmentIdLS
        : fallbackAllowed && fallbackAllowed > 0
          ? fallbackAllowed
          : 1;

    const depToUse =
      targetFolderId && targetFolderId > 0
        ? folderDeptId && folderDeptId > 0
          ? folderDeptId
          : baseDept // ✅ central -> baseDept
        : baseDept;

    // ✅ formData ต้องอยู่ในลูปเท่านั้น
    for (const file of files) {
      const formData = new FormData();

      formData.append("file", file);
      formData.append("departmentId", String(depToUse));
      formData.append("description", (description ?? "").trim());

      if (targetFolderId && targetFolderId > 0) {
        formData.append("folderId", String(targetFolderId));
      }

      const url = `${API_CONFIG.Document_API_URL}upload`;
      const res = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!res.ok) {
        const body = await readTextSafe(res);
        await readErrorBody(res);

        if (res.status === 409) {
          await showDuplicateNameSwal(body);
          continue;
        }

        alert(`อัปโหลดไฟล์ไม่สำเร็จ (${res.status})`);
        continue;
      }

      const d = await res.json().catch(() => null);

      const rawFolderId =
        d?.folderId != null ? Number(d.folderId) : targetFolderId;

      const newRow: TableRow = {
        id: d?.documentId ?? 0,
        name: d?.title ?? file.name,
        filePath: d?.filePath ?? "",
        ownerId: userId,
        date: formatDate(d?.createdAt ?? null),
        createdAt: d?.createdAt ?? null,
        department: d?.departmentName ?? "-",
        departmentId: Number(d?.departmentId ?? depToUse),
        createdAtMs: d?.createdAt ? new Date(d.createdAt).getTime() : null,

        fileType: d?.fileType || "-",
        description: d?.description ?? (description?.trim() || "-"),
        status: normalizeStatus(d?.status ?? "Pending"),
        folderId: rawFolderId && rawFolderId > 0 ? rawFolderId : null,
        currentVersionNo:
          d?.currentVersionNo != null ? Number(d.currentVersionNo) : 1,
      };

      // ✅ กันหลุด: ต้องเป็นของเราจริง
      if (Number(newRow.ownerId ?? 0) === Number(myUserIdLS)) {
        setMyDocs((prev) => [newRow, ...prev]);
      }
    }

    refreshLatestAudit();
    void reloadFolders();
    refreshFolderCounts();

    // ✅ ถ้าอัปโหลดในโฟลเดอร์ที่กำลังเปิดอยู่ ให้รีโหลด list ในโฟลเดอร์
    if (
      targetFolderId &&
      currentFolderId &&
      Number(targetFolderId) === Number(currentFolderId)
    ) {
      await loadDocsForFolder(currentFolderId, search);
    }
  };

  /* =========================
      ✅ PATCH: Upload New Version
  ========================= */
  const handleUploadNewVersion = async (row: TableRow) => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
      await Swal.fire("Session หมดอายุ", "กรุณาเข้าสู่ระบบใหม่", "warning");
      return;
    }

    const currentV =
      row.currentVersionNo != null &&
      Number.isFinite(Number(row.currentVersionNo))
        ? Number(row.currentVersionNo)
        : null;

    const result = await Swal.fire({
      title: `<span style="color:${CSS.text}; font-size:24px; font-weight:800;">อัปโหลดเวอร์ชันใหม่</span>`,
      width: 720,
      showCancelButton: true,
      confirmButtonText: "อัปโหลด",
      cancelButtonText: "ยกเลิก",
      focusConfirm: false,
      allowOutsideClick: false,
      html: `
        <style>
          .vbox { font-family: ui-sans-serif, system-ui; text-align:left; padding: 0 8px; }
          .lbl { font-size:14px; font-weight:700; color:#8a7357; margin: 10px 0 6px; display:block; }
          .inp, .txt { width:100%; box-sizing:border-box; padding:12px 14px; border:1px solid #e2d3bd; border-radius:14px; outline:none; font-size:15px; color:#5C4632; background:#fff; }
          .txt { min-height:90px; resize:vertical; line-height:1.5; }
          .hint { font-size:12px; color:#6d5b45; margin-top:6px; opacity:.85; }
          .chip { display:inline-flex; align-items:center; gap:8px; background:#fff7eb; border:1px solid #f1dcc0; border-radius:999px; padding:6px 10px; font-weight:800; color:#8a5a1c; }
        </style>
        <div class="vbox">
          <div style="margin-bottom:8px;">
            เอกสาร: <b style="font-size:16px; color:#2f241a;">${escapeHtml(
              row.name,
            )}</b>
          </div>
          <div style="margin-bottom:12px;">
            <span class="chip">เวอร์ชันปัจจุบัน: ${
              currentV != null ? `v${currentV}` : "-"
            }</span>
          </div>

          <label class="lbl">เลือกไฟล์เวอร์ชันใหม่ (จำเป็น)</label>
          <input id="ver-file" class="inp" type="file" />

          <label class="lbl">หมายเหตุการเปลี่ยนแปลง (ไม่บังคับ)</label>
          <textarea id="ver-note" class="txt" placeholder="เช่น แก้ไขตัวเลขเดือนมกราคม / เพิ่มลายเซ็น ..."></textarea>
          <div class="hint">ระบบจะเพิ่มเวอร์ชันให้เอกสารเดิม (DocumentId เดิม)</div>
        </div>
      `,
      preConfirm: () => {
        const fileEl = document.getElementById(
          "ver-file",
        ) as HTMLInputElement | null;
        const noteEl = document.getElementById(
          "ver-note",
        ) as HTMLTextAreaElement | null;

        const f = fileEl?.files?.[0] ?? null;
        const note = (noteEl?.value ?? "").trim();

        if (!f) {
          Swal.showValidationMessage("กรุณาเลือกไฟล์ก่อนอัปโหลด");
          return;
        }
        return { file: f, note };
      },
    });

    if (!result.isConfirmed) return;
    const value = result.value as { file: File; note: string };

    const formData = new FormData();
    formData.append("file", value.file);
    // เผื่อ backend รับชื่อ field ต่างกัน ใส่ซ้ำแบบ safe
    formData.append("changeNote", value.note ?? "");
    formData.append("note", value.note ?? "");

    Swal.fire({
      title: "กำลังอัปโหลดเวอร์ชัน...",
      allowOutsideClick: false,
      allowEscapeKey: false,
      didOpen: () => Swal.showLoading(),
    });

    const candidates = [
      `${API_CONFIG.Document_API_URL}${row.id}/upload-version`,
      `${API_CONFIG.Document_API_URL}${row.id}/uploadVersion`,
      `${API_CONFIG.Document_API_URL}${row.id}/versions/upload`,
      `${API_CONFIG.Document_API_URL}${row.id}/versions`,
      `${API_CONFIG.Document_API_URL}${row.id}/version`,
    ];

    let ok = false;
    let lastStatus = 0;
    let lastBody = "";

    for (const url of candidates) {
      const res = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      lastStatus = res.status;

      if (res.status === 404) continue;

      if (res.status === 409) {
        const body = await readTextSafe(res);
        Swal.close();
        await showDuplicateNameSwal(body);
        return;
      }

      if (!res.ok) {
        lastBody = await readTextSafe(res);
        console.error("❌ upload version failed:", res.status, lastBody);
        break;
      }

      // success
      const updated = await res.json().catch(() => null);

      setMyDocs((prev) =>
        prev.map((x) =>
          x.id === row.id
            ? {
                ...x,
                name: String(updated?.title ?? x.name),
                filePath: String(updated?.filePath ?? x.filePath),
                fileType: String(updated?.fileType ?? x.fileType),
                currentVersionNo:
                  updated?.currentVersionNo != null
                    ? Number(updated.currentVersionNo)
                    : x.currentVersionNo,
              }
            : x,
        ),
      );

      setFolderDocs((prev) =>
        prev.map((d) =>
          Number(d.documentId) === Number(row.id)
            ? {
                ...d,
                title: String(updated?.title ?? d.title),
                filePath: String(updated?.filePath ?? d.filePath),
                fileType: String(updated?.fileType ?? d.fileType),
                currentVersionNo:
                  updated?.currentVersionNo != null
                    ? Number(updated.currentVersionNo)
                    : d.currentVersionNo,
              }
            : d,
        ),
      );

      refreshLatestAudit();
      refreshFolderCounts();
      ok = true;
      break;
    }

    Swal.close();

    if (!ok) {
      await Swal.fire(
        "อัปโหลดไม่สำเร็จ",
        `ยังหา endpoint อัปโหลดเวอร์ชันไม่เจอ หรือ backend ตอบผิดพลาด (status: ${lastStatus})`,
        "warning",
      );
      if (lastBody) console.error("upload version last body:", lastBody);
      return;
    }

    if (currentFolderId) await loadDocsForFolder(currentFolderId, search);

    await Swal.fire({
      icon: "success",
      title: "อัปโหลดเวอร์ชันใหม่แล้ว",
      timer: 1100,
      showConfirmButton: false,
    });
  };

  /* =========================
      Drag&Drop: Move document into folder
  ========================= */
  const handleDropFile = async (docId: number, targetFolderId: number) => {
    const doc =
      [...myDocs, ...folderRows].find((x) => Number(x.id) === Number(docId)) ??
      null;

    if (!doc) {
      await Swal.fire("ผิดพลาด", "ไม่พบเอกสารที่ต้องการย้าย", "error");
      return;
    }

    const scope = getFolderScope(targetFolderId, myUserIdLS);

    if (!scope.found) {
      await Swal.fire(
        "ผิดพลาด",
        "ไม่พบโฟลเดอร์ปลายทางในรายการที่คุณมีสิทธิ์ (ลอง Reload โฟลเดอร์)",
        "warning",
      );
      return;
    }

    // ✅ Central: เฉพาะ Admin/Manager
    if (scope.isCentral && !canSeeCentralFoldersNow()) {
      await Swal.fire(
        "ไม่มีสิทธิ์",
        "โฟลเดอร์ส่วนกลางใช้ได้เฉพาะ Admin/Manager",
        "warning",
      );
      return;
    }

    // ✅ Dept folder: กันย้ายข้ามแผนก (เฉพาะตอน doc มี departmentId > 0)
    if (
      scope.depId > 0 &&
      Number(doc.departmentId ?? 0) > 0 &&
      Number(doc.departmentId) !== Number(scope.depId)
    ) {
      await Swal.fire(
        "ย้ายไม่ได้",
        "โฟลเดอร์ปลายทางอยู่คนละแผนกกับเอกสาร",
        "warning",
      );
      return;
    }

    try {
      Swal.fire({
        title: "กำลังย้ายไฟล์...",
        allowOutsideClick: false,
        allowEscapeKey: false,
        didOpen: () => Swal.showLoading(),
      });

      const candidates = [
        `${API_CONFIG.Document_API_URL}${docId}/move-folder`,
        `${API_CONFIG.Document_API_URL}${docId}/folder`,
        `${API_CONFIG.Document_API_URL}${docId}/move`,
      ];

      let ok = false;
      let lastStatus = 0;

      for (const url of candidates) {
        const res = await fetchNoThrowNoStore(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ folderId: targetFolderId }),
        });

        lastStatus = res.status;

        if (res.status === 404) continue;

        if (res.status === 409) {
          const body = await readTextSafe(res);
          Swal.close();
          await showDuplicateNameSwal(body);
          return;
        }

        if (!res.ok) {
          const body = await readTextSafe(res);

          if (looksLikeDuplicate(body)) {
            Swal.close();
            await showDuplicateNameSwal(body);
            return;
          }

          if (looksLikeScopeMismatch(body)) {
            Swal.close();
            await showScopeMismatchSwal(body, "document");
            return;
          }

          console.error("❌ move doc failed:", res.status, body);
          break;
        }

        ok = true;
        break;
      }

      Swal.close();

      if (!ok) {
        await Swal.fire(
          "ย้ายไม่สำเร็จ",
          `Backend ตอบผิดพลาด (status: ${lastStatus})`,
          "warning",
        );
        return;
      }

      // ✅ อัปเดต state
      setMyDocs((prev) =>
        prev.map((x) =>
          x.id === docId ? { ...x, folderId: targetFolderId } : x,
        ),
      );
      setFolderDocs((prev) =>
        prev.map((d) =>
          Number(d.documentId) === Number(docId)
            ? { ...d, folderId: targetFolderId }
            : d,
        ),
      );

      refreshLatestAudit();
      refreshFolderCounts();

      if (currentFolderId) await loadDocsForFolder(currentFolderId, search);

      await Swal.fire({
        icon: "success",
        title: "ย้ายแล้ว",
        timer: 900,
        showConfirmButton: false,
      });
    } catch (e) {
      Swal.close();
      await Swal.fire("ผิดพลาด", "ย้ายไฟล์ไม่สำเร็จ", "error");
    }
  };

  /* =========================
      Share (Admin/Owner)
      (ส่วนนี้คงเดิมตามที่ส่งมา)
  ========================= */
  const handleShare = async (row: TableRow) => {
    const myUserId =
      typeof window !== "undefined"
        ? Number(localStorage.getItem("userId") || 0)
        : 0;

    const isOwner = myUserId && Number(row.ownerId ?? 0) === myUserId;

    if (!isOwner && !isAdmin) {
      await Swal.fire(
        "ไม่มีสิทธิ์",
        "เฉพาะเจ้าของไฟล์ หรือ Admin เท่านั้น",
        "warning",
      );
      return;
    }

    const docId = row.id;
    const PERM_API = API_CONFIG.DocumentPermission_API_URL;
    const USERS_API =
      (API_CONFIG as any).USER_SHARE_TARGETS_API ||
      (API_CONFIG as any).Users_API_URL ||
      (API_CONFIG as any).USER_API ||
      `${API_CONFIG.BASE_URL}Users`;

    const loadPerms = async () => {
      const res = await authFetchNoStore(`${PERM_API}/document/${docId}`);
      if (!res.ok) throw new Error(await res.text().catch(() => ""));
      const data = await res.json().catch(() => []);
      return Array.isArray(data) ? data : [];
    };

    const loadUsers = async () => {
      const res = await authFetchNoStore(USERS_API);

      if (!res.ok) {
        const body = await res.text().catch(() => "");
        console.error("❌ loadUsers failed:", {
          url: USERS_API,
          status: res.status,
          statusText: res.statusText,
          body: body.slice(0, 500),
        });

        // ✅ return [] แทน throw เพื่อไม่ให้ Swal.didOpen ล้ม
        return [];
      }

      const data = await res.json().catch(() => []);
      return Array.isArray(data) ? data : [];
    };

    const grant = async (userId: number, accessLevel: AccessLevel) => {
      const res = await authFetchNoStore(`${PERM_API}/grant`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: docId, userId, accessLevel }),
      });
      if (!res.ok) throw new Error(await res.text().catch(() => ""));
    };

    const revoke = async (userId: number) => {
      const res = await authFetchNoStore(`${PERM_API}/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: docId, userId }),
      });
      if (!res.ok) throw new Error(await res.text().catch(() => ""));
    };

    const renderPerms = (perms: any[]) => {
      if (!perms || perms.length === 0) {
        return `<div style="text-align:center; color:#9ca3af; padding:30px; font-size:20px;">- ยังไม่มีการแชร์ -</div>`;
      }
      return perms
        .map((p) => {
          const userId = Number(p.userId ?? p.UserId ?? 0);
          const name = escapeHtml(
            p.username ??
              p.userName ??
              p.email ??
              p.fullName ??
              (userId ? `UserId: ${userId}` : "-"),
          );
          const level = escapeHtml(p.accessLevel || p.level || "view");

          let badgeColor = "bg-gray-100 text-gray-600";
          if (level === "edit") badgeColor = "bg-[#fff0db] text-[#c88a41]";
          if (level === "share") badgeColor = "bg-[#e0f2fe] text-[#0ea5e9]";

          return `
            <div class="perm-item">
              <div style="display:flex; align-items:center; gap:16px;">
                <div class="user-avatar">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                </div>
                <div style="display:flex; flex-direction:column;">
                  <span style="font-weight:600; color:#5C4632; font-size:20px;">${name}</span>
                </div>
              </div>

              <div style="display:flex; align-items:center; gap:16px;">
                <span class="${badgeColor} px-3 py-1 rounded-lg text-lg font-bold uppercase tracking-wide">
                  ${level}
                </span>
                <button class="delete-btn" data-action="revoke" data-userid="${userId}" title="ยกเลิกสิทธิ์">
                  <svg pointer-events="none" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                </button>
              </div>
            </div>
          `;
        })
        .join("");
    };

    await Swal.fire({
      title: `<span style="color:${CSS.text}; font-size:30px; font-weight:700;">จัดการสิทธิ์การเข้าถึง</span>`,
      html: `
        <style>
          .swal-perm-container { font-family: ui-sans-serif, system-ui, sans-serif; text-align:left; padding:0 8px; }
          .input-label { font-size:20px; font-weight:600; color:#8a7357; margin-bottom:8px; display:block; }
          .modern-input{
            width:100%; box-sizing:border-box; height:56px;
            border:1px solid #e2d3bd; border-radius:12px; padding:0 16px;
            color:#5C4632; font-size:22px; outline:none; background:#fff; transition:all .2s;
          }
          .modern-input:focus{ border-color:#c88a41; box-shadow:0 0 0 4px rgba(200,138,65,.1); }
          .grant-btn{
            width:100%; height:56px; border:none; border-radius:12px; background:#c88a41;
            color:#fff; font-size:22px; font-weight:600; cursor:pointer;
            display:flex; align-items:center; justify-content:center; gap:10px; transition:background .2s;
            white-space:nowrap;
          }
          .grant-btn:hover{ background:#b07836; }
          .grant-btn:disabled{ background:#e5d6b8; cursor:not-allowed; }
          .form-row{ margin-bottom:20px; }
          .split-row{ display:grid; grid-template-columns:2fr 1fr; gap:20px; align-items:end; }
          .perm-list-container{
            margin-top:30px; max-height:300px; overflow-y:auto;
            border:1px solid #f3e9dc; border-radius:16px; background:#fcf9f4;
          }
          .perm-item{
            display:flex; justify-content:space-between; align-items:center;
            padding:16px 20px; border-bottom:1px solid #f0e6da; background:white;
          }
          .perm-item:last-child{ border-bottom:none; }
          .user-avatar{
            width:48px; height:48px; background:#f3e9dc; color:#8a7357;
            border-radius:50%; display:flex; align-items:center; justify-content:center;
          }
          .delete-btn{
            background:transparent; border:none; color:#ef4444; cursor:pointer;
            padding:8px; border-radius:8px; display:flex; align-items:center; justify-content:center;
          }
          .delete-btn:hover{ background:#fee2e2; }
        </style>

        <div class="swal-perm-container">
          <div style="margin-bottom: 20px; font-size: 20px; color: #5C4632;">
            เอกสาร: <b style="font-size:22px;">${escapeHtml(row.name)}</b>
          </div>

          <div class="form-row">
            <label class="input-label">เลือกผู้ใช้</label>
            <div style="position:relative">
              <select id="perm-user" class="modern-input">
                <option>กำลังโหลด...</option>
              </select>
            </div>
          </div>

            <div class="split-row">
              <div>
                <label class="input-label">ระดับสิทธิ์</label>
                <select id="perm-level" class="modern-input">
                  <option value="view">View (ดู)</option>
                  <option value="edit">Edit (แก้ไข)</option>
                  <option value="share">Share (แชร์)</option>
                </select>
              </div>
              <div>
                <button id="perm-grant" type="button" class="grant-btn">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
                  เพิ่มสิทธิ์
                </button>
              </div>
            </div>

            <div style="margin-top: 30px;">
              <div style="font-size:18px; font-weight:700; color:#8a7357; margin-bottom:12px; text-transform:uppercase; letter-spacing:0.5px;">
                รายชื่อผู้มีสิทธิ์เข้าถึง
              </div>
              <div id="perm-list" class="perm-list-container">
                <div style="padding:30px; text-align:center; color:#9ca3af; font-size:20px;">กำลังโหลดข้อมูล...</div>
              </div>
            </div>
          </div>
        `,
      width: 800,
      showConfirmButton: false,
      showCancelButton: true,
      cancelButtonText: "ปิดหน้าต่าง",
      cancelButtonColor: "#9ca3af",
      customClass: {
        popup: "rounded-3xl",
        cancelButton: "rounded-xl text-lg font-bold px-6 py-3",
      },
      allowOutsideClick: false,
      didOpen: async () => {
        const root = Swal.getHtmlContainer()!;
        const userSel = root.querySelector("#perm-user") as HTMLSelectElement;
        const levelSel = root.querySelector("#perm-level") as HTMLSelectElement;
        const grantBtn = root.querySelector("#perm-grant") as HTMLButtonElement;
        const listEl = root.querySelector("#perm-list") as HTMLDivElement;

        try {
          const [users, perms] = await Promise.all([loadUsers(), loadPerms()]);

          userSel.innerHTML =
            `<option value="">— เลือกผู้ใช้ —</option>` +
            users
              .map((u: any) => {
                const id = Number(u.userId ?? u.UserId ?? 0);
                const label =
                  u.username ??
                  u.userName ??
                  u.email ??
                  `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() ??
                  `UserId: ${id}`;
                return `<option value="${id}">${escapeHtml(
                  String(label),
                )}</option>`;
              })
              .join("");

          listEl.innerHTML = renderPerms(perms);

          grantBtn.onclick = async () => {
            const uid = Number(userSel.value || 0);
            const level = levelSel.value as any;

            if (!uid) {
              Swal.showValidationMessage("กรุณาเลือกผู้ใช้");
              return;
            }

            grantBtn.disabled = true;
            grantBtn.innerHTML = `กำลังบันทึก...`;

            try {
              await grant(uid, level);
              const fresh = await loadPerms();
              listEl.innerHTML = renderPerms(fresh);
              userSel.value = "";

              const Toast = Swal.mixin({
                toast: true,
                position: "top-end",
                showConfirmButton: false,
                timer: 2000,
                timerProgressBar: true,
              });
              Toast.fire({ icon: "success", title: "บันทึกสำเร็จ" });
            } catch (e) {
              console.error(e);
              await Swal.fire("ผิดพลาด", "Grant ไม่สำเร็จ", "error");
            } finally {
              grantBtn.disabled = false;
              grantBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg> เพิ่มสิทธิ์`;
            }
          };

          listEl.addEventListener("click", async (ev) => {
            const t = (ev.target as HTMLElement).closest("button");
            if (!t || t.getAttribute("data-action") !== "revoke") return;

            const uid = Number(t.getAttribute("data-userid") || 0);
            if (!uid) return;

            const ok = await Swal.fire({
              title: "ยกเลิกสิทธิ์?",
              text: "ผู้ใช้นี้จะไม่สามารถเข้าถึงเอกสารได้อีก",
              icon: "warning",
              showCancelButton: true,
              confirmButtonText: "ใช่, ยกเลิกเลย",
              confirmButtonColor: "#ef4444",
              cancelButtonText: "เก็บไว้",
              reverseButtons: true,
              customClass: {
                popup: "rounded-2xl",
                title: "text-xl",
                htmlContainer: "text-lg",
                cancelButton: "text-lg",
                confirmButton: "text-lg",
              },
            });

            if (!ok.isConfirmed) return;

            try {
              await revoke(uid);
              const fresh = await loadPerms();
              listEl.innerHTML = renderPerms(fresh);
            } catch (e) {
              console.error(e);
              await Swal.fire("ผิดพลาด", "Revoke ไม่สำเร็จ", "error");
            }
          });
        } catch (e) {
          console.error(e);
          listEl.innerHTML = `<div style="color:#ef4444; padding:30px; text-align:center; font-size:20px;">โหลดข้อมูลไม่สำเร็จ</div>`;
        }
      },
    });
  };

  const handleNavigateFolder = (id: number | null) => {
    setCurrentFolderId(id);
    void loadDocsForFolder(id, search); // ✅ PATCH
    refreshFolderCounts();
  };

  /* =========================
      Columns (Optimization 6: Memoized)
  ========================= */
  const RowActionsCellAny = RowActionsCell as any;

  const columns = useMemo(
    () => [
      {
        field: "name",
        headerName: "ชื่อเอกสาร",
        flex: 1,
        renderCell: (p: any) => (
          <div className="flex items-center gap-3">
            <FileIcon name={p.row.name} />
            {p.row.name}
          </div>
        ),
      },
      { field: "date", headerName: "วันที่อัพโหลด", width: 140 },
      {
        field: "department",
        headerName: "แผนก",
        flex: 1,
        width: 140,
        renderCell: (params: any) => (
          <DepartmentBadge deptName={params.value} />
        ),
      },
      { field: "fileType", headerName: "ประเภทไฟล์", width: 120 },
      {
        field: "status",
        headerName: "สถานะ",
        width: 140,
        renderCell: (p: any) => {
          const val = normalizeStatus(p.value);

          const badge = (
            <span
              className={`px-3 py-1 rounded-full text-xs font-semibold ${
                val === "Approved"
                  ? "bg-green-100 text-green-700"
                  : val === "Rejected"
                    ? "bg-red-100 text-red-700"
                    : val === "Pending"
                      ? "bg-yellow-100 text-yellow-700"
                      : "bg-gray-100 text-gray-700"
              } ${isAdmin ? "cursor-pointer" : ""}`}
            >
              {val}
            </span>
          );

          if (!isAdmin) return badge;

          return (
            <div
              onClick={(e) => {
                e.stopPropagation();
                handleChangeStatus(p.row as TableRow);
              }}
              title="คลิกเพื่อเปลี่ยนสถานะ"
            >
              {badge}
            </div>
          );
        },
      },
      {
        field: "lastActivity",
        headerName: "กิจกรรมล่าสุด",
        width: 240,
        sortable: false,
        renderCell: (p: any) => {
          const log = latestAuditMap[p.row.id as number];

          if (!log) {
            return (
              <div className="text-xs opacity-60">
                {latestAuditLoading ? "กำลังโหลด..." : "-"}
              </div>
            );
          }

          const who =
            log.username ?? (log.userId != null ? `UserId=${log.userId}` : "-");
          const when = formatDateTime(log.timestamp);

          return (
            <div className="flex flex-col gap-1">
              <span
                className={`inline-flex w-fit px-3 py-1 rounded-full text-xs font-semibold ${actionBadgeClass(
                  log.actionType,
                )}`}
                title={log.details ?? ""}
              >
                {log.actionType}
              </span>
              <div className="text-[11px] opacity-75 leading-tight">
                <div>โดย: {who}</div>
                <div>{when}</div>
              </div>
            </div>
          );
        },
      },
      {
        field: "actions",
        headerName: "",
        width: 60,
        sortable: false,
        renderCell: (p: any) => (
          <RowActionsCellAny
            row={p.row as TableRow}
            showMove={true}
            showStatus={true}
            onStatus={(row: any) => handleChangeStatus(row as TableRow)}
            onSubmitDraft={(row: any) => handleSubmitDraft(row as TableRow)}
            onShare={(row: any) => handleShare(row as TableRow)}
            onUploadVersion={(row: any) =>
              handleUploadNewVersion(row as TableRow)
            }
            onMoved={(row: any, newFolderId: number) => {
              setMyDocs((prev) =>
                prev.map((x) =>
                  x.id === row.id ? { ...x, folderId: newFolderId } : x,
                ),
              );
              refreshFolderCounts();
            }}
            onView={(row: any) => {
              const fid =
                row.folderId && row.folderId > 0 ? row.folderId : null;
              const folderLabel =
                fid == null
                  ? "— ไม่ใส่โฟลเดอร์ —"
                  : (folderMap[fid] ?? `— ไม่พบโฟลเดอร์ (ID: ${fid}) —`);

              Swal.fire({
                title: `<span style="color:${CSS.text}; font-size:24px; font-weight:700;">${escapeHtml(row.name)}</span>`,
                width: 600,
                customClass: {
                  popup: "rounded-2xl",
                  confirmButton: "rounded-lg font-bold px-6 py-3 text-lg",
                },
                confirmButtonColor: "#c88a41",
                confirmButtonText: "ปิดหน้าต่าง",
                html: `
                <style>
                  .detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:20px; text-align:left; margin-top:10px; margin-bottom:20px; }
                  .detail-item { display:flex; flex-direction:column; }
                  .detail-label { font-size:20px; color:#8a7357; font-weight:600; text-transform:uppercase; letter-spacing:.5px; margin-bottom:4px; }
                  .detail-value { font-size:22px; color:#5C4632; font-weight:500; }
                  .desc-box { background-color:#ffffffff; text-align:left; }
                  .status-badge { display:inline-block; padding:4px 10px; background-color:#fff0db; color:#c88a41; border-radius:6px; font-size:25px; font-weight:600; }
                </style>

                <div>
                  <div class="detail-grid">
                    <div class="detail-item">
                      <span class="detail-label">แผนกเจ้าของ</span>
                      <span class="detail-value">${escapeHtml(
                        row.department || "-",
                      )}</span>
                    </div>
                    <div class="detail-item">
                      <span class="detail-label">โฟลเดอร์</span>
                      <span class="detail-value">${escapeHtml(
                        folderLabel,
                      )}</span>
                    </div>
                    <div class="detail-item">
                      <span class="detail-label">เวอร์ชัน</span>
                      <span class="detail-value">${escapeHtml(
                        row.currentVersionNo != null
                          ? `v${row.currentVersionNo}`
                          : "-",
                      )}</span>
                    </div>
                    <div class="detail-item">
                      <span class="detail-label">วันที่สร้าง</span>
                      <span class="detail-value">${escapeHtml(
                        row.date || "-",
                      )}</span>
                    </div>
                    <div class="detail-item">
                      <span class="detail-label">ประเภทไฟล์</span>
                      <span class="detail-value">${escapeHtml(
                        row.fileType || "-",
                      )}</span>
                    </div>
                  </div>

                  <div class="desc-box">
                    <div class="detail-label" style="margin-bottom:6px;">รายละเอียด</div>
                    <div class="detail-value" style="line-height:1.5; color:#4b3a2a;">
                      ${escapeHtml(row.description || "-")}
                    </div>
                  </div>

                  <div style="text-align:left; margin-top:16px; display:flex; align-items:center; gap:8px; ">
                    <span class="detail-label" style="margin:0;">สถานะเอกสาร:</span>
                    <span class="status-badge">${escapeHtml(
                      row.status || "-",
                    )}</span>
                  </div>
                </div>
              `,
              });
            }}
            onEdit={(row: any) => handleEdit(row as TableRow)}
            onDelete={(row: any) => handleDelete(row as TableRow)}
          />
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [latestAuditMap, latestAuditLoading, isAdmin],
  );

  const sharedColumns = useMemo(
    () => [
      {
        field: "name",
        headerName: "ชื่อเอกสาร",
        flex: 1,
        renderCell: (p: any) => (
          <div className="flex items-center gap-3">
            <FileIcon name={p.row.name} />
            {p.row.name}
          </div>
        ),
      },
      {
        field: "ownerName",
        headerName: "เจ้าของ",
        width: 140,
        renderCell: (p: any) => (
          <div className="flex items-center gap-2">
            <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded text-xs">
              {p.row.ownerName || "-"}
            </span>
          </div>
        ),
      },
      { field: "date", headerName: "วันที่อัพโหลด", width: 140 },
      {
        field: "department",
        headerName: "แผนก",
        flex: 1,
        width: 140,
        renderCell: (params: any) => (
          <DepartmentBadge deptName={params.value} />
        ),
      },
      { field: "accessLevel", headerName: "สิทธิ์", width: 110 },
      {
        field: "actions",
        headerName: "",
        width: 60,
        sortable: false,
        renderCell: (p: any) => {
          const row = p.row;
          const access = (row.accessLevel || "").toLowerCase();
          const canEdit = ["owner", "edit", "share", "write"].includes(access);
          const canShare = ["owner", "share"].includes(access);

          return (
            <RowActionsCell
              row={row}
              showMove={false}
              showStatus={false}
              onEdit={canEdit ? (r) => handleEdit(r as any) : undefined}
              onShare={canShare ? (r) => handleShare(r as any) : undefined}
              onDelete={undefined}
              onView={(row: any) => {
                const fid =
                  row.folderId && row.folderId > 0 ? row.folderId : null;
                const folderLabel =
                  fid == null
                    ? "— ไม่ใส่โฟลเดอร์ —"
                    : (folderMap[fid] ?? `— ไม่พบโฟลเดอร์ (ID: ${fid}) —`);

                Swal.fire({
                  title: row.name,
                  html: `
                <div style="text-align:left;font-size:14px;line-height:1.6">
                  <p><b>สิทธิ์ของฉัน:</b> ${escapeHtml(
                    String(row.accessLevel ?? "-"),
                  )}</p>
                  <p><b>แผนก:</b> ${escapeHtml(row.department || "-")}</p>
                  <p><b>โฟลเดอร์:</b> ${escapeHtml(folderLabel)}</p>
                  <p><b>วันที่สร้าง:</b> ${escapeHtml(row.date || "-")}</p>
                  <p><b>ประเภทไฟล์:</b> ${escapeHtml(row.fileType || "-")}</p>
                  <p><b>รายละเอียด:</b> ${escapeHtml(
                    row.description || "-",
                  )}</p>
                </div>
              `,
                  icon: "info",
                  confirmButtonText: "ปิด",
                });
              }}
            />
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  /* =========================
      UI
  ========================= */
  return (
    <div className="relative isolate min-h-screen w-full px-3 sm:px-8 py-4 sm:py-10 outline-none overflow-hidden">
      {/* BG */}
      <div className="page-bg fixed inset-0 z-0 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--idoc-bg-from)] via-[var(--idoc-bg-via)] to-[var(--idoc-bg-to)]" />
        <div className="absolute inset-0 opacity-[0.22] bg-[radial-gradient(circle_at_1px_1px,var(--idoc-grid-dot)_1px,transparent_0)] bg-[size:18px_18px]" />
        <div className="absolute -top-24 -right-24 h-[520px] w-[520px] rounded-full bg-[var(--idoc-blob-1)] blur-[120px]" />
        <div className="absolute -bottom-28 -left-28 h-[520px] w-[520px] rounded-full bg-[var(--idoc-blob-2)] blur-[130px]" />
        <div className="absolute top-[30%] left-[55%] h-[420px] w-[420px] rounded-full bg-[var(--idoc-blob-3)] blur-[140px]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,var(--idoc-vignette)_120%)] opacity-60" />
      </div>

      <style jsx global>{`
        @keyframes warpIn {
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
        .warp-in {
          animation: warpIn 720ms cubic-bezier(0.2, 0.9, 0.2, 1) both;
          animation-delay: var(--d, 0ms);
          will-change: transform, filter, opacity;
        }

        @media (max-width: 639px) {
          /* รองรับทั้ง table ธรรมดา + MUI Table + MUI DataGrid */
          .doc-table-scroll table {
            min-width: 980px !important;
          }
          .doc-table-scroll .MuiTable-root {
            min-width: 980px !important;
          }
          .doc-table-scroll .MuiDataGrid-root {
            min-width: 980px !important;
          }

          /* กันตัวหนังสือบีบจนอ่านไม่ได้ */
          .doc-table-scroll .MuiTableCell-root,
          .doc-table-scroll .MuiDataGrid-cell,
          .doc-table-scroll .MuiDataGrid-columnHeader {
            white-space: nowrap !important;
          }
        }
      `}</style>

      <main className="relative z-10 mx-auto flex w-full max-w-[1700px] flex-col gap-6 sm:gap-10 px-0 py-0">
        <div
          className={[
            "main-card w-full overflow-hidden border border-[color:var(--idoc-card-border)]",
            "rounded-[1.75rem] sm:rounded-[2.5rem]",
            "bg-[color:var(--idoc-surface)] backdrop-blur-md",
            "shadow-[var(--idoc-shadow)]",
            "transition-all duration-300 transform-gpu",
            "hover:shadow-[var(--idoc-shadow-hover)] hover:-translate-y-[2px]",
            "warp-in",
          ].join(" ")}
          style={delay(0)}
        >
          <header
            className={[
              "border-b border-[color:var(--idoc-card-border)]",
              "bg-gradient-to-r from-[var(--idoc-header-from)] via-[var(--idoc-header-via)] to-[var(--idoc-header-to)]",
              "text-[color:var(--idoc-header-text)]",
              "px-4 sm:px-6 py-4 sm:py-6",
              "transition-all duration-300 warp-in",
            ].join(" ")}
            style={delay(80)}
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              {/* Title */}
              <div className="flex items-center gap-3 group min-w-0">
                <div
                  className={[
                    "h-9 w-9 sm:h-10 sm:w-10 rounded-2xl bg-white/70 border border-white/60 shadow-sm",
                    "flex items-center justify-center",
                    "transition-transform duration-200 transform-gpu",
                    "group-hover:scale-[1.06]",
                  ].join(" ")}
                  aria-hidden
                >
                  <span className="text-lg sm:text-xl">📁</span>
                </div>

                <div className="transition-transform duration-200 transform-gpu group-hover:translate-x-[2px] min-w-0">
                  <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight">
                    เอกสารของฉัน
                  </h1>
                  <p className="text-[11px] sm:text-[13px] text-[color:var(--idoc-text-2)]/85 font-semibold leading-snug">
                    เอกสารทั้งหมดที่{" "}
                    <span className="font-extrabold">{myName}</span>{" "}
                    เป็นผู้สร้างหรืออัปโหลด
                    {loading ? " (กำลังโหลด...)" : ""}
                  </p>
                </div>
              </div>

              {/* User + Upload */}
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                <div className="rounded-2xl border border-white/50 bg-white/55 px-3 sm:px-4 py-2.5 sm:py-3 shadow-sm backdrop-blur-sm w-full sm:w-auto">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-2xl bg-[color:var(--idoc-avatar-bg)] text-[color:var(--idoc-avatar-text)] font-extrabold shadow-sm shrink-0">
                      {myName?.charAt(0) || "U"}
                    </div>
                    <div className="leading-tight min-w-0">
                      <div className="text-sm font-extrabold text-[#2f241a] truncate">
                        {myName}
                      </div>
                      <div className="text-xs text-[color:var(--idoc-text-2)]/85 font-semibold truncate">
                        {myEmail}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 w-full sm:w-auto">
                  <div className="w-full sm:w-auto">
                    <UploadButton
                      onUpload={handleUpload}
                      defaultFolderId={currentFolderId}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 sm:mt-5 h-[1px] w-full bg-white/60" />
          </header>

          <section className="p-4 sm:p-10 space-y-6 sm:space-y-8 bg-[color:var(--idoc-surface-2)]">
            {/* =========================
                FILTERS
                ✅ Mobile: ใช้ <details> พับ/กาง (ไม่กระทบ desktop)
                ✅ Desktop: เหมือนเดิม 100%
            ========================= */}

            {/* Mobile filter (collapsible) */}
            <div className="sm:hidden">
              <details
                className={[
                  "group overflow-hidden border border-[color:var(--idoc-border-soft)] bg-white shadow-sm",
                  "rounded-[1.5rem]",
                  "warp-in",
                ].join(" ")}
                style={delay(160)}
              >
                <summary className="list-none cursor-pointer select-none px-4 py-4 border-b border-[color:var(--idoc-border-soft-2)] bg-gradient-to-r from-white to-[color:var(--idoc-surface-3)]">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-base font-extrabold text-[#2a2017]">
                        ตัวกรองเอกสาร
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#6d5b45] font-medium">
                        แตะเพื่อเปิด/ปิดตัวกรอง
                      </div>
                    </div>
                    <div className="text-xs font-bold text-[#7a654e] uppercase tracking-widest">
                      Filters
                    </div>
                  </div>
                </summary>

                <div className="p-4">
                  <FilterBar
                    quick={quick}
                    setQuick={setQuick}
                    start={start}
                    setStart={setStart}
                    end={end}
                    setEnd={setEnd}
                    search={search}
                    setSearch={setSearch}
                    department={department}
                    setDepartment={setDepartment}
                    status={status}
                    setStatus={setStatus}
                    departments={departmentOptions}
                  />
                </div>
              </details>
            </div>

            {/* Desktop filter (เดิม) */}
            <div
              className={[
                "hidden sm:block group overflow-hidden rounded-[2rem] border border-[color:var(--idoc-border-soft)] bg-[color:var(--idoc-surface)]",
                "shadow-sm transition-all duration-250 transform-gpu",
                "hover:-translate-y-[2px] hover:shadow-[0_18px_44px_rgba(20,10,0,0.12)]",
                "hover:ring-4 hover:ring-[color:var(--idoc-brand-soft)]",
                "warp-in",
              ].join(" ")}
              style={delay(160)}
            >
              <div className="px-6 pt-6 pb-4 border-b border-[color:var(--idoc-border-soft-2)] bg-gradient-to-r from-[color:var(--idoc-surface)] to-[color:var(--idoc-surface-3)]">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#2a2017]">
                      ตัวกรองเอกสาร
                    </h2>
                    <p className="mt-1 text-xs text-[#6d5b45] font-medium">
                      ค้นหาและจัดการเอกสารของคุณ
                    </p>
                  </div>
                  <div className="text-xs font-bold text-[#7a654e] uppercase tracking-widest">
                    Filters
                  </div>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                <FilterBar
                  quick={quick}
                  setQuick={setQuick}
                  start={start}
                  setStart={setStart}
                  end={end}
                  setEnd={setEnd}
                  search={search}
                  setSearch={setSearch}
                  department={department}
                  setDepartment={setDepartment}
                  status={status}
                  setStatus={setStatus}
                  departments={departmentOptions}
                />
              </div>
            </div>

            {/* =========================
                FOLDERS + DOCS
            ========================= */}
            <div
              className={[
                "group overflow-hidden border border-[color:var(--idoc-border-soft)] bg-[color:var(--idoc-surface)] shadow-sm",
                "rounded-[1.5rem] sm:rounded-[2rem]",
                "transition-all duration-250 transform-gpu",
                "hover:-translate-y-[2px] hover:shadow-[0_18px_44px_rgba(20,10,0,0.12)]",
                "hover:ring-4 hover:ring-[color:var(--idoc-brand-soft)]",
                "warp-in",
              ].join(" ")}
              style={delay(250)}
            >
              <FolderToolbar
                breadcrumbs={breadcrumbs.map((b) => ({
                  folderId: b.folderId,
                  folderName: b.folderName,
                }))}
                currentFolderId={currentFolderId}
                canCreate={canCreateFolder}
                onChanged={reloadFolders}
                onNavigate={handleNavigateFolder}
                searchText={folderSearchText}
                onSearchTextChange={setFolderSearchText}
                scopeFilter={folderScopeFilter}
                onScopeFilterChange={setFolderScopeFilter}
                hideEmpty={folderHideEmpty}
                onHideEmptyChange={setFolderHideEmpty}
                layout={folderLayout}
                onLayoutChange={setFolderLayout}
                allowedDeptIds={[...allowedDeptIds]}
              />

              <div className="p-4 sm:p-6">
                <FolderGrid
                  key={currentFolderId ?? "root"}
                  folders={visibleFolders}
                  allFolders={allFolders}
                  folderCounts={folderCounts}
                  departmentMap={deptMapObj}
                  onDropFile={handleDropFile}
                  canManage={canCreateFolder}
                  currentFolderId={currentFolderId}
                  onNavigate={handleNavigateFolder}
                  onFolderClick={handleNavigateFolder}
                  onChanged={reloadFolders}
                  searchText={deferredFolderSearchText}
                  scopeFilter={folderScopeFilter}
                  hideEmpty={folderHideEmpty}
                  layout={folderLayout}
                />

                {visibleFolders.length > 0 && filteredDocs.length > 0 && (
                  <div className="border-t border-[color:var(--idoc-border-soft-2)] my-5 sm:my-6" />
                )}

                {(visibleFolders.length > 0 || filteredDocs.length > 0) && (
                  <h3 className="mb-3 text-xs font-bold text-[#7a654e] uppercase tracking-widest">
                    ไฟล์เอกสาร
                  </h3>
                )}

                {/* ✅ Mobile: ถ้า Table ล้น ให้เลื่อนข้างได้ (ไม่กระทบ desktop) */}
                {/* <div className="idoc-table doc-table-scroll -mx-3 sm:mx-0 overflow-x-auto sm:overflow-visible">
                  <div className="min-w-[980px] sm:min-w-0 px-3 sm:px-0">
                    <DocumentTable
                      rows={filteredDocs}
                      columns={columns}
                      pageSize={pageSize}
                      setPageSize={setPageSize}
                    />
                  </div>
                </div> */}
                {/* ✅ ลบ overflow-x-auto และ min-width ออก เพื่อให้ Table ปรับตัวตามความกว้างหน้าจอ */}
                <div className="idoc-table w-full overflow-hidden">
                  <div className="w-full">
                    <DocumentTable
                      rows={filteredDocs}
                      columns={columns}
                      pageSize={pageSize}
                      setPageSize={setPageSize}

                    />
                  </div>
                </div>

                {visibleFolders.length === 0 && filteredDocs.length === 0 && (
                  <div className="mt-4 flex flex-col items-center justify-center py-12 sm:py-14 text-[color:var(--idoc-text-2)] bg-[color:var(--idoc-surface-2)] rounded-2xl border border-dashed border-[color:var(--idoc-border-dash)]">
                    <div className="text-5xl mb-4 opacity-60">📂</div>
                    <p className="text-base sm:text-lg font-extrabold text-[#2f241a]">
                      โฟลเดอร์นี้ว่างเปล่า
                    </p>
                    <p className="text-sm mt-1 text-[#6d5b45] text-center px-4">
                      ยังไม่มีโฟลเดอร์หรือเอกสารในหน้านี้
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* =========================
                SHARED DOCS
            ========================= */}
            <div
              className={[
                "group overflow-hidden border border-[color:var(--idoc-border-soft)] bg-[color:var(--idoc-surface)] shadow-sm",
                "rounded-[1.5rem] sm:rounded-[2rem]",
                "transition-all duration-250 transform-gpu",
                "hover:-translate-y-[2px] hover:shadow-[0_18px_44px_rgba(20,10,0,0.12)]",
                "hover:ring-4 hover:ring-[color:var(--idoc-brand-soft)]",
                "warp-in",
              ].join(" ")}
              style={delay(340)}
            >
              <div className="px-4 sm:px-6 pt-5 sm:pt-6 pb-4 border-b border-[color:var(--idoc-border-soft-2)] bg-gradient-to-r from-[color:var(--idoc-surface)] to-[color:var(--idoc-surface-3)]">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold text-[color:var(--idoc-text)]">
                      เอกสารที่แชร์ให้ฉัน
                    </h2>
                    <p className="mt-1 text-[11px] sm:text-xs text-[color:var(--idoc-text-2)] font-medium">
                      แสดง{" "}
                      <span className="font-extrabold text-[color:var(--idoc-text)]">
                        {filteredShared.length.toLocaleString()}
                      </span>{" "}
                      รายการ
                      {sharedLoading ? " (กำลังโหลด...)" : ""}
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                    <input
                      value={sharedSearch}
                      onChange={(e) => setSharedSearch(e.target.value)}
                      placeholder="ค้นหาเอกสารที่แชร์..."
                      className={[
                        "h-10 w-full sm:w-[260px] rounded-xl border border-[color:var(--idoc-border-dash)]",
                        "bg-[color:var(--idoc-surface)] px-3 text-sm outline-none",
                        "text-[color:var(--idoc-text)] placeholder:text-[color:var(--idoc-muted-3)]",
                        "focus-visible:ring-4 focus-visible:ring-[color:var(--idoc-brand-soft)] transition-all",
                      ].join(" ")}
                    />
                    <select
                      value={sharedAccess}
                      onChange={(e) => setSharedAccess(e.target.value as any)}
                      className={[
                        "h-10 w-full sm:w-auto rounded-xl border border-[color:var(--idoc-border-dash)]",
                        "bg-[color:var(--idoc-surface)] px-3 text-sm outline-none cursor-pointer",
                        "text-[color:var(--idoc-text)]",
                        "hover:bg-[color:var(--idoc-surface-3)] transition-all",
                      ].join(" ")}
                    >
                      <option value="ทั้งหมด">สิทธิ์ทั้งหมด</option>
                      <option value="view">view</option>
                      <option value="edit">edit</option>
                      <option value="share">share</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-6">
                {!sharedFeatureAvailable ? (
                  <div className="text-center py-10 text-[#6d5b45]">
                    Shared feature not available
                  </div>
                ) : (
                  <div className="idoc-table w-full overflow-hidden">
                    <div className="w-full">
                      <DocumentTable
                        rows={filteredShared}
                        columns={sharedColumns}
                        pageSize={sharedPageSize}
                        setPageSize={setSharedPageSize}
                      />
                    </div>
                  </div>

                )}
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
