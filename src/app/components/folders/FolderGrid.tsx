"use client";

import React, { useCallback, useMemo, useState, useDeferredValue } from "react";
import Swal from "sweetalert2";
import {
  Folder,
  MoreVertical,
  ChevronDown,
  ChevronUp,
  Lock,
} from "lucide-react"; // ✅ เพิ่ม Lock icon
import { DepartmentBadge } from "../../components/department/DepartmentBadge";
import { API_CONFIG } from "@/api_config";

export interface FolderFromApi {
  folderId: number;
  folderName: string;
  parentFolderId?: number | null;
  fullPath?: string | null;
  departmentId?: number | null;
  ownerUserId?: number | null;
}

type FolderStats = {
  childFolderCount: number;
  documentCount: number;
};

interface FolderGridProps {
  folders: FolderFromApi[];
  folderCounts?: Record<number, number>;
  allFolders?: any[];
  departmentMap?: Record<number, string>;
  onFolderClick?: (id: number | null) => void;
  onDropFile?: (docId: number, targetFolderId: number) => void;
  canManage?: boolean;
  onChanged?: () => void | Promise<void>;
  currentFolderId?: number | null;
  onNavigate?: (id: number | null) => void;
  searchText?: string;
  scopeFilter?: "ALL" | "DEPT" | "CENTRAL" | "MY" | "SHARED";
  hideEmpty?: boolean;
  layout?: "grid" | "row";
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

function getToken() {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("token") || localStorage.getItem("Token") || "";
}

async function apiFetch(url: string, init: RequestInit = {}) {
  const token = getToken();

  const headers = new Headers(init.headers as any);
  if (!headers.has("Accept")) headers.set("Accept", "application/json");
  if (token && !headers.has("Authorization"))
    headers.set("Authorization", `Bearer ${token}`);

  return fetch(url, {
    ...init,
    headers,
    cache: "no-store",
  });
}

function toNumOrNull(v: any): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function pickAny(obj: any, keys: string[]) {
  for (const k of keys) {
    const v = obj?.[k];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return null;
}

function mapFolder(f: any): FolderFromApi {
  const departmentRaw = pickAny(f, [
    "departmentId",
    "DepartmentId",
    "DepartmentID",
    "departmentID",
    "deptId",
    "DeptId",
  ]);

  const ownerRaw = pickAny(f, [
    "ownerUserId",
    "OwnerUserId",
    "OwnerUserID",
    "ownerId",
    "OwnerId",
  ]);

  const parentRaw = pickAny(f, [
    "parentFolderId",
    "ParentFolderId",
    "ParentFolderID",
    "parentId",
    "ParentId",
  ]);

  const fullPathRaw = pickAny(f, ["fullPath", "FullPath", "path", "Path"]);

  return {
    folderId: Number(pickAny(f, ["folderId", "FolderId"]) ?? 0),
    folderName: String(pickAny(f, ["folderName", "FolderName"]) ?? ""),
    parentFolderId: toNumOrNull(parentRaw),
    fullPath: (fullPathRaw as any) ?? null,
    departmentId: toNumOrNull(departmentRaw),
    ownerUserId: toNumOrNull(ownerRaw),
  };
}

function normDepId(v: number | null | undefined) {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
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

function getMeUserId(): number | null {
  if (typeof window === "undefined") return null;

  const direct =
    localStorage.getItem("userId") ||
    localStorage.getItem("UserId") ||
    localStorage.getItem("userid");

  const n = Number(direct);
  if (Number.isFinite(n) && n > 0) return n;

  const token = getToken();
  if (token) {
    const payload = decodeJwtPayload(token);
    const id = Number(
      payload?.userId ??
        payload?.UserId ??
        payload?.id ??
        payload?.Id ??
        payload?.nameid ??
        payload?.sub,
    );
    if (Number.isFinite(id) && id > 0) return id;
  }

  return null;
}

type FolderKind = "dept" | "central" | "personal" | "shared" | "unknown";
type PickKind = "ROOT" | "CENTRAL" | "MY" | "SHARED" | "DEPT";

/**
 * ✅ FIX #2: เพิ่ม shared ให้เกิดได้จริง
 * - deptId>0 => dept
 * - owner null หรือ owner=system => central (system/central)
 * - owner=me => personal (MY)
 * - owner!=me (แต่มี owner) => shared (โฟลเดอร์คนอื่นที่เราเห็นได้เพราะ permission)
 */
function getFolderKind(
  folder: FolderFromApi,
  meUserId: number | null,
  systemOwnerId: number,
) {
  const depId = normDepId(folder.departmentId);
  const ownerId = folder.ownerUserId ?? null;

  if (depId > 0) return { kind: "dept" as FolderKind, tag: "DEPT" as PickKind };

  // system/central folder
  if (ownerId == null || ownerId === systemOwnerId)
    return { kind: "central" as FolderKind, tag: "CENTRAL" as PickKind };

  // my personal folder
  if (meUserId != null && ownerId === meUserId)
    return { kind: "personal" as FolderKind, tag: "MY" as PickKind };

  // shared folder (owner เป็นคนอื่น แต่เราเห็นได้)
  if (meUserId != null && ownerId != null && ownerId !== meUserId)
    return { kind: "shared" as FolderKind, tag: "SHARED" as PickKind };

  return { kind: "unknown" as FolderKind, tag: "ROOT" as PickKind };
}

function isDescendantOf(
  candidateId: number,
  ancestorId: number,
  byId: Record<number, FolderFromApi>,
) {
  let cur: FolderFromApi | undefined = byId[candidateId];
  let safety = 0;

  while (cur && safety++ < 64) {
    const pid: number | null = cur.parentFolderId ?? null;
    if (pid == null) return false;
    if (pid === ancestorId) return true;

    const next: FolderFromApi | undefined = byId[pid];
    if (!next) return false;

    cur = next;
  }
  return false;
}

function buildDisplayPath(
  folder: FolderFromApi,
  byId: Record<number, FolderFromApi>,
  meUserId: number | null,
  departmentMap: Record<number, string>,
  systemOwnerId: number = 1,
) {
  const parts: string[] = [];
  let cur: FolderFromApi | undefined = folder;
  let safety = 0;

  while (cur && safety++ < 32) {
    parts.push(cur.folderName || `ID ${cur.folderId}`);

    const pid: number | null = cur.parentFolderId ?? null;
    if (pid == null) break;

    const next: FolderFromApi | undefined = byId[pid];
    if (!next) break;

    cur = next;
  }

  parts.reverse();

  const folderScope = getFolderKind(folder, meUserId, systemOwnerId);
  const depId = normDepId(folder.departmentId);
  const ownerId = folder.ownerUserId ?? null;

  if (folderScope.kind === "dept") {
    const depName = departmentMap[depId] || `Dept ${depId}`;
    return `DEPT:${depName} / ${parts.join(" / ")}`;
  }

  // ✅ แสดงผล: central/system -> "ส่วนตัว"
  if (folderScope.kind === "central") return `ส่วนตัว / ${parts.join(" / ")}`;

  if (folderScope.kind === "personal") return `MY / ${parts.join(" / ")}`;

  if (folderScope.kind === "shared")
    return `SHARED${ownerId ? `(#${ownerId})` : ""} / ${parts.join(" / ")}`;

  return parts.join(" / ");
}

type UiMeta = {
  tag: string;
  tagClass: string;
  main: string;
  sub: string;
  full: string;
};

function labelToUi(label: string): UiMeta {
  const full = label || "";
  const cleanSplit = (prefix: string) => {
    const rest = full.replace(prefix, "").trim();
    const parts = rest
      .split(" / ")
      .map((x) => x.trim())
      .filter(Boolean);
    return {
      main: parts[0] || rest || "-",
      sub: parts.slice(1).join(" / "),
    };
  };

  if (full.startsWith("DEPT:")) {
    const rest = full.slice(5).trim();
    const parts = rest
      .split(" / ")
      .map((x) => x.trim())
      .filter(Boolean);
    return {
      tag: "DEPT",
      tagClass: "dept",
      main: parts[0] || rest || "-",
      sub: parts.slice(1).join(" / "),
      full,
    };
  }

  // ✅ ดักจับคำว่า "ส่วนตัว" หรือ "CENTRAL"
  if (full.startsWith("ส่วนตัว") || full.startsWith("CENTRAL")) {
    const prefix = full.startsWith("ส่วนตัว") ? "ส่วนตัว /" : "CENTRAL /";
    const { main, sub } = cleanSplit(prefix);
    return { tag: "ส่วนตัว", tagClass: "central", main, sub, full };
  }

  if (full.startsWith("MY")) {
    const { main, sub } = cleanSplit("MY /");
    return { tag: "MY", tagClass: "my", main, sub, full };
  }
  if (full.startsWith("SHARED")) {
    const head = full.split(" / ")[0] || "SHARED";
    const { main, sub } = cleanSplit(`${head} /`);
    return { tag: head, tagClass: "shared", main, sub, full };
  }

  const parts = full
    .split(" / ")
    .map((x) => x.trim())
    .filter(Boolean);
  return {
    tag: "FOLDER",
    tagClass: "other",
    main: parts[0] || full || "-",
    sub: parts.slice(1).join(" / "),
    full,
  };
}

/** ✅ ไม่เรียก Swal.disableConfirmButton/enableConfirmButton */
function setConfirmEnabledInPopup(popup: HTMLElement, enabled: boolean) {
  const btn =
    (popup.querySelector(".swal2-confirm") as HTMLButtonElement | null) ??
    (typeof (Swal as any).getConfirmButton === "function"
      ? ((Swal as any).getConfirmButton() as HTMLButtonElement | null)
      : null);

  if (!btn) return;
  btn.disabled = !enabled;
  btn.style.opacity = enabled ? "1" : "0.6";
  btn.style.cursor = enabled ? "pointer" : "not-allowed";
}

type FolderAction = "rename" | "move" | "delete";

export default function FolderGrid({
  folders,
  folderCounts = {},
  allFolders,
  departmentMap = {},
  onFolderClick,
  onDropFile,
  canManage = false,
  onChanged,
  currentFolderId = null,
  onNavigate,

  searchText = "",
  scopeFilter = "ALL",
  hideEmpty = false,
  layout = "grid",
}: FolderGridProps) {
  const [swalOpen, setSwalOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const INITIAL_LIMIT = 14; // โชว์ 2 แถว (จอใหญ่สุด 7 คอลัมน์ x 2)

  const canDrop = canManage && typeof onDropFile === "function";
  const meId = useMemo(() => getMeUserId(), []);

  // ✅ เพิ่มตัวแปรนี้ เพื่อดึง ID ของ Admin/System
  const systemOwnerId = useMemo(() => {
    if (typeof window === "undefined") return 1;
    const v = Number(
      localStorage.getItem("systemOwnerUserId") ||
        localStorage.getItem("SystemOwnerUserId") ||
        1,
    );
    return Number.isFinite(v) ? v : 1;
  }, []);

  const q = useDeferredValue(String(searchText || "").trim().toLowerCase());

  // ✅ Responsive font sizes (ชนะ CSS เดิมแน่นอน)
  const FONT = useMemo(
    () => ({
      title: "clamp(10px, 2.4vw, 12px)",
      pill: "clamp(9px, 2.3vw, 11px)",
      name: "clamp(11px, 2.9vw, 14px)",
      count: "clamp(10px, 2.4vw, 12px)",
      showBtn: "clamp(12px, 2.6vw, 14px)",
    }),
    [],
  );

  /**
   * ✅ FIX #1: normalize "folders" จาก props เสมอ
   * เพราะบางครั้ง API/หน้าอื่นส่ง ownerId/OwnerUserId มา ทำให้ ownerUserId เป็น undefined
   * แล้ว getFolderKind ตีเป็น central ทันที (User จะเพี้ยน)
   */
  const normFolders = useMemo(() => {
    const list = Array.isArray(folders) ? folders : [];
    return list.map(mapFolder).filter((x) => x.folderId > 0);
  }, [folders]);

  const filteredFolders = useMemo(() => {
    // ✅ clone ก่อน เพื่อไม่ให้ sort ไปแก้ array ที่มาจาก props
    let visibleFolders: FolderFromApi[] = [...normFolders];

    const searchTextLower = q;

    // 1) Filter ตาม scope
    if (scopeFilter !== "ALL") {
      visibleFolders = visibleFolders.filter((folder) => {
        const folderKind = getFolderKind(folder, meId, systemOwnerId).kind;
        if (scopeFilter === "DEPT") return folderKind === "dept";
        if (scopeFilter === "CENTRAL") return folderKind === "central";
        if (scopeFilter === "MY") return folderKind === "personal";
        if (scopeFilter === "SHARED") return folderKind === "shared";
        return true;
      });
    }

    // 2) ซ่อนโฟลเดอร์ว่าง
    if (hideEmpty) {
      visibleFolders = visibleFolders.filter(
        (folder) => (folderCounts[folder.folderId] || 0) > 0,
      );
    }

    // 3) ค้นหาจากชื่อโฟลเดอร์
    if (searchTextLower) {
      visibleFolders = visibleFolders.filter((folder) =>
        String(folder.folderName || "").toLowerCase().includes(searchTextLower),
      );
    }

    // ✅ ฟังก์ชันจัดลำดับประเภทโฟลเดอร์ (ยิ่งน้อยยิ่งมาก่อน)
    const getKindPriority = (kind: FolderKind) => {
      if (kind === "dept") return 0; // DEPT มาก่อน
      if (kind === "personal") return 1; // MY
      if (kind === "central") return 2; // ส่วนตัว (central/system)
      if (kind === "shared") return 3; // shared
      return 9;
    };

    // ✅ ชื่อแผนก (เอาไว้ sort ในกลุ่ม DEPT)
    const getDepartmentNameLower = (folder: FolderFromApi) => {
      const departmentId = normDepId(folder.departmentId);
      return String(
        departmentMap?.[departmentId] || `Dept ${departmentId}`,
      ).toLowerCase();
    };

    // ✅ กรณีมีการค้นหา: ให้เรียงตามชื่ออย่างเดียว
    if (searchTextLower) {
      visibleFolders.sort((folderA, folderB) => {
        const nameA = String(folderA.folderName || "").toLowerCase();
        const nameB = String(folderB.folderName || "").toLowerCase();
        const byName = nameA.localeCompare(nameB, "th");
        if (byName !== 0) return byName;
        return (folderA.folderId || 0) - (folderB.folderId || 0);
      });
      return visibleFolders;
    }

    // ✅ กรณีไม่ค้นหา: จัดกลุ่มตามชนิด
    visibleFolders.sort((folderA, folderB) => {
      const kindA = getFolderKind(folderA, meId, systemOwnerId).kind;
      const kindB = getFolderKind(folderB, meId, systemOwnerId).kind;

      const priorityA = getKindPriority(kindA);
      const priorityB = getKindPriority(kindB);
      if (priorityA !== priorityB) return priorityA - priorityB;

      // DEPT: sort ตามชื่อแผนกก่อน
      if (kindA === "dept" && kindB === "dept") {
        const deptA = getDepartmentNameLower(folderA);
        const deptB = getDepartmentNameLower(folderB);
        const byDept = deptA.localeCompare(deptB, "th");
        if (byDept !== 0) return byDept;
      }

      // ภายในกลุ่ม: sort ตามชื่อโฟลเดอร์
      const nameA = String(folderA.folderName || "").toLowerCase();
      const nameB = String(folderB.folderName || "").toLowerCase();
      const byName = nameA.localeCompare(nameB, "th");
      if (byName !== 0) return byName;

      return (folderA.folderId || 0) - (folderB.folderId || 0);
    });

    return visibleFolders;
  }, [
    normFolders,
    folderCounts,
    scopeFilter,
    hideEmpty,
    q,
    meId,
    systemOwnerId,
    departmentMap,
  ]);

  const shouldLimit = !q && !showAll;
  const displayFolders = shouldLimit
    ? filteredFolders.slice(0, INITIAL_LIMIT)
    : filteredFolders;
  const hasMore = !q && filteredFolders.length > INITIAL_LIMIT;

  if (!Array.isArray(filteredFolders) || filteredFolders.length === 0)
    return null;

  const swalBaseClass = { popup: "idoc-swal-folder" as const };

  const loadFoldersFlat = async (opts?: {
    forceFetch?: boolean;
  }): Promise<FolderFromApi[]> => {
    if (!opts?.forceFetch && Array.isArray(allFolders) && allFolders.length) {
      return allFolders.map(mapFolder).filter((x) => x.folderId > 0);
    }
    const res = await apiFetch(`${API_CONFIG.Folder_API_URL}?format=flat`);
    if (!res.ok) return [];
    const raw = await res.json().catch(() => []);
    const list = Array.isArray(raw) ? raw : [];
    return list.map(mapFolder).filter((x) => x.folderId > 0);
  };

  const getFolderStats = async (id: number): Promise<FolderStats | null> => {
    try {
      const res = await apiFetch(`${API_CONFIG.Folder_API_URL}/${id}/stats`);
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

  const renameFolder = async (folderId: number) => {
    if (swalOpen) return;
    setSwalOpen(true);
    try {
      const list = await loadFoldersFlat();
      const current = list.find((f) => f.folderId === folderId);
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
        allowOutsideClick: false,
        customClass: swalBaseClass,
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

      const res = await apiFetch(
        `${API_CONFIG.Folder_API_URL}/${folderId}/rename`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ folderName: newName }),
        },
      );

      if (res.status === 403) {
        await Swal.fire({
          icon: "warning",
          title: "ไม่มีสิทธิ์",
          text: "เฉพาะ Admin เท่านั้นที่แก้ชื่อได้",
          customClass: swalBaseClass,
        });
        return;
      }
      if (res.status === 409) {
        await Swal.fire({
          icon: "warning",
          title: "ชื่อซ้ำ",
          text: "มีโฟลเดอร์ชื่อนี้อยู่แล้วในตำแหน่งนี้",
          customClass: swalBaseClass,
        });
        return;
      }
      if (!res.ok) {
        const msg = (await safeText(res)).trim();
        await Swal.fire({
          icon: "error",
          title: "แก้ชื่อไม่สำเร็จ",
          text: msg || `เกิดข้อผิดพลาด (${res.status})`,
          customClass: swalBaseClass,
        });
        return;
      }

      await Swal.fire({
        icon: "success",
        title: "บันทึกแล้ว",
        timer: 800,
        showConfirmButton: false,
        customClass: swalBaseClass,
      });
      await onChanged?.();
    } finally {
      setSwalOpen(false);
    }
  };

  const showDeptMismatch = async () => {
    await Swal.fire({
      icon: "warning",
      title: "ย้ายโฟลเดอร์ไม่ได้",
      text: "โฟลเดอร์อยู่ต่างแผนกกัน ไม่สามารถย้ายได้",
      confirmButtonText: "เข้าใจแล้ว",
      customClass: swalBaseClass,
    });
  };

  const showScopeMismatch = async () => {
    await Swal.fire({
      icon: "warning",
      title: "ย้ายโฟลเดอร์ไม่ได้",
      text: "โฟลเดอร์อยู่คนละประเภท (DEPT / ส่วนตัว / MY / SHARED) หรือคนละเจ้าของ",
      confirmButtonText: "เข้าใจแล้ว",
      customClass: swalBaseClass,
    });
  };

  const moveFolder = async (folderId: number) => {
    if (swalOpen) return;
    setSwalOpen(true);

    try {
      const list = await loadFoldersFlat({ forceFetch: true });

      const byId: Record<number, FolderFromApi> = list.reduce(
        (acc, f) => {
          acc[f.folderId] = f;
          return acc;
        },
        {} as Record<number, FolderFromApi>,
      );

      const current = byId[folderId];

      const currentDisplay = current
        ? buildDisplayPath(current, byId, meId, departmentMap, systemOwnerId)
        : `ID ${folderId}`;

      const allowSameScope = (f: FolderFromApi) => {
        if (!current) return true;

        const curDep = normDepId(current.departmentId);
        const dstDep = normDepId(f.departmentId);

        if (curDep > 0) return dstDep === curDep;

        if (dstDep !== 0) return false;

        const curKind = getFolderKind(current, meId, systemOwnerId).kind;
        const dstKind = getFolderKind(f, meId, systemOwnerId).kind;
        if (curKind !== dstKind) return false;

        if (curKind === "central") return true;

        const curOwner = current.ownerUserId ?? null;
        const dstOwner = f.ownerUserId ?? null;
        if (curOwner == null || dstOwner == null) return false;
        return curOwner === dstOwner;
      };

      const rawCandidates = list.filter((f) => {
        if (f.folderId === folderId) return false;
        if (!allowSameScope(f)) return false;
        if (isDescendantOf(f.folderId, folderId, byId)) return false;
        return true;
      });

      const candidates = rawCandidates
        .map((f) => {
          const label = buildDisplayPath(
            f,
            byId,
            meId,
            departmentMap,
            systemOwnerId,
          );
          const pk = label.startsWith("DEPT:")
            ? ("DEPT" as PickKind)
            : label.startsWith("ส่วนตัว") || label.startsWith("CENTRAL")
              ? ("CENTRAL" as PickKind)
              : label.startsWith("MY")
                ? ("MY" as PickKind)
                : label.startsWith("SHARED")
                  ? ("SHARED" as PickKind)
                  : ("DEPT" as PickKind);
          return { ...f, __label: label, __pickKind: pk };
        })
        .sort((a, b) => String(a.__label).localeCompare(String(b.__label)));

      type PickItem = { id: number | null; label: string; kind: PickKind };

      const pickItems: PickItem[] = [
        { id: null, label: "ย้ายไปไว้ที่ราก (ไม่ซ้อน)", kind: "ROOT" },
        ...candidates.map((f) => ({
          id: f.folderId,
          label: String((f as any).__label),
          kind: (f as any).__pickKind as PickKind,
        })),
      ];

      const curDepId = normDepId(current?.departmentId);
      const depName =
        curDepId > 0 ? departmentMap[curDepId] || `Dept ${curDepId}` : "";
      const curKindTag = current
        ? getFolderKind(current, meId, systemOwnerId).tag
        : ("DEPT" as PickKind);

      const groupOrder: PickKind[] = ["ROOT", curKindTag];

      const groupTitle: Record<PickKind, string> = {
        ROOT: "ปลายทาง",
        CENTRAL: "🔒 ส่วนตัว (Personal)",
        MY: "MY (ของฉัน)",
        SHARED: "SHARED (ที่แชร์มา)",
        DEPT: depName ? `DEPT (${depName})` : "DEPT (แผนก)",
      };

      const labelById = new Map<string, string>();
      labelById.set("", "ราก (ไม่ซ้อน)");
      for (const it of pickItems) {
        const idStr = it.id == null ? "" : String(it.id);
        labelById.set(idStr, it.label);
      }

      const listHtml = groupOrder
        .map((g) => {
          const items = pickItems.filter((x) => x.kind === g);
          if (!items.length) return "";

          const rows = items
            .map((x) => {
              const idStr = x.id == null ? "" : String(x.id);
              const meta =
                x.kind === "ROOT"
                  ? ({
                      tag: "ROOT",
                      tagClass: "root",
                      main: "ราก (ไม่ซ้อน)",
                      sub: "",
                      full: "ราก (ไม่ซ้อน)",
                    } as UiMeta)
                  : labelToUi(x.label);

              const searchKey = escapeHtml(meta.full.toLowerCase());

              return `
                <button type="button"
                  class="swal-pick-item"
                  data-id="${idStr}"
                  data-search="${searchKey}">
                  <span class="swal-pill swal-pill-${meta.tagClass}">${escapeHtml(meta.tag)}</span>
                  <span class="swal-pick-lines">
                    <span class="swal-main">${escapeHtml(meta.main)}</span>
                    ${meta.sub ? `<span class="swal-sub">${escapeHtml(meta.sub)}</span>` : ""}
                  </span>
                </button>
              `;
            })
            .join("");

          return `
            <div class="swal-pick-group" data-group="${g}">
              <div class="swal-pick-group-title">${escapeHtml(groupTitle[g])}</div>
              <div class="swal-pick-group-items">${rows}</div>
            </div>
          `;
        })
        .join("");

      const result = await Swal.fire({
        title: "ย้ายโฟลเดอร์",
        width: 820,
        customClass: {
          popup: "idoc-swal-folder swal-folder-popup",
        },
        html: `
          <style>
            .swal-folder-popup .swal2-html-container{ overflow:hidden; }

            .swal-folder-popup .swal-folder-form{
              display:grid;
              grid-template-columns: 160px 1fr;
              gap:14px 16px;
              text-align:left;
              align-items:start;
            }
            .swal-folder-popup .swal-label{
              font-size:14px; font-weight:900;
              color: var(--idoc-folder-muted);
              padding-top:10px; white-space:nowrap;
            }
            .swal-folder-popup .swal-path{
              font-size:13px; font-weight:900; line-height:1.45;
              color: var(--idoc-folder-text);
              background: var(--idoc-folder-surface-2);
              border:1px solid var(--idoc-folder-border);
              border-radius:14px;
              padding:10px 12px;
              word-break:break-word;
            }
            .swal-folder-popup .swal-hint{
              margin-top:6px;
              font-size:12px;
              color: var(--idoc-folder-muted);
              font-weight:700;
            }
            .swal-folder-popup .swal-search{
              width:100%;
              height:44px;
              border-radius:12px;
              border:1px solid var(--idoc-folder-border);
              background: var(--idoc-folder-surface);
              padding:0 12px;
              font-weight:800;
              outline:none;
              color: var(--idoc-folder-text);
            }
            .swal-folder-popup .swal-search:focus{
              border-color: var(--idoc-folder-accent);
              box-shadow: 0 0 0 3px var(--idoc-folder-accent-soft);
            }
            .swal-folder-popup .swal-pick-wrap{
              border:1px solid var(--idoc-folder-border);
              border-radius:16px;
              background: var(--idoc-folder-surface);
              overflow:hidden;
            }
            .swal-folder-popup .swal-pick-scroll{
              max-height:360px;
              overflow:auto;
              padding:10px;
            }
            .swal-folder-popup .swal-pick-group-title{
              font-size:12px;
              font-weight:900;
              color: var(--idoc-folder-muted);
              letter-spacing:.08em;
              text-transform:uppercase;
              padding:10px 10px 6px;
            }
            .swal-folder-popup .swal-pick-item{
              width:100%;
              display:grid;
              grid-template-columns: auto 1fr;
              gap:10px;
              align-items:start;
              text-align:left;
              padding:10px 12px;
              border-radius:14px;
              border:1px solid transparent;
              background:transparent;
              cursor:pointer;
              font-weight:900;
              color: var(--idoc-folder-text);
            }
            .swal-folder-popup .swal-pick-item:hover{
              background: var(--idoc-folder-hover);
              border-color: var(--idoc-folder-border-strong);
            }
            .swal-folder-popup .swal-pick-item.is-selected{
              background: var(--idoc-folder-accent);
              border-color: var(--idoc-folder-accent);
              color: #fff;
            }
            .swal-folder-popup .swal-pill{
              display:inline-flex;
              align-items:center;
              height:22px;
              padding:0 10px;
              border-radius:999px;
              font-size:11px;
              font-weight:900;
              letter-spacing:.02em;
              border:1px solid var(--idoc-folder-border);
              user-select:none;
            }
            .swal-folder-popup .swal-pill-root{ background: var(--idoc-folder-root-bg); color: var(--idoc-folder-root-text); border-color: var(--idoc-folder-root-bg); }
            .swal-folder-popup .swal-pill-central{ background: var(--idoc-folder-pill-central-bg); color: var(--idoc-folder-pill-central-text); }
            .swal-folder-popup .swal-pill-my{ background: var(--idoc-folder-pill-my-bg); color: var(--idoc-folder-pill-my-text); }
            .swal-folder-popup .swal-pill-shared{ background: var(--idoc-folder-pill-shared-bg); color: var(--idoc-folder-pill-shared-text); }
            .swal-folder-popup .swal-pill-dept{ background: var(--idoc-folder-pill-dept-bg); color: var(--idoc-folder-pill-dept-text); }
            .swal-folder-popup .swal-pill-other{ background: var(--idoc-folder-pill-other-bg); color: var(--idoc-folder-pill-other-text); }

            .swal-folder-popup .swal-pick-lines{
              display:flex;
              flex-direction:column;
              gap:2px;
              min-width:0;
            }
            .swal-folder-popup .swal-main{
              font-size:13px;
              line-height:1.25;
              word-break:break-word;
            }
            .swal-folder-popup .swal-sub{
              font-size:12px;
              font-weight:800;
              color: var(--idoc-folder-muted);
              line-height:1.25;
              word-break:break-word;
            }
            .swal-folder-popup .swal-pick-item.is-selected .swal-sub{
              color: rgba(255,255,255,.9);
            }
            .swal-folder-popup .swal-selected{
              margin-top:10px;
              padding:10px 12px;
              border-radius:14px;
              background: var(--idoc-folder-selected-bg);
              color: var(--idoc-folder-selected-text);
              font-weight:900;
              font-size:12.5px;
            }
          </style>

          <div class="swal-folder-form">
            <div class="swal-label">ย้ายไปไว้ใต้</div>
            <div>
              <input id="swal-search" class="swal-search" placeholder="ค้นหาโฟลเดอร์ปลายทาง..." />
              <div class="swal-pick-wrap" style="margin-top:10px;">
                <div id="swal-pick-scroll" class="swal-pick-scroll">
                  ${listHtml}
                </div>
              </div>
              <input id="swal-dest" type="hidden" value="" />
              <div id="swal-selected" class="swal-selected">ปลายทาง: ราก (ไม่ซ้อน)</div>
            </div>

            <div class="swal-label">โฟลเดอร์ที่ย้าย</div>
            <div class="swal-path" title="${escapeHtml(currentDisplay)}">
              ${escapeHtml(currentDisplay)}
              <div class="swal-hint">* ปลายทางถูกคัดเฉพาะ scope ที่ย้ายได้แล้ว</div>
            </div>
          </div>
        `,
        showCancelButton: true,
        confirmButtonText: "ย้าย",
        cancelButtonText: "ยกเลิก",
        reverseButtons: true,
        allowOutsideClick: false,
        focusConfirm: false,

        didOpen: () => {
          const search = document.getElementById(
            "swal-search",
          ) as HTMLInputElement | null;
          const hidden = document.getElementById(
            "swal-dest",
          ) as HTMLInputElement | null;
          const selectedBox = document.getElementById(
            "swal-selected",
          ) as HTMLDivElement | null;
          const root = document.getElementById(
            "swal-pick-scroll",
          ) as HTMLDivElement | null;

          if (!hidden || !selectedBox || !root) return;

          const setSelected = (idStr: string) => {
            hidden.value = idStr;
            const label = labelById.get(idStr) || "ราก (ไม่ซ้อน)";
            selectedBox.textContent = `ปลายทาง: ${label}`;

            root
              .querySelectorAll(".swal-pick-item")
              .forEach((el) => el.classList.remove("is-selected"));
            const btn = root.querySelector(
              `.swal-pick-item[data-id="${idStr}"]`,
            ) as HTMLButtonElement | null;
            if (btn) btn.classList.add("is-selected");
          };

          setSelected("");

          root.addEventListener("click", (e) => {
            const t = e.target as HTMLElement;
            const btn = t.closest(
              ".swal-pick-item",
            ) as HTMLButtonElement | null;
            if (!btn) return;
            const idStr = btn.getAttribute("data-id") ?? "";
            setSelected(idStr);
          });

          search?.addEventListener("input", () => {
            const q = (search.value || "").trim().toLowerCase();
            const items = root.querySelectorAll(".swal-pick-item");

            items.forEach((el) => {
              const key = (el.getAttribute("data-search") ?? "").toLowerCase();
              (el as HTMLElement).style.display =
                !q || key.includes(q) ? "" : "none";
            });

            root.querySelectorAll(".swal-pick-group").forEach((g) => {
              const anyVisible = Array.from(
                g.querySelectorAll(".swal-pick-item"),
              ).some((x) => (x as HTMLElement).style.display !== "none");
              (g as HTMLElement).style.display = anyVisible ? "" : "none";
            });
          });

          setTimeout(() => search?.focus(), 0);
        },

        preConfirm: () => {
          const v =
            (document.getElementById("swal-dest") as HTMLInputElement | null)
              ?.value ?? "";
          return { parentFolderId: v ? Number(v) : null };
        },
      });

      if (!result.isConfirmed) return;
      const dest = result.value as { parentFolderId: number | null } | undefined;
      if (!dest) return;

      if (dest.parentFolderId) {
        const target = byId[dest.parentFolderId];
        const curDep = normDepId(current?.departmentId);
        const dstDep = normDepId(target?.departmentId);

        if (current && target && curDep !== dstDep) {
          await showDeptMismatch();
          return;
        }

        if (current && target && curDep === 0 && dstDep === 0) {
          const curKind = getFolderKind(current, meId, systemOwnerId).kind;
          const dstKind = getFolderKind(target, meId, systemOwnerId).kind;

          if (curKind !== dstKind) {
            await showScopeMismatch();
            return;
          }

          const curOwner = current.ownerUserId ?? null;
          const dstOwner = target.ownerUserId ?? null;
          if (
            curKind !== "central" &&
            curOwner &&
            dstOwner &&
            curOwner !== dstOwner
          ) {
            await showScopeMismatch();
            return;
          }
        }
      }

      Swal.fire({
        title: "กำลังย้ายโฟลเดอร์...",
        allowOutsideClick: false,
        allowEscapeKey: false,
        customClass: swalBaseClass,
        didOpen: () => Swal.showLoading(),
      });

      const res = await apiFetch(
        `${API_CONFIG.Folder_API_URL}/${folderId}/move`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ parentFolderId: dest.parentFolderId }),
        },
      );

      Swal.close();

      if (res.status === 403) {
        await Swal.fire({
          icon: "warning",
          title: "ไม่มีสิทธิ์",
          text: "เฉพาะ Admin เท่านั้นที่ย้ายได้",
          customClass: swalBaseClass,
        });
        return;
      }
      if (res.status === 409) {
        await Swal.fire({
          icon: "warning",
          title: "ย้ายไม่ได้",
          text: "ชื่อโฟลเดอร์ซ้ำในตำแหน่งปลายทาง",
          customClass: swalBaseClass,
        });
        return;
      }
      if (res.status === 400) {
        const msg = (await safeText(res)).trim();
        if (msg.toLowerCase().includes("department mismatch")) {
          await showDeptMismatch();
          return;
        }
        await Swal.fire({
          icon: "error",
          title: "ย้ายไม่สำเร็จ",
          text: msg || "ข้อมูลไม่ถูกต้อง",
          customClass: swalBaseClass,
        });
        return;
      }
      if (!res.ok) {
        const msg = (await safeText(res)).trim();
        await Swal.fire({
          icon: "error",
          title: "ย้ายไม่สำเร็จ",
          text: msg || `เกิดข้อผิดพลาด (${res.status})`,
          customClass: swalBaseClass,
        });
        return;
      }

      await Swal.fire({
        icon: "success",
        title: "ย้ายแล้ว",
        timer: 900,
        showConfirmButton: false,
        customClass: swalBaseClass,
      });
      await onChanged?.();

      if (currentFolderId === folderId) onNavigate?.(folderId);
    } finally {
      setSwalOpen(false);
    }
  };

  const deleteFolder = async (folderId: number) => {
    if (swalOpen) return;

    setSwalOpen(true);
    try {
      const list = await loadFoldersFlat();
      const current = list.find((f) => f.folderId === folderId);
      const label =
        current?.fullPath || current?.folderName || `ID ${folderId}`;

      const stats = await getFolderStats(folderId);
      const childFolders = stats?.childFolderCount ?? 0;
      const docs = stats?.documentCount ?? 0;
      const hasInside = childFolders > 0 || docs > 0;

      const confirm = await Swal.fire({
        icon: hasInside ? "warning" : "question",
        title: "ลบโฟลเดอร์",
        customClass: swalBaseClass,
        html: `
          <div style="text-align:left; line-height:1.55;">
            <div>ต้องการลบ <b>${escapeHtml(label)}</b> ออกจากฐานข้อมูลจริงๆ ใช่ไหม?</div>
            ${
              hasInside
                ? `<hr style="margin:10px 0; opacity:.2" />
                   <div>ภายในมี:</div>
                   <ul style="margin:6px 0 0 18px;">
                     <li><b>${childFolders}</b> โฟลเดอร์ย่อย</li>
                     <li><b>${docs}</b> ไฟล์</li>
                   </ul>
                   <div style="margin-top:8px; font-size:12px; opacity:.85;">
                     * ถ้ามีไฟล์อยู่ ระบบอาจบังคับให้ย้าย/ลบไฟล์ก่อน
                   </div>`
                : ""
            }
          </div>
        `,
        showCancelButton: true,
        confirmButtonText: hasInside ? "ลบทั้งหมด" : "ลบ",
        cancelButtonText: "ยกเลิก",
        reverseButtons: true,
        allowOutsideClick: false,
      });

      if (!confirm.isConfirmed) return;

      const res = await apiFetch(
        `${API_CONFIG.Folder_API_URL}/${folderId}/delete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ blockIfHasDocuments: true }),
        },
      );

      if (res.status === 403) {
        await Swal.fire({
          icon: "warning",
          title: "ไม่มีสิทธิ์",
          text: "เฉพาะ Admin เท่านั้นที่ลบได้",
          customClass: swalBaseClass,
        });
        return;
      }
      if (res.status === 409) {
        await Swal.fire({
          icon: "warning",
          title: "ลบไม่ได้",
          text: "โฟลเดอร์นี้มีเอกสารอยู่ (ย้าย/ลบเอกสารก่อน)",
          customClass: swalBaseClass,
        });
        return;
      }
      if (!res.ok) {
        const msg = (await safeText(res)).trim();
        await Swal.fire({
          icon: "error",
          title: "ลบไม่สำเร็จ",
          text: msg || `เกิดข้อผิดพลาด (${res.status})`,
          customClass: swalBaseClass,
        });
        return;
      }

      await Swal.fire({
        icon: "success",
        title: "ลบแล้ว",
        timer: 900,
        showConfirmButton: false,
        customClass: swalBaseClass,
      });
      await onChanged?.();

      if (currentFolderId === folderId) onNavigate?.(null);
    } finally {
      setSwalOpen(false);
    }
  };

  const pickFolderAction = async (
    folder: FolderFromApi,
  ): Promise<FolderAction | null> => {
    const popupTitle = `จัดการโฟลเดอร์`;
    const sub = folder.folderName || `ID ${folder.folderId}`;

    const result = await Swal.fire({
      title: popupTitle,
      width: 560,
      showCancelButton: true,
      confirmButtonText: "ถัดไป",
      cancelButtonText: "ยกเลิก",
      reverseButtons: true,
      allowOutsideClick: false,
      focusConfirm: false,
      customClass: { popup: "idoc-swal-folder swal-folder-action-popup" },
      html: `
        <style>
          .swal-folder-action-popup .swal2-html-container{ text-align:left; }

          .sw-act-wrap{ display:flex; flex-direction:column; gap:10px; margin-top:6px; }
          .sw-act-sub{
            margin-top:2px;
            font-size:12px;
            color: var(--idoc-folder-muted);
            font-weight:800;
          }
          .sw-act-grid{ display:grid; grid-template-columns: 1fr; gap:10px; }

          .sw-opt{
            width:100%;
            border:1px solid var(--idoc-folder-border);
            border-radius:14px;
            background: var(--idoc-folder-surface);
            padding:12px 12px;
            cursor:pointer;
            display:flex;
            align-items:center;
            justify-content:space-between;
            gap:10px;
            font-weight:900;
            color: var(--idoc-folder-text);
          }
          .sw-opt:hover{
            background: var(--idoc-folder-hover);
            border-color: var(--idoc-folder-border-strong);
          }
          .sw-opt.is-active{
            background: var(--idoc-folder-accent);
            border-color: var(--idoc-folder-accent);
            color:#fff;
          }
          .sw-opt small{ font-weight:800; color: var(--idoc-folder-muted); }
          .sw-opt.is-active small{ color: rgba(255,255,255,.9); }
          .sw-hidden{ display:none; }
        </style>

        <div class="sw-act-wrap">
          <div>
            <div style="font-weight:900; color:var(--idoc-folder-text);">${escapeHtml(sub)}</div>
            <div class="sw-act-sub">เลือกการทำรายการก่อน แล้วค่อยกด “ถัดไป”</div>
          </div>

          <input id="sw-folder-action" class="sw-hidden" value="" />

          <div class="sw-act-grid">
            <button type="button" class="sw-opt" data-value="rename">
              <span>เปลี่ยนชื่อ</span>
              <small>แก้ชื่อโฟลเดอร์</small>
            </button>

            <button type="button" class="sw-opt" data-value="move">
              <span>ย้าย</span>
              <small>ย้ายไปโฟลเดอร์อื่น</small>
            </button>

            <button type="button" class="sw-opt" data-value="delete">
              <span>ลบ</span>
              <small>ย้ายไปถังขยะ/ลบ</small>
            </button>
          </div>
        </div>
      `,
      didOpen: () => {
        const popup = Swal.getPopup();
        if (!popup) return;

        setConfirmEnabledInPopup(popup, false);

        const actionEl = popup.querySelector(
          "#sw-folder-action",
        ) as HTMLInputElement | null;
        const opts = Array.from(
          popup.querySelectorAll(".sw-opt"),
        ) as HTMLButtonElement[];

        if (!actionEl || !opts.length) return;

        const setActive = (value: string) => {
          actionEl.value = value;
          opts.forEach((b) =>
            b.classList.toggle("is-active", b.dataset.value === value),
          );
          setConfirmEnabledInPopup(popup, true);
        };

        opts.forEach((b) => {
          b.addEventListener("click", () =>
            setActive(String(b.dataset.value || "")),
          );
        });
      },
      preConfirm: () => {
        const v =
          (
            document.querySelector(
              ".swal2-popup #sw-folder-action",
            ) as HTMLInputElement | null
          )?.value ?? "";
        return { action: v };
      },
    });

    if (!result.isConfirmed) return null;
    const action = String((result.value as any)?.action || "");
    if (action !== "rename" && action !== "move" && action !== "delete")
      return null;
    return action as FolderAction;
  };

  const handleFolderAction = async (folder: FolderFromApi) => {
    if (!canManage || swalOpen) return;

    const action = await pickFolderAction(folder);
    if (!action) return;

    if (action === "rename") return renameFolder(folder.folderId);
    if (action === "move") return moveFolder(folder.folderId);
    if (action === "delete") return deleteFolder(folder.folderId);
  };

  const pillMeta = (f: FolderFromApi) => {
    const k = getFolderKind(f, meId, systemOwnerId).kind;
    if (k === "dept") return { text: "DEPT", kind: "dept" as const };

    // ✅ แสดงคำว่า "ส่วนตัว" แทน Central
    if (k === "central") return { text: "ส่วนตัว", kind: "central" as const };

    if (k === "personal") return { text: "MY", kind: "my" as const };

    // ✅ รองรับ SHARED
    if (k === "shared") return { text: "SHARED", kind: "shared" as const };

    return { text: "FOLDER", kind: "other" as const };
  };

  return (
    <div className="mb-8 select-none w-full overflow-x-hidden">
      <h3
        className="idoc-foldergrid-title mb-3 font-bold uppercase tracking-widest pl-1"
        style={{ fontSize: FONT.title }}
      >
        Folders ({filteredFolders.length})
      </h3>

      <div
        className={
          layout === "grid"
            ? [
                // ✅ Base: 2 cols กันเบียดบนมือถือจอเล็กมาก
                "grid grid-cols-2",
                "min-[420px]:grid-cols-3",
                "sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7",
                "gap-2 sm:gap-4",
              ].join(" ")
            : "flex flex-col gap-2"
        }
      >
        {displayFolders.map((folder) => {
          const count = folderCounts[folder.folderId] || 0;

          const depId = normDepId(folder.departmentId);
          const depName =
            depId > 0 ? departmentMap[depId] || `Dept ${depId}` : null;

          const pill = pillMeta(folder);

          return (
            <div
              key={folder.folderId}
              onDoubleClick={() => onFolderClick?.(folder.folderId)}
              onDragOver={
                canDrop
                  ? (e) => {
                      e.preventDefault();
                      const el = e.currentTarget as HTMLDivElement;
                      el.style.transform = "scale(1.04)";
                      el.style.borderColor = "var(--idoc-folder-accent)";
                      el.style.backgroundColor = "var(--idoc-folder-drop-bg)";
                      el.style.boxShadow = "var(--idoc-folder-drop-shadow)";
                    }
                  : undefined
              }
              onDragLeave={
                canDrop
                  ? (e) => {
                      const el = e.currentTarget as HTMLDivElement;
                      el.style.transform = "";
                      el.style.borderColor = "";
                      el.style.backgroundColor = "";
                      el.style.boxShadow = "";
                    }
                  : undefined
              }
              onDrop={
                canDrop
                  ? (e) => {
                      e.preventDefault();
                      const el = e.currentTarget as HTMLDivElement;
                      el.style.transform = "";
                      el.style.borderColor = "";
                      el.style.backgroundColor = "";
                      el.style.boxShadow = "";

                      const docId = e.dataTransfer.getData(
                        "application/my-app-doc-id",
                      );
                      if (docId) onDropFile?.(Number(docId), folder.folderId);
                    }
                  : undefined
              }
              className={[
                "idoc-folder-card",
                "group relative flex flex-col items-center justify-center",
                // ✅ ให้สมดุลบนมือถือ: ยังเป็น square แต่ไม่บีบเกิน
                "aspect-square sm:aspect-auto",
                // ✅ padding ยืดหยุ่น
                "p-2 min-[420px]:p-2.5 sm:p-5",
                "rounded-2xl border",
                "cursor-pointer transition-all duration-200",
                "min-w-0 overflow-hidden",
              ].join(" ")}
            >
              <div className="absolute top-2 left-2">
                <span
                  className="idoc-folder-pill"
                  data-kind={pill.kind}
                  title={
                    pill.text === "SHARED" && folder.ownerUserId
                      ? `แชร์มาจากผู้ใช้ #${folder.ownerUserId}`
                      : pill.text
                  }
                  style={{ fontSize: FONT.pill }}
                >
                  {pill.text}
                  {pill.text === "SHARED" && folder.ownerUserId
                    ? ` #${folder.ownerUserId}`
                    : ""}
                </span>
              </div>

              <div className="idoc-folder-icon-wrap mb-1.5 sm:mb-3 p-2 sm:p-3 rounded-full group-hover:scale-110 transition-transform duration-300">
                {/* ✅ เปลี่ยนไอคอนเป็นแม่กุญแจ (Lock) หากเป็นส่วนตัว (central) */}
                {pill.kind === "central" ? (
                  <Lock className="idoc-folder-icon h-6 w-6 sm:h-8 sm:w-8" />
                ) : (
                  <Folder className="idoc-folder-icon h-6 w-6 sm:h-8 sm:w-8" />
                )}
              </div>

              <div className="w-full text-center min-w-0">
                <p
                  className={[
                    "idoc-folder-name font-semibold px-1 mb-1.5 sm:mb-2",
                    "min-w-0 max-w-full",
                    // ✅ 2-line clamp: อ่านง่ายกว่า truncate
                    "[display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] overflow-hidden",
                  ].join(" ")}
                  style={{ fontSize: FONT.name, lineHeight: 1.18 }}
                  title={folder.folderName}
                >
                  {folder.folderName}
                </p>

                <div className="flex flex-col items-center gap-1 sm:flex-wrap sm:flex-row sm:justify-center sm:gap-1.5 min-w-0">
                  {depId > 0 && (
                    <div className="max-w-[110px] min-[380px]:max-w-[140px] sm:max-w-none overflow-hidden scale-[0.95] sm:scale-100">
                      <DepartmentBadge deptName={depName || "-"} />
                    </div>
                  )}

                  <span
                    className="idoc-folder-count"
                    style={{ fontSize: FONT.count }}
                  >
                    {count.toLocaleString()} ไฟล์
                  </span>
                </div>
              </div>

              {canManage && (
                <div
                  className={[
                    "absolute top-1.5 right-1.5 sm:top-2 sm:right-2 transition-all duration-200",
                    "opacity-100",
                    "sm:opacity-0 sm:group-hover:opacity-100",
                  ].join(" ")}
                >
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleFolderAction(folder);
                    }}
                    className={[
                      "idoc-folder-actionbtn",
                      "h-9 w-9 sm:h-8 sm:w-8",
                      "flex items-center justify-center rounded-full border",
                      "transition-colors",
                    ].join(" ")}
                    disabled={swalOpen}
                    aria-disabled={swalOpen}
                    aria-label="จัดการโฟลเดอร์"
                    title="จัดการโฟลเดอร์"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {hasMore && (
        <div className="mt-6 flex justify-center">
          <button
            onClick={() => setShowAll(!showAll)}
            className="group flex items-center gap-2 px-5 py-2.5 rounded-full bg-white border border-gray-200 font-bold text-gray-600 hover:bg-gray-50 hover:text-blue-600 hover:border-blue-200 transition-all shadow-sm"
            style={{ fontSize: FONT.showBtn }}
          >
            {showAll ? (
              <>
                <ChevronUp className="h-4 w-4" />
                <span>ย่อรายการ</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4 group-hover:translate-y-0.5 transition-transform" />
                <span>ดูทั้งหมด ({filteredFolders.length})</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
