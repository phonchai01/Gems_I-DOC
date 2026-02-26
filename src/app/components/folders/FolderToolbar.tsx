"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import {
  ChevronRight,
  FolderPlus,
  Home,
  Pencil,
  MoveRight,
  Trash2,
  Search,
  LayoutGrid,
  List,
  Eye,
  EyeOff,
  Filter,
  X,
} from "lucide-react";

import { API_CONFIG } from "@/api_config";
import { authFetch } from "@/lib/authFetch";

interface FolderItem {
  folderId: number;
  folderName: string;
}

interface FolderFromApi {
  folderId: number;
  folderName: string;
  parentFolderId?: number | null;
  fullPath?: string | null;
  departmentId?: number | null;
  ownerId?: number | null;
}

interface Department {
  departmentId: number;
  departmentName: string;
}

type FolderStats = {
  childFolderCount: number;
  documentCount: number;
};

interface FolderToolbarProps {
  breadcrumbs: FolderItem[];
  currentFolderId: number | null;
  onNavigate: (id: number | null) => void;

  canCreate: boolean;
  canManage?: boolean;

  onChanged?: () => void | Promise<void>;

  searchText?: string;
  onSearchTextChange?: (v: string) => void;

  scopeFilter?: "ALL" | "DEPT" | "CENTRAL" | "MY" | "SHARED";
  onScopeFilterChange?: (
    v: "ALL" | "DEPT" | "CENTRAL" | "MY" | "SHARED",
  ) => void;

  hideEmpty?: boolean;
  onHideEmptyChange?: (v: boolean) => void;

  layout?: "grid" | "row";
  onLayoutChange?: (v: "grid" | "row") => void;

  /**
   * ✅ แนะนำให้ส่งมาจากหน้าแม่ (เช่น MyDocuments)
   * เป็นรายการ departmentId ที่ user เห็นได้ (หลัก+รอง)
   * เพื่อให้ dropdown แผนกใน popup ถูกต้อง 100%
   */
  allowedDeptIds?: number[];
}

function escapeHtml(str: string) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function safeText(res: Response) {
  try {
    return await res.text();
  } catch {
    return "";
  }
}

function readLS(...keys: string[]) {
  if (typeof window === "undefined") return "";
  for (const k of keys) {
    const v = window.localStorage.getItem(k);
    if (v != null && String(v).trim() !== "") return String(v).trim();
  }
  return "";
}

function getRoleFlags() {
  const roleIdRaw = readLS("roleId", "RoleId", "roleID", "RoleID");
  const roleId = Number(roleIdRaw || 0);
  const roleName = readLS("roleName", "RoleName", "role", "Role").toLowerCase();

  const isAdmin = roleId === 1 || roleName.includes("admin");
  const isManager =
    roleId === 2 ||
    roleName.includes("manager") ||
    roleName.includes("หัวหน้า") ||
    roleName.includes("head");

  return { isAdmin, isManager, isAM: isAdmin || isManager };
}

function mapFolder(f: any): FolderFromApi {
  return {
    folderId: f.folderId ?? f.FolderId,
    folderName: f.folderName ?? f.FolderName,
    parentFolderId:
      f.parentFolderId ?? f.ParentFolderId ?? f.parentId ?? f.ParentId ?? null,
    fullPath: f.fullPath ?? f.FullPath,
    departmentId: f.departmentId ?? f.DepartmentId ?? null,
    ownerId: f.ownerUserId ?? f.OwnerUserId ?? null,
  };
}

/**
 * ✅ ใช้ endpoint ที่มีจริงตาม Swagger:
 * GET /api/UserDepartments  -> แล้ว filter ด้วย userId เอาเอง
 */
async function loadAllowedDeptIdsFromApi(myUserId: number): Promise<number[]> {
  try {
    const res = await authFetch(`${API_CONFIG.BASE_URL}UserDepartments`);
    if (!res.ok) return [];

    const raw = await res.json().catch(() => []);
    const list = Array.isArray(raw) ? raw : [];

    const ids = list
      .filter((x: any) => Number(x.userId ?? x.UserId) === Number(myUserId))
      .map((x: any) => Number(x.departmentId ?? x.DepartmentId))
      .filter((n: number) => Number.isFinite(n) && n > 0);

    return Array.from(new Set(ids));
  } catch (err) {
    console.error("❌ loadAllowedDeptIdsFromApi error:", err);
    return [];
  }
}

/**
 * ✅ ไม่เรียก /api/UserDepartments/user/* เลย (กัน 404)
 * ดึง deptId หลัก+รองจาก localStorage แบบ robust
 */
function getDeptIdsFromLocalStorageFallback(myDeptId: number): number[] {
  if (typeof window === "undefined") return myDeptId > 0 ? [myDeptId] : [];

  const out = new Set<number>();
  if (myDeptId > 0) out.add(myDeptId);

  const pushId = (v: any) => {
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) out.add(n);
  };

  const dig = (obj: any) => {
    if (!obj) return;

    if (Array.isArray(obj)) {
      for (const item of obj) {
        if (typeof item === "number" || typeof item === "string") {
          pushId(item);
        } else if (typeof item === "object" && item) {
          pushId(
            item.departmentId ??
              item.DepartmentId ??
              item.deptId ??
              item.DeptId ??
              item.primaryDepartmentId ??
              item.PrimaryDepartmentId ??
              item.secondaryDepartmentId ??
              item.SecondaryDepartmentId,
          );
        }
      }
      return;
    }

    if (typeof obj === "object") {
      pushId(obj.departmentId ?? obj.DepartmentId);
      pushId(obj.primaryDepartmentId ?? obj.PrimaryDepartmentId);
      pushId(obj.secondaryDepartmentId ?? obj.SecondaryDepartmentId);

      dig(
        obj.secondaryDepartmentIds ??
          obj.SecondaryDepartmentIds ??
          obj.secondaryDeptIds ??
          obj.SecondaryDeptIds ??
          obj.secondaryDepartments ??
          obj.SecondaryDepartments,
      );

      dig(
        obj.userDepartments ??
          obj.UserDepartments ??
          obj.departments ??
          obj.Departments,
      );
    }
  };

  const keys = [
    "allowedDeptIds",
    "allowedDepartmentIds",
    "departmentIds",
    "deptIds",
    "secondaryDepartmentIds",
    "secondaryDeptIds",
    "userDepartments",
    "UserDepartments",
    "currentUser",
    "CurrentUser",
    "user",
    "User",
    "me",
    "Me",
    "departmentId",
    "DepartmentId",
    "primaryDepartmentId",
    "PrimaryDepartmentId",
    "secondaryDepartmentId",
    "SecondaryDepartmentId",
  ];

  for (const k of keys) {
    const raw = window.localStorage.getItem(k);
    if (!raw) continue;
    const s = String(raw).trim();
    if (!s) continue;

    if (!s.startsWith("{") && !s.startsWith("[") && s.includes(",")) {
      s.split(",").forEach((x) => pushId(x.trim()));
      continue;
    }

    if (s.startsWith("{") || s.startsWith("[")) {
      try {
        dig(JSON.parse(s));
        continue;
      } catch {
        // ignore
      }
    }

    pushId(s);
  }

  return Array.from(out);
}

function getFolderScopeMeta(
  f: FolderFromApi | null | undefined,
  myUserId: number,
  systemOwnerId: number,
  deptMap: Record<number, string>,
) {
  if (!f) {
    return {
      icon: "📁",
      badge: "ไม่ทราบ",
      badgeClass: "bg-gray-100 text-gray-700 border border-gray-200",
      hint: "",
    };
  }

  const deptId = f.departmentId ?? null;
  const ownerId = f.ownerId ?? null;

  const isDept = deptId != null && deptId > 0;

  // ✅ central: deptId=0 หรือ (dept=null และ owner=null/system)
  const isCentral =
    deptId === 0 ||
    (deptId == null && (ownerId == null || ownerId === systemOwnerId));

  // ✅ personal: dept=null และ owner=me (และไม่ใช่ system)
  const isPersonal =
    deptId == null && ownerId === myUserId && ownerId !== systemOwnerId;

  if (isPersonal) {
    return {
      icon: "🔒",
      badge: "ส่วนตัว",
      badgeClass: "idoc-scope-badge idoc-scope-badge--personal",
      hint: "เห็นได้เฉพาะคุณ",
    };
  }


  if (isDept) {
    const deptName = deptMap[Number(deptId)] || `แผนก #${deptId}`;
    return {
      icon: "🏢",
      badge: deptName,
      badgeClass: "idoc-scope-badge idoc-scope-badge--dept",
      hint: "โฟลเดอร์ของแผนก",
    };
  }

  return {
    icon: "📁",
    badge: "ทั่วไป",
    badgeClass: "idoc-scope-badge idoc-scope-badge--other",
    hint: "",
  };
}

export default function FolderToolbar({
  breadcrumbs,
  currentFolderId,
  onNavigate,
  canCreate,
  canManage = false,
  onChanged,
  searchText,
  onSearchTextChange,
  scopeFilter = "ALL",
  onScopeFilterChange,
  hideEmpty = false,
  onHideEmptyChange,
  layout = "grid",
  onLayoutChange,
  allowedDeptIds,
}: FolderToolbarProps) {
  const [swalOpen, setSwalOpen] = useState(false);

  const { isAdmin, isManager, isAM } = getRoleFlags();

  const myDeptId = (() => {
    const v = Number(readLS("departmentId", "DepartmentId") || 0);
    return Number.isFinite(v) ? v : 0;
  })();

  const myUserId = (() => {
    const v = Number(readLS("userId", "UserId") || 0);
    return Number.isFinite(v) ? v : 0;
  })();

  const systemOwnerId = (() => {
    const v = Number(readLS("systemOwnerUserId", "SystemOwnerUserId") || 1);
    return Number.isFinite(v) ? v : 1;
  })();

  const [foldersFlatCache, setFoldersFlatCache] = useState<FolderFromApi[]>([]);
  const [deptMap, setDeptMap] = useState<Record<number, string>>({});

  // ✅ ดึงแผนกรองจาก API (UserDepartments) เพื่อให้ dropdown เห็น "หลัก+รอง"
  const [apiAllowedDeptIds, setApiAllowedDeptIds] = useState<number[]>([]);

  useEffect(() => {
    if (!myUserId) return;

    // ✅ ถ้าหน้าแม่ส่งมาหลายตัวแล้ว (น่าจะครบ) ก็ไม่ต้องยิง
    const shouldFetch =
      !Array.isArray(allowedDeptIds) || allowedDeptIds.length <= 1;

    if (!shouldFetch) {
      setApiAllowedDeptIds([]);
      return;
    }

    let cancelled = false;

    (async () => {
      const ids = await loadAllowedDeptIdsFromApi(myUserId);
      if (!cancelled) setApiAllowedDeptIds(ids);
    })();

    return () => {
      cancelled = true;
    };
  }, [allowedDeptIds, myUserId]);

  const effectiveAllowedDeptIds = useMemo(() => {
    const s = new Set<number>();

    const addMany = (arr: any) => {
      if (!Array.isArray(arr)) return;
      for (const x of arr) {
        const n = Number(x);
        if (Number.isFinite(n) && n > 0) s.add(n);
      }
    };

    if (myDeptId > 0) s.add(myDeptId);

    // 1) จากหน้าแม่
    addMany(allowedDeptIds);

    // 2) จาก API UserDepartments (แผนกรอง)
    addMany(apiAllowedDeptIds);

    // 3) fallback localStorage
    addMany(getDeptIdsFromLocalStorageFallback(myDeptId));

    return Array.from(s);
  }, [allowedDeptIds, apiAllowedDeptIds, myDeptId]);

  const allowedDeptSet = useMemo(
    () => new Set<number>(effectiveAllowedDeptIds),
    [effectiveAllowedDeptIds],
  );

  // ✅ FIX: options ของ scope filter ให้ตรงกับค่า scopeFilter จริง ๆ
  type ScopeValue = NonNullable<FolderToolbarProps["scopeFilter"]>;

  const scopeOptions = useMemo(() => {
    const base: Array<{ value: ScopeValue; label: string }> = [
      { value: "ALL", label: "ทั้งหมด" },
      { value: "DEPT", label: "🏢 แผนก" },
      { value: "MY", label: "🔒 ส่วนตัวของฉัน" },
      
    ];

    // ✅ โชว์ส่วนกลางเฉพาะ Admin (กันสับสน)
    

    return base;
  }, [isAdmin]);

  const scopeSelectValue = useMemo<ScopeValue>(() => {
    const v = (scopeFilter ?? "ALL") as ScopeValue;
    return scopeOptions.some((o) => o.value === v) ? v : "ALL";
  }, [scopeFilter, scopeOptions]);

  const loadFoldersFlat = useCallback(async (): Promise<FolderFromApi[]> => {
    try {
      const res = await authFetch(`${API_CONFIG.Folder_API_URL}?format=flat`);
      if (!res.ok) return [];
      const raw = await res.json().catch(() => []);
      const list = Array.isArray(raw) ? raw : [];
      return list.map(mapFolder);
    } catch (err) {
      console.error("❌ loadFoldersFlat error:", err);
      return [];
    }
  }, []);

  const loadDepartments = useCallback(async (): Promise<Department[]> => {
    try {
      const res = await authFetch(`${API_CONFIG.BASE_URL}Departments`);
      if (!res.ok) return [];
      const raw = await res.json().catch(() => []);
      return Array.isArray(raw) ? raw : [];
    } catch (err) {
      console.error("❌ loadDepartments error:", err);
      return [];
    }
  }, []);

  const refreshMeta = useCallback(async () => {
    try {
      const [fs, ds] = await Promise.all([
        loadFoldersFlat(),
        loadDepartments(),
      ]);
      setFoldersFlatCache(fs);

      const m: Record<number, string> = {};
      for (const d of ds) m[Number(d.departmentId)] = d.departmentName;
      setDeptMap(m);
    } catch {
      setFoldersFlatCache([]);
      setDeptMap({});
    }
  }, [loadDepartments, loadFoldersFlat]);

  useEffect(() => {
    refreshMeta();
  }, [refreshMeta, breadcrumbs]);

  const folderById = useMemo(() => {
    const mp = new Map<number, FolderFromApi>();
    for (const f of foldersFlatCache) mp.set(f.folderId, f);
    return mp;
  }, [foldersFlatCache]);

  const currentFolder = useMemo(() => {
    if (!currentFolderId) return null;
    return folderById.get(currentFolderId) ?? null;
  }, [currentFolderId, folderById]);

  const currentScope = useMemo(() => {
    return getFolderScopeMeta(currentFolder, myUserId, systemOwnerId, deptMap);
  }, [currentFolder, myUserId, systemOwnerId, deptMap]);

  const getFolderStats = async (id: number): Promise<FolderStats | null> => {
    try {
      const res = await authFetch(`${API_CONFIG.Folder_API_URL}/${id}/stats`);
      if (!res.ok) return null;
      const data = (await res.json().catch(() => ({}))) as Partial<FolderStats>;
      return {
        childFolderCount: Number(data.childFolderCount ?? 0),
        documentCount: Number(data.documentCount ?? 0),
      };
    } catch {
      return null;
    }
  };

  const getPrefix = (f: FolderFromApi) => {
    const meta = getFolderScopeMeta(f, myUserId, systemOwnerId, deptMap);
    return meta.icon ? `${meta.icon} ` : "";
  };

  // ✅ สร้างโฟลเดอร์: Admin/Manager ทำได้, User ทำได้เฉพาะ personal
  const effectiveCanCreate = useMemo(() => {
    if (!canCreate) return false;
    if (swalOpen) return false;

    if (isAM) return true;

    if (currentFolderId == null) return true;

    const f = currentFolder;
    const deptId = f?.departmentId ?? null;
    const ownerId = f?.ownerId ?? null;
    const isPersonal =
      deptId == null && ownerId === myUserId && ownerId !== systemOwnerId;

    return isPersonal;
  }, [
    canCreate,
    swalOpen,
    isAM,
    currentFolderId,
    currentFolder,
    myUserId,
    systemOwnerId,
  ]);

  const buildParentOptionsHtml = (
    list: FolderFromApi[],
    selectedParentId: number | null,
  ) => {
    const filtered = isAM
      ? list
      : list.filter((f) => {
          const deptId = f.departmentId ?? null;
          const ownerId = f.ownerId ?? null;
          return (
            deptId == null && ownerId === myUserId && ownerId !== systemOwnerId
          );
        });

    const hasSelected =
      selectedParentId != null &&
      filtered.some((x) => x.folderId === selectedParentId);

    const selectedForRoot = !hasSelected;

    return (
      `<option value="" ${selectedForRoot ? "selected" : ""}>— สร้างในราก (ไม่ซ้อน) —</option>` +
      filtered
        .map((f) => {
          const label = escapeHtml(f.fullPath || f.folderName);
          const selected = selectedParentId === f.folderId ? "selected" : "";
          const prefix = getPrefix(f);
          return `<option value="${f.folderId}" ${selected}>${prefix}${label}</option>`;
        })
        .join("")
    );
  };

  // ✅ FIX: Manager เห็นเฉพาะ allowedDeptSet (ถ้าว่าง = ไม่โชว์แผนกเลย)
  const buildDeptOptionsHtml = (list: Department[], selectedValue: number) => {
    const personalSel = selectedValue === -1 ? "selected" : "";
    const isManagerOnly = isManager && !isAdmin;

    const filtered = isAdmin
      ? list
      : isManagerOnly
        ? list.filter((d) => allowedDeptSet.has(Number(d.departmentId)))
        : list;

    const deptOptions = filtered
      .map((d) => {
        const id = Number(d.departmentId);
        const sel = id === selectedValue ? "selected" : "";
        return `<option value="${id}" ${sel}>${escapeHtml(d.departmentName)}</option>`;
      })
      .join("");

    const noDeptHint =
      isManagerOnly && filtered.length === 0
        ? `<option value="-999" disabled selected>— ไม่พบแผนกที่คุณมีสิทธิ์ —</option>`
        : "";

    return (
      `<option value="-1" ${personalSel}>🔒 — ส่วนตัวของฉัน (Personal) —</option>` +
      noDeptHint +
      deptOptions
    );
  };

  const handleCreateFolder = async () => {
    if (!effectiveCanCreate || swalOpen) return;
    setSwalOpen(true);

    try {
      const [folderListAll, deptList] = await Promise.all([
        loadFoldersFlat(),
        loadDepartments(),
      ]);

      const parentOptionsHtml = buildParentOptionsHtml(
        folderListAll,
        currentFolderId,
      );

      // ✅ FIX: ค่า default ใน dropdown แผนกให้ปลอดภัยกับ Manager
      const defaultDeptForAM = (() => {
        if (!isAM) return -1;

        if (isAdmin) {
          if (myDeptId && myDeptId > 0) return myDeptId;
          return deptList?.length ? Number(deptList[0].departmentId) : -1;
        }

        // manager-only
        if (myDeptId > 0 && allowedDeptSet.has(myDeptId)) return myDeptId;
        const firstAllowed = effectiveAllowedDeptIds.find((x) =>
          allowedDeptSet.has(Number(x)),
        );
        return firstAllowed ? Number(firstAllowed) : -1;
      })();

      const deptOptionsHtml = buildDeptOptionsHtml(deptList, defaultDeptForAM);

      const result = await Swal.fire({
        title: "",
        width: 540,
        customClass: {
          popup: "swal-folder-popup",
          confirmButton: "swal-confirm-btn",
          cancelButton: "swal-cancel-btn",
          htmlContainer: "sf-html",
        },
        html: `
<style>
  .swal-folder-popup{
    --bg: var(--idoc-surface);
    --text: var(--idoc-text);
    --sub: var(--idoc-text-2);
    --border: var(--idoc-border-soft);
    --input-bg: var(--idoc-surface);
    --accent: var(--idoc-brand);
    --accent-contrast: var(--idoc-on-brand);
    --muted-bg: color-mix(in oklab, var(--idoc-surface-2) 80%, transparent);
    --muted-text: var(--idoc-text-2);
    --icon: color-mix(in oklab, var(--accent) 70%, transparent);
    --shadow: 0 22px 55px color-mix(in oklab, black 14%, transparent);
    --ring: color-mix(in oklab, var(--accent) 18%, transparent);
    --radius: 22px;
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial;
  }
  .swal-folder-popup.is-dark{
    --bg: #0b1220;
    --text: #e5e7eb;
    --sub: rgba(229,231,235,.72);
    --border: rgba(148,163,184,.22);
    --input-bg: rgba(15,23,42,.92);
    --muted-bg: rgba(148,163,184,.14);
    --muted-text: rgba(229,231,235,.72);
    --icon: rgba(244,184,96,.82);
    --shadow: 0 24px 65px rgba(0,0,0,.45);
    --ring: rgba(200,138,65,.22);
  }
  .swal-folder-popup .swal2-header{ display:none !important; }
  .swal-folder-popup.swal2-popup{
    background: var(--bg) !important;
    color: var(--text) !important;
    border-radius: var(--radius) !important;
    box-shadow: var(--shadow) !important;
    border: 1px solid var(--border) !important;
    padding: 16px 18px 14px !important;
  }
  .sf-html.swal2-html-container{ margin:0 !important; padding:0 !important; overflow:visible !important; }
  .sf-head{ display:flex; align-items:center; gap:12px; padding:6px 2px 14px; border-bottom:1px solid var(--border); margin-bottom:14px; }
  .sf-icon{ width:44px; height:44px; display:grid; place-items:center; border-radius:14px; background: rgba(200,138,65,.14); border:1px solid rgba(200,138,65,.22); font-size:20px; flex:0 0 auto; }
  .sf-h1{ font-size:20px; font-weight:900; letter-spacing:-0.2px; color:var(--text); line-height:1.15; }
  .sf-sub{ font-size:12.5px; font-weight:600; color:var(--sub); margin-top:4px; }
  .sf-form{ display:flex; flex-direction:column; gap:14px; text-align:left; }
  .sf-field{ position:relative; display:grid; gap:6px; }
  .sf-label{ font-size:12px; font-weight:800; color:var(--sub); padding-left:4px; }
  .sf-hint{ font-size:12px; color:var(--sub); padding-left:4px; line-height:1.35; }
  .sf-input{
    width:100% !important; height:46px !important; padding:0 12px 0 42px !important;
    border:1px solid var(--border) !important; border-radius:14px !important;
    background:var(--input-bg) !important; color:var(--text) !important;
    outline:none !important; box-shadow:none !important; font-size:14px !important;
    transition:border-color .18s ease, box-shadow .18s ease; appearance:none; box-sizing:border-box !important;
  }
  .sf-input:focus{ border-color: rgba(200,138,65,.55) !important; box-shadow:0 0 0 4px var(--ring) !important; }
  .sf-input:disabled{ opacity:.65; cursor:not-allowed; }
  .sf-icon-left{ position:absolute; left:14px; top:34px; width:18px; height:18px; color:var(--icon); pointer-events:none; }
  .sf-arrow{ position:absolute; right:14px; top:36px; width:16px; height:16px; color:var(--icon); pointer-events:none; }
  .sf-note{ margin-top:2px; padding:10px 12px; border-radius:14px; border:1px dashed var(--border); background: rgba(148,163,184,.08); color:var(--sub); font-size:12px; line-height:1.35; }
  .swal-confirm-btn.swal2-confirm{ border-radius:14px !important; font-weight:900 !important; padding:12px 18px !important; background: var(--accent) !important; color: var(--accent-contrast) !important; box-shadow:0 10px 18px rgba(200,138,65,.28) !important; }
  .swal-cancel-btn.swal2-cancel{ border-radius:14px !important; font-weight:900 !important; padding:12px 18px !important; background: var(--muted-bg) !important; color: var(--muted-text) !important; }
  .swal-cancel-btn.swal2-cancel:hover{ filter: brightness(.98); }
</style>

<div class="sf-head">
  <div class="sf-icon">📁</div>
  <div>
    <div class="sf-h1">สร้างโฟลเดอร์ใหม่</div>
    <div class="sf-sub">กำหนดตำแหน่งและชื่อโฟลเดอร์</div>
  </div>
</div>

<div class="sf-form">
  <div class="sf-field">
    <label class="sf-label">สร้างใต้โฟลเดอร์</label>
    <svg class="sf-icon-left" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>
    <select id="swal-parent" class="sf-input">
      ${parentOptionsHtml}
    </select>
    <svg class="sf-arrow" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" /></svg>
    <div class="sf-hint">* เลือก parent แล้วระบบจะสืบทอดแผนก/เจ้าของจาก parent อัตโนมัติ</div>
  </div>

  ${
    isAM
      ? `
      <div class="sf-field" id="sf-dept-wrap">
        <label class="sf-label">สร้างใน (Admin/Manager)</label>
        <svg class="sf-icon-left" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
        <select id="swal-dept" class="sf-input">
          ${deptOptionsHtml}
        </select>
        <svg class="sf-arrow" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" /></svg>
        <div class="sf-note">
          * เลือก “ส่วนตัวของฉัน” เพื่อสร้างโฟลเดอร์ส่วนตัว<br/>
          * เลือกแผนกเพื่อสร้างโฟลเดอร์ของแผนก (เฉพาะแผนกที่คุณมีสิทธิ์)
          <br/>* ถ้าเลือก parent ช่องนี้จะถูกล็อกอัตโนมัติ
        </div>
      </div>
    `
      : `
      <div class="sf-field">
        <label class="sf-label">สร้างใน</label>
        <svg class="sf-icon-left" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6l4 2" /></svg>
        <select id="swal-scope" class="sf-input">
          <option value="personal" selected>🔒 — ส่วนตัวของฉัน (Personal) —</option>
        </select>
        <svg class="sf-arrow" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" /></svg>
        <div class="sf-note">* ผู้ใช้ทั่วไปสร้างได้เฉพาะโฟลเดอร์ส่วนตัวของตนเอง</div>
      </div>
    `
  }

  <div class="sf-field">
    <label class="sf-label">ชื่อโฟลเดอร์</label>
    <svg class="sf-icon-left" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" /></svg>
    <input id="swal-name" class="sf-input" placeholder="ระบุชื่อโฟลเดอร์..." />
    <div class="sf-hint">เคล็ดลับ: ตั้งชื่อสั้น ชัด เช่น “เอกสารงบประมาณ 2026”</div>
  </div>
</div>
        `,
        showCancelButton: true,
        confirmButtonText: "สร้างโฟลเดอร์",
        cancelButtonText: "ยกเลิก",
        reverseButtons: true,
        allowOutsideClick: false,
        focusConfirm: false,
        didOpen: () => {
          const popup = Swal.getPopup();
          const isDarkNow = document.documentElement.classList.contains("dark");
          if (popup && isDarkNow) popup.classList.add("is-dark");

          const inp = document.getElementById(
            "swal-name",
          ) as HTMLInputElement | null;
          const parentSel = document.getElementById(
            "swal-parent",
          ) as HTMLSelectElement | null;
          const deptSel = document.getElementById(
            "swal-dept",
          ) as HTMLSelectElement | null;

          inp?.focus();

          const syncLock = () => {
            const hasParent = !!(parentSel?.value ?? "").trim();
            if (deptSel) deptSel.disabled = hasParent;
          };

          parentSel?.addEventListener("change", syncLock);
          syncLock();

          inp?.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              Swal.clickConfirm();
            }
          });
        },
        preConfirm: () => {
          const parentSel = document.getElementById(
            "swal-parent",
          ) as HTMLSelectElement | null;
          const deptSel = document.getElementById(
            "swal-dept",
          ) as HTMLSelectElement | null;
          const inp = document.getElementById(
            "swal-name",
          ) as HTMLInputElement | null;

          const name = (inp?.value ?? "").trim();
          const parentVal = (parentSel?.value ?? "").trim();

          if (!name) {
            Swal.showValidationMessage("กรุณากรอกชื่อโฟลเดอร์");
            return;
          }
          if (name.includes("/") || name.includes("\\")) {
            Swal.showValidationMessage("ห้ามใช้ / หรือ \\ ในชื่อโฟลเดอร์");
            return;
          }

          const parentFolderId = parentVal ? Number(parentVal) : null;

          let departmentId: number | null = null;

          if (parentFolderId != null) {
            departmentId = null; // inherit จาก parent
          } else {
            if (isAM) {
              const valRaw = deptSel?.value ?? "-1";
              const val = Number(valRaw);

              if (!Number.isFinite(val) || val === -999) {
                Swal.showValidationMessage(
                  "กรุณาเลือกแผนกที่มีสิทธิ์ หรือเลือก “ส่วนตัวของฉัน”",
                );
                return;
              }

              departmentId = val === -1 ? null : val;

              // ✅ FIX: Manager ต้องอยู่ใน allowed เสมอ (ไม่พึ่ง size check)
              if (!isAdmin && isManager && departmentId && departmentId > 0) {
                if (!allowedDeptSet.has(departmentId)) {
                  Swal.showValidationMessage(
                    "คุณไม่มีสิทธิ์สร้างโฟลเดอร์ในแผนกนี้",
                  );
                  return;
                }
              }
            } else {
              departmentId = null;
            }
          }

          return { name, parentFolderId, departmentId };
        },
      });

      const payload = result.value as
        | {
            name: string;
            parentFolderId: number | null;
            departmentId: number | null;
          }
        | undefined;

      if (!result.isConfirmed || !payload?.name) return;

      Swal.fire({
        title: "กำลังสร้างโฟลเดอร์...",
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading(),
      });

      const res = await authFetch(`${API_CONFIG.Folder_API_URL}/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folderName: payload.name,
          parentFolderId: payload.parentFolderId,
          departmentId: payload.departmentId,
          isISO: false,
        }),
      });

      if (!res.ok) {
        Swal.close();
        const t = await safeText(res);
        await Swal.fire(
          "สร้างไม่สำเร็จ",
          t?.trim() ? t : `Error ${res.status}`,
          "error",
        );
        return;
      }

      let created: any = null;
      try {
        created = await res.json();
      } catch {}

      Swal.close();
      await Swal.fire({
        icon: "success",
        title: "สร้างสำเร็จ",
        timer: 900,
        showConfirmButton: false,
      });

      onNavigate(null);
      await onChanged?.();
      await refreshMeta();
      if (created?.folderId) onNavigate(Number(created.folderId));
    } catch (err: any) {
      const status = err?.status ?? err?.response?.status;
      const apiMsg =
        err?.body?.message ??
        err?.data?.message ??
        err?.message ??
        "คุณไม่มีสิทธิ์สร้างโฟลเดอร์ในแผนกนี้";

      if (status === 403) {
        await Swal.fire({
          icon: "warning",
          title: "ไม่มีสิทธิ์",
          text: apiMsg,
        });
        return;
      }

      await Swal.fire({
        icon: "error",
        title: "ผิดพลาด",
        text: apiMsg || "เกิดข้อผิดพลาดระหว่างสร้างโฟลเดอร์",
      });
    } finally {
      setSwalOpen(false);
    }
  };

  const handleRenameCurrent = async () => {
    if (!canManage || !currentFolderId) return;
    setSwalOpen(true);
    try {
      const list = await loadFoldersFlat();
      const current = list.find((f) => f.folderId === currentFolderId);
      const currentName = current?.folderName ?? "";
      const result = await Swal.fire({
        title: "เปลี่ยนชื่อโฟลเดอร์",
        input: "text",
        inputValue: currentName,
        inputPlaceholder: "ชื่อใหม่",
        showCancelButton: true,
        confirmButtonText: "บันทึก",
        cancelButtonText: "ยกเลิก",
        reverseButtons: true,
        inputValidator: (v) => {
          const name = (v ?? "").trim();
          if (!name) return "กรุณากรอกชื่อโฟลเดอร์";
          if (name.includes("/") || name.includes("\\"))
            return "ห้ามใช้ / หรือ \\";
          return null;
        },
      });
      const newName = (result.value ?? "").trim();
      if (!result.isConfirmed || !newName) return;

      const res = await authFetch(
        `${API_CONFIG.Folder_API_URL}/${currentFolderId}/rename`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ folderName: newName }),
        },
      );
      if (res.status === 403)
        return Swal.fire(
          "ไม่มีสิทธิ์",
          "คุณไม่มีสิทธิ์แก้ชื่อโฟลเดอร์นี้",
          "warning",
        );
      if (res.status === 409)
        return Swal.fire("ชื่อซ้ำ", "มีโฟลเดอร์ชื่อนี้อยู่แล้ว", "warning");
      if (!res.ok)
        return Swal.fire("แก้ชื่อไม่สำเร็จ", `Error ${res.status}`, "error");

      await Swal.fire({
        icon: "success",
        title: "บันทึกแล้ว",
        timer: 800,
        showConfirmButton: false,
      });
      await onChanged?.();
      await refreshMeta();
    } finally {
      setSwalOpen(false);
    }
  };

  const handleMoveCurrent = async () => {
    if (!canManage || !currentFolderId) return;
    setSwalOpen(true);
    try {
      const list = await loadFoldersFlat();
      const current = list.find((f) => f.folderId === currentFolderId);
      const currentPath = (
        current?.fullPath ||
        current?.folderName ||
        ""
      ).trim();
      const currentPrefix = currentPath ? `${currentPath}/` : "";
      const candidates = list.filter((f) => {
        if (f.folderId === currentFolderId) return false;
        const p = (f.fullPath || f.folderName || "").trim();
        if (!currentPath) return true;
        if (p === currentPath) return false;
        if (p.startsWith(currentPrefix)) return false;
        return true;
      });

      const optionsHtml =
        `<option value="">— ย้ายไปไว้ที่ราก (ไม่ซ้อน) —</option>` +
        candidates
          .map((f) => {
            const label = escapeHtml(f.fullPath || f.folderName);
            const prefix = getPrefix(f);
            return `<option value="${f.folderId}">${prefix}${label}</option>`;
          })
          .join("");

      const result = await Swal.fire({
        title: "ย้ายโฟลเดอร์",
        width: 560,
        customClass: { popup: "swal-folder-popup" },
        html: `
          <style>
            .swal-folder-popup .swal2-html-container{ overflow-x:hidden; }
            .swal-folder-popup .swal-folder-form{ display:grid; grid-template-columns: 140px 1fr; align-items:center; gap:14px 16px; text-align:left; }
            .swal-folder-popup .swal-label{ font-size:14px; font-weight:600; margin:0; white-space:nowrap; }
            .swal-folder-popup .swal-control{ width:100% !important; margin:0 !important; height:42px !important; line-height:42px !important; padding:0 12px !important; border-radius:8px !important; }
          </style>
          <div class="swal-folder-form">
            <div class="swal-label">ย้ายไปไว้ใต้</div>
            <select id="swal-dest" class="swal2-select swal-control">${optionsHtml}</select>
            <div class="swal-label">โฟลเดอร์ที่ย้าย</div>
            <div style="font-size:14px; font-weight:600; line-height:1.4;">${escapeHtml(
              currentPath || `ID ${currentFolderId}`,
            )}</div>
          </div>
        `,
        showCancelButton: true,
        confirmButtonText: "ย้าย",
        cancelButtonText: "ยกเลิก",
        reverseButtons: true,
        preConfirm: () => {
          const sel = document.getElementById(
            "swal-dest",
          ) as HTMLSelectElement | null;
          const v = (sel?.value ?? "").trim();
          return { parentFolderId: v ? Number(v) : null };
        },
      });

      if (!result.isConfirmed) return;
      const dest = result.value as { parentFolderId: number | null };

      Swal.fire({ title: "กำลังย้าย...", didOpen: () => Swal.showLoading() });
      const res = await authFetch(
        `${API_CONFIG.Folder_API_URL}/${currentFolderId}/move`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ parentFolderId: dest.parentFolderId }),
        },
      );

      if (res.status === 403) {
        Swal.close();
        return Swal.fire("ไม่มีสิทธิ์", "", "warning");
      }
      if (res.status === 409) {
        Swal.close();
        return Swal.fire("ย้ายไม่ได้", "ชื่อซ้ำ", "warning");
      }
      if (!res.ok) {
        Swal.close();
        return Swal.fire("ย้ายไม่สำเร็จ", `Error ${res.status}`, "error");
      }

      Swal.close();
      await Swal.fire({
        icon: "success",
        title: "ย้ายแล้ว",
        timer: 900,
        showConfirmButton: false,
      });
      await onChanged?.();
      await refreshMeta();
      onNavigate(currentFolderId);
    } finally {
      setSwalOpen(false);
    }
  };

  const handleDeleteCurrent = async () => {
    if (!canManage || !currentFolderId) return;
    setSwalOpen(true);
    try {
      const list = await loadFoldersFlat();
      const current = list.find((f) => f.folderId === currentFolderId);
      const label =
        current?.fullPath || current?.folderName || `ID ${currentFolderId}`;
      const stats = await getFolderStats(currentFolderId);
      const childFolders = stats?.childFolderCount ?? 0;
      const docs = stats?.documentCount ?? 0;
      const hasInside = childFolders > 0 || docs > 0;

      const confirm = await Swal.fire({
        icon: hasInside ? "warning" : "question",
        title: "ลบโฟลเดอร์",
        html:
          `ต้องการลบ <b>${escapeHtml(label)}</b> จริงๆ ใช่ไหม?` +
          (hasInside
            ? `<br/><small>มี ${childFolders} โฟลเดอร์, ${docs} ไฟล์ข้างใน</small>`
            : ""),
        showCancelButton: true,
        confirmButtonText: hasInside ? "ลบทั้งหมด" : "ลบ",
        cancelButtonText: "ยกเลิก",
        reverseButtons: true,
      });

      if (!confirm.isConfirmed) return;
      const res = await authFetch(
        `${API_CONFIG.Folder_API_URL}/${currentFolderId}/delete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ blockIfHasDocuments: true }),
        },
      );

      if (res.status === 403) return Swal.fire("ไม่มีสิทธิ์", "", "warning");
      if (res.status === 409)
        return Swal.fire("ลบไม่ได้", "มีเอกสารอยู่", "warning");
      if (!res.ok)
        return Swal.fire("ลบไม่สำเร็จ", `Error ${res.status}`, "error");

      await Swal.fire({
        icon: "success",
        title: "ลบแล้ว",
        timer: 900,
        showConfirmButton: false,
      });
      await onChanged?.();
      await refreshMeta();
      onNavigate(null);
    } finally {
      setSwalOpen(false);
    }
  };

  return (
    <div className="border-b border-[color:var(--idoc-border-soft)] bg-[color:var(--idoc-surface-2)] px-6 py-4 transition-all">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <h2 className="text-lg font-bold text-[color:var(--idoc-text)] flex items-center gap-2">
              รายการเอกสาร
              {currentFolderId !== null && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${currentScope.badgeClass}`}
                  title={currentScope.hint || ""}
                >
                  <span>{currentScope.icon}</span>
                  <span>{currentScope.badge}</span>
                </span>
              )}
            </h2>
            <p className="text-xs text-[color:var(--idoc-text-2)]">
              ตำแหน่ง:{" "}
              <span className="font-semibold text-[color:var(--idoc-brand)]">
                {currentFolderId === null
                  ? "Root"
                  : breadcrumbs[breadcrumbs.length - 1]?.folderName}
              </span>
            </p>

            <p className="text-[11px] text-[color:var(--idoc-text-2)] mt-1">
              <span className="mr-2">🏢 แผนก</span>
              <span className="mr-2">🔒 My</span>
              
            </p>
          </div>

          <div className="flex items-center gap-2">
            {canManage && currentFolderId !== null && (
              <>
                <button
                  onClick={handleMoveCurrent}
                  className="group flex items-center gap-2 rounded-xl bg-[color:var(--idoc-surface)] border border-[color:var(--idoc-border-soft-2)] px-3 py-2 text-sm font-semibold text-[color:var(--idoc-text)] shadow-sm hover:bg-[color:var(--idoc-surface-2)] active:scale-95 transition-all"
                >
                  <MoveRight className="h-4 w-4" /> <span>ย้าย</span>
                </button>
                <button
                  onClick={handleRenameCurrent}
                  className="group flex items-center gap-2 rounded-xl bg-[color:var(--idoc-surface)] border border-[color:var(--idoc-border-soft-2)] px-3 py-2 text-sm font-semibold text-[color:var(--idoc-text)] shadow-sm hover:bg-[color:var(--idoc-surface-2)] active:scale-95 transition-all"
                >
                  <Pencil className="h-4 w-4" /> <span>แก้ชื่อ</span>
                </button>
                <button
                  onClick={handleDeleteCurrent}
                  className="group flex items-center gap-2 rounded-xl bg-[color:var(--idoc-surface)] border border-[color:color-mix(in_oklab,var(--idoc-danger)_35%,transparent)] px-3 py-2 text-sm font-semibold text-[color:var(--idoc-danger)] shadow-sm hover:bg-[color:color-mix(in_oklab,var(--idoc-danger)_12%,transparent)] active:scale-95 transition-all"
                >
                  <Trash2 className="h-4 w-4" /> <span>ลบ</span>
                </button>
              </>
            )}

            {effectiveCanCreate && (
              <button
                onClick={handleCreateFolder}
                className="group flex items-center gap-2 rounded-xl bg-[color:var(--idoc-surface)] border border-[color:var(--idoc-border-soft-2)] px-4 py-2 text-sm font-semibold text-[color:var(--idoc-text)] shadow-sm hover:bg-[color:var(--idoc-brand)] hover:text-[color:var(--idoc-on-brand)] hover:border-[color:var(--idoc-brand)] active:scale-95 transition-all duration-200"
              >
                <FolderPlus className="h-4 w-4 group-hover:text-[color:var(--idoc-on-brand)] transition-colors" />
                <span>สร้างโฟลเดอร์</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
          <div className="relative flex-1 group">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[color:var(--idoc-text-2)] group-focus-within:text-[color:var(--idoc-brand)] transition-colors">
              <Search className="h-4 w-4" />
            </div>
            <input
              type="text"
              value={searchText ?? ""}
              onChange={(e) => onSearchTextChange?.(e.target.value)}
              placeholder="ค้นหาชื่อโฟลเดอร์..."
              className="w-full h-10 pl-9 pr-8 rounded-xl border border-[color:var(--idoc-border-soft)] bg-[color:var(--idoc-surface)] text-sm text-[color:var(--idoc-text)] placeholder:text-[color:var(--idoc-muted-3)] outline-none focus:border-[color:var(--idoc-brand)] focus:ring-4 focus:ring-[color:var(--idoc-brand-soft)] transition-all"
            />
            {searchText && (
              <button
                onClick={() => onSearchTextChange?.("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-[color:var(--idoc-surface-3)] text-[color:var(--idoc-text-2)]"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            <div className="relative shrink-0">
              <div className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[color:var(--idoc-text-2)] pointer-events-none">
                <Filter className="h-3.5 w-3.5" />
              </div>

              {/* ✅ FIX: value/options ต้องตรง union "ALL|DEPT|CENTRAL|MY|SHARED" */}
              <select
                value={scopeSelectValue}
                onChange={(e) => onScopeFilterChange?.(e.target.value as any)}
                className="h-10 pl-8 pr-8 rounded-xl border border-[color:var(--idoc-border-soft)] bg-[color:var(--idoc-surface)] text-sm font-medium text-[color:var(--idoc-text)] outline-none focus:border-[color:var(--idoc-brand)] cursor-pointer appearance-none min-w-[150px]"
              >
                {scopeOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>

              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[color:var(--idoc-text-2)] pointer-events-none">
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </div>
            </div>

            <div className="w-[1px] h-6 bg-[color:var(--idoc-border-soft-2)] mx-1 shrink-0" />

            <button
              onClick={() => onHideEmptyChange?.(!hideEmpty)}
              className={`shrink-0 h-10 px-3 flex items-center gap-2 rounded-xl border text-sm font-medium transition-all ${
                hideEmpty
                  ? "bg-[color:color-mix(in_oklab,var(--idoc-brand)_10%,transparent)] border-[color:var(--idoc-brand)] text-[color:var(--idoc-brand-dark)]"
                  : "bg-[color:var(--idoc-surface)] border-[color:var(--idoc-border-soft)] text-[color:var(--idoc-text-2)] hover:text-[color:var(--idoc-text)] hover:bg-[color:var(--idoc-surface-2)]"
              }`}
              title={hideEmpty ? "แสดงทั้งหมด" : "ซ่อนโฟลเดอร์เปล่า"}
            >
              {hideEmpty ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">
                {hideEmpty ? "ซ่อนว่าง" : "แสดงว่าง"}
              </span>
            </button>

            <div className="flex bg-[color:var(--idoc-surface)] border border-[color:var(--idoc-border-soft)] rounded-xl p-1 shrink-0">
              <button
                onClick={() => onLayoutChange?.("grid")}
                className={`p-1.5 rounded-lg transition-all ${
                  layout === "grid"
                    ? "bg-[color:var(--idoc-surface-3)] text-[color:var(--idoc-text)] shadow-sm"
                    : "text-[color:var(--idoc-muted-3)] hover:text-[color:var(--idoc-text-2)]"
                }`}
                title="มุมมองตาราง"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                onClick={() => onLayoutChange?.("row")}
                className={`p-1.5 rounded-lg transition-all ${
                  layout === "row"
                    ? "bg-[color:var(--idoc-surface-3)] text-[color:var(--idoc-text)] shadow-sm"
                    : "text-[color:var(--idoc-muted-3)] hover:text-[color:var(--idoc-text-2)]"
                }`}
                title="มุมมองรายการ"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-[color:color-mix(in_oklab,var(--idoc-surface)_60%,transparent)] border border-[color:var(--idoc-border-soft)] p-1.5 shadow-inner scrollbar-hide">
          <button
            onClick={() => onNavigate(null)}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-sm transition-all ${
              currentFolderId === null
                ? "bg-[color:color-mix(in_oklab,var(--idoc-brand)_14%,transparent)] font-bold text-[color:var(--idoc-text)] shadow-sm"
                : "text-[color:var(--idoc-text-2)] hover:bg-[color:color-mix(in_oklab,var(--idoc-text)_6%,transparent)] hover:text-[color:var(--idoc-text)]"
            }`}
          >
            <Home className="h-3.5 w-3.5" /> หน้าแรก
          </button>

          {breadcrumbs.map((crumb, index) => {
            const f = folderById.get(crumb.folderId);
            const meta = getFolderScopeMeta(
              f,
              myUserId,
              systemOwnerId,
              deptMap,
            );
            return (
              <div
                key={crumb.folderId}
                className="flex items-center whitespace-nowrap animate-fadeIn"
              >
                <ChevronRight className="h-4 w-4 text-[color:color-mix(in_oklab,var(--idoc-text)_28%,transparent)] mx-1" />
                <button
                  onClick={() => onNavigate(crumb.folderId)}
                  className={`px-3 py-1.5 rounded-md text-sm transition-all ${
                    index === breadcrumbs.length - 1
                      ? "bg-[color:color-mix(in_oklab,var(--idoc-brand)_14%,transparent)] font-bold text-[color:var(--idoc-text)] shadow-sm"
                      : "text-[color:var(--idoc-text-2)] hover:bg-[color:color-mix(in_oklab,var(--idoc-text)_6%,transparent)] hover:text-[color:var(--idoc-text)]"
                  }`}
                  title={meta.hint || ""}
                >
                  <span className="mr-1">{meta.icon}</span> {crumb.folderName}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
