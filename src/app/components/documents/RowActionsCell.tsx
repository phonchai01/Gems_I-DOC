"use client";

import { useState, MouseEvent } from "react";
import { IconButton, Menu, MenuItem, Divider } from "@mui/material";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import Swal from "sweetalert2";
import {
  Eye,
  ExternalLink,
  Download,
  Share2,
  FolderInput,
  Pencil,
  Trash2,
  RefreshCw,
  Send,
} from "lucide-react";

import { API_CONFIG } from "@/api_config";
import { authFetch } from "@/lib/authFetch";

/* =========================
   Types
========================= */
export interface ActionRow {
  id: number;
  name: string;
  filePath?: string | null;
  folderId?: number | null;
  ownerId?: number | null;
  accessLevel?: string | null;
  status?: string | null;
}

interface FolderFromApi {
  folderId: number;
  folderName: string;
  fullPath?: string | null;

  // ✅ เพิ่มเพื่อ filter ตามสิทธิ์
  departmentId?: number | null;
  ownerId?: number | null;

  // tolerate keys
  ownerUserId?: number | null;
  OwnerUserId?: number | null;
  DepartmentId?: number | null;
  OwnerId?: number | null;
}

interface RowActionsCellProps<T extends ActionRow> {
  row: T;

  onView?: (row: T) => void;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  onShare?: (row: T) => void;
  onSubmitDraft?: (row: T) => void;

  showOpenFile?: boolean;
  showDownload?: boolean;

  showMove?: boolean;
  onMoved?: (row: T, newFolderId: number | null) => void;

  showStatus?: boolean; // admin-only
  onStatus?: (row: T) => void;
}

/* =========================
   Constants
========================= */
const API_BASE = (API_CONFIG.BASE_URL || "http://localhost:5263/api").replace(
  /\/+$/,
  "",
);

// ✅ ตั้งค่า system owner id (central folder)
const SYSTEM_OWNER_USER_ID =
  Number(process.env.NEXT_PUBLIC_SYSTEM_OWNER_USER_ID ?? "1") || 1;

/* =========================
   Helpers
========================= */
function joinUrl(base: string, path: string) {
  const b = String(base || "").replace(/\/+$/, "");
  const p = String(path || "").replace(/^\/+/, "");
  return `${b}/${p}`;
}

function norm(v: any) {
  return String(v ?? "")
    .trim()
    .toLowerCase();
}

function readLS(...keys: string[]) {
  if (typeof window === "undefined") return "";
  for (const k of keys) {
    const v = window.localStorage.getItem(k);
    if (v != null && String(v).trim() !== "") return String(v).trim();
  }
  return "";
}

function getMyUserId() {
  const v = readLS("userId", "UserId");
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function getRoleName(): string {
  return norm(readLS("roleName", "RoleName", "role", "Role"));
}

function isAdminRole(role: string) {
  const r = norm(role);
  return r.includes("admin");
}

function isManagerRole(role: string) {
  const r = norm(role);
  return r.includes("manager") || r.includes("หัวหน้า");
}

function canSeeCentralFoldersNow(roleName: string) {
  return isAdminRole(roleName) || isManagerRole(roleName);
}

function hasEdit(level: string) {
  return ["edit", "share", "owner", "manage", "manager", "write"].includes(
    level,
  );
}
function hasShare(level: string) {
  return ["share", "owner", "manage", "manager"].includes(level);
}

function computeDepthFromPath(path: string) {
  const p = String(path ?? "").trim();
  if (!p) return 0;
  return Math.max(0, p.split("/").length - 1);
}
function indent(depth: number): string {
  return "\u00A0\u00A0\u00A0".repeat(depth);
}

// ✅ normalize folder ให้ทน key หลายแบบ
function normalizeFolders(raw: any): FolderFromApi[] {
  const list = Array.isArray(raw) ? raw : [];
  return list
    .map((f: any) => {
      const folderId = Number(f.folderId ?? f.FolderId ?? 0);
      const folderName = String(f.folderName ?? f.FolderName ?? "");
      const fullPath = f.fullPath ?? f.FullPath ?? null;

      const departmentId = f.departmentId ?? f.DepartmentId ?? null;
      const ownerId =
        f.ownerId ?? f.OwnerId ?? f.ownerUserId ?? f.OwnerUserId ?? null;

      return {
        folderId,
        folderName,
        fullPath,
        departmentId,
        ownerId,
      } as FolderFromApi;
    })
    .filter((x) => x.folderId > 0 && x.folderName.trim() !== "");
}

function isCentralFolder(depId: number, ownerId: number) {
  return depId === 0 && ownerId === SYSTEM_OWNER_USER_ID;
}

// ✅ map UserDepartments ให้ยืดหยุ่น
function mapUserDeptRow(r: any) {
  const userId = Number(r?.userId ?? r?.UserId ?? 0);
  const departmentId = Number(r?.departmentId ?? r?.DepartmentId ?? 0);
  if (!userId || !departmentId) return null;

  const isPrimary = Boolean(
    r?.isPrimary ?? r?.IsPrimary ?? r?.primary ?? r?.Primary,
  );

  return { userId, departmentId, isPrimary };
}

// ✅ ตัวนี้แหละที่ทำให้ TS ไม่แดง (missing function)
function resolveAllowedDeptIds(userDeptRaw: any, myUserId: number) {
  const rows = Array.isArray(userDeptRaw) ? userDeptRaw : [];
  const set = new Set<number>();

  for (const r of rows) {
    const m = mapUserDeptRow(r);
    if (!m) continue;
    if (Number(m.userId) !== Number(myUserId)) continue;
    if (m.departmentId > 0) set.add(Number(m.departmentId));
  }

  // fallback primary dept จาก localStorage (ถ้ามี)
  const primaryDeptLS = Number(readLS("departmentId", "DepartmentId") || "0");
  if (primaryDeptLS > 0) set.add(primaryDeptLS);

  return Array.from(set);
}

/**
 * ✅ กรองโฟลเดอร์ตามสิทธิ์ฝั่งหน้า
 */
function allowFolderByClient(
  f: FolderFromApi,
  allowSet: Set<number>,
  myUserId: number,
  roleName: string,
) {
  const depId = Number(f.departmentId ?? 0) || 0;
  const ownerId = Number(f.ownerId ?? 0) || 0;

  // depId = 0 / null -> personal or central
  if (depId === 0) {
    // personal ของตัวเอง
    if (ownerId === myUserId) return true;

    // central (system owner) -> เฉพาะ admin/manager
    if (isCentralFolder(depId, ownerId))
      return canSeeCentralFoldersNow(roleName);

    // personal ของคนอื่น -> ไม่ให้เห็น
    return false;
  }

  // dept scope
  if (isAdminRole(roleName)) return true;
  return allowSet.has(depId);
}

function looksLikeDuplicate(bodyText: string) {
  const t = String(bodyText ?? "").toLowerCase();
  return (
    t.includes("duplicate") ||
    t.includes("already exists") ||
    t.includes("exists") ||
    t.includes("ชื่อซ้ำ") ||
    t.includes("ซ้ำ") ||
    t.includes("มีอยู่แล้ว") ||
    t.includes("duplicate_name")
  );
}

function looksLikeScopeMismatch(bodyText: string) {
  const t = String(bodyText ?? "").toLowerCase();
  return (
    t.includes("scope") ||
    t.includes("department") ||
    t.includes("owner") ||
    t.includes("mismatch") ||
    t.includes("cross") ||
    t.includes("คนละแผนก") ||
    t.includes("ข้ามแผนก") ||
    t.includes("คนละเจ้าของ") ||
    t.includes("ย้ายไม่ได้")
  );
}

function extractApiMessage(bodyText: string): string {
  const raw = String(bodyText ?? "").trim();
  if (!raw) return "";
  try {
    const j = JSON.parse(raw);
    return (
      j?.message ??
      j?.Message ??
      j?.error ??
      j?.Error ??
      j?.title ??
      j?.Title ??
      ""
    );
  } catch {
    return "";
  }
}

async function readTextSafe(res: Response) {
  try {
    return await res.text();
  } catch {
    return "";
  }
}

function escapeHtml(str: string) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/* =========================
   Component
========================= */
export function RowActionsCell<T extends ActionRow>({
  row,
  onView,
  onEdit,
  onDelete,
  onShare,
  onSubmitDraft,
  showOpenFile = true,
  showDownload = true,
  showMove = true,
  onMoved,
  showStatus = false,
  onStatus,
}: RowActionsCellProps<T>) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  const myUserId = getMyUserId();
  const roleName = getRoleName();
  const isAdmin = isAdminRole(roleName);

  const level = norm(row.accessLevel);
  const isOwner = !!myUserId && Number(row.ownerId ?? 0) === myUserId;

  const canEdit = isOwner || isAdmin || hasEdit(level);
  const canShareDoc = isOwner || isAdmin || hasShare(level);
  const canMove = isOwner || isAdmin || hasEdit(level);
  const canDelete = isOwner || isAdmin || hasEdit(level);

  const st = norm((row as any).status);
  const canSubmitDraft =
    (st === "draft" || st === "rejected") &&
    !!onSubmitDraft &&
    (isOwner || isAdmin);

  const handleOpen = (event: MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    try {
      (anchorEl as any)?.blur?.();
    } catch {}
    setAnchorEl(null);
  };

  const getTokenSafe = () => {
    if (typeof window === "undefined") return "";
    return localStorage.getItem("token") || localStorage.getItem("Token") || "";
  };

  const alertDenied = (msg = "คุณไม่มีสิทธิ์ทำรายการนี้") =>
    Swal.fire({
      icon: "warning",
      title: "ไม่มีสิทธิ์",
      text: msg,
      confirmButtonText: "ตกลง",
      buttonsStyling: false,
      customClass: {
        popup: "idoc-ra-swal",
        confirmButton: "idoc-ra-swal-confirm",
      },
    });

  const fetchNoThrowNoStore = async (url: string, init?: RequestInit) => {
    const token = getTokenSafe();
    try {
      return await fetch(url, {
        ...(init ?? {}),
        cache: "no-store",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
          ...(init?.headers ?? {}),
        },
      });
    } catch {
      return { ok: false, status: 500 } as Response;
    }
  };

  const authFetchNoStore = (url: string, init?: RequestInit) =>
    authFetch(url, { ...(init ?? {}), cache: "no-store" });

  const handleOpenFile = async () => {
    if (!row.id || !row.filePath) return;

    const cleanPath = String(row.filePath).split("?")[0].split("#")[0];
    const ext = cleanPath.split(".").pop()?.toLowerCase() || "";

    const previewable = new Set([
      "pdf",
      "png",
      "jpg",
      "jpeg",
      "gif",
      "webp",
      "svg",
      "txt",
    ]);

    // ถ้าไม่ใช่ไฟล์ที่ preview ได้ -> ดาวน์โหลดแทน
    if (!previewable.has(ext)) {
      await handleDownloadFile();
      return;
    }

    // ✅ เปิดแท็บทันที (กัน popup blocker) — อย่าใส่ noopener/noreferrer
    const win = window.open("", "_blank");
    if (!win) {
      Swal.fire({
        icon: "warning",
        title: "เปิดไม่ได้",
        text: "Browser block popup กรุณาอนุญาต popups",
        buttonsStyling: false,
        customClass: {
          popup: "idoc-ra-swal",
          confirmButton: "idoc-ra-swal-confirm",
        },
      });
      return;
    }

    // ✅ กัน reverse-tabnabbing แบบปลอดภัย
    try {
      (win as any).opener = null;
    } catch {}

    // ✅ ใส่หน้า loading ไว้ก่อน (ไม่ให้ขาวโล่ง)
    try {
      win.document.open();
      win.document.write(`
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Loading...</title>
          <style>
            html,body{height:100%;margin:0;font-family:ui-sans-serif,system-ui}
            .wrap{height:100%;display:flex;align-items:center;justify-content:center}
            .box{padding:16px 18px;border:1px solid rgba(0,0,0,.12);border-radius:12px}
          </style>
        </head>
        <body>
          <div class="wrap"><div class="box">กำลังเปิดไฟล์...</div></div>
        </body>
      </html>
    `);
      win.document.close();
    } catch {}

    try {
      const apiUrl = joinUrl(API_BASE, `documents/${row.id}/download`);
      const res = await authFetchNoStore(apiUrl);

      if (!res.ok) {
        try {
          win.close();
        } catch {}

        if (res.status === 403) {
          await Swal.fire({
            icon: "error",
            title: "ไม่มีสิทธิ์",
            text: "คุณไม่มีสิทธิ์เปิดไฟล์นี้",
            buttonsStyling: false,
            customClass: {
              popup: "idoc-ra-swal",
              confirmButton: "idoc-ra-swal-confirm",
            },
          });
          return;
        }

        await Swal.fire({
          icon: "error",
          title: "ผิดพลาด",
          text: `เปิดไฟล์ไม่สำเร็จ (${res.status})`,
          buttonsStyling: false,
          customClass: {
            popup: "idoc-ra-swal",
            confirmButton: "idoc-ra-swal-confirm",
          },
        });
        return;
      }

      const raw = await res.blob();

      const mimeByExt: Record<string, string> = {
        pdf: "application/pdf",
        png: "image/png",
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        gif: "image/gif",
        webp: "image/webp",
        svg: "image/svg+xml",
        txt: "text/plain; charset=utf-8",
      };

      const mime =
        mimeByExt[ext] ||
        res.headers.get("content-type") ||
        raw.type ||
        "application/octet-stream";

      // ✅ บางที slice แล้วพังในบาง browser -> ใช้ Blob ใหม่แทน
      const typedBlob =
        raw.type === mime ? raw : new Blob([raw], { type: mime });

      const blobUrl = URL.createObjectURL(typedBlob);

      // ✅ ตั้งชื่อไฟล์สำหรับปุ่ม Download
      let filename = row.name || "download";
      if (cleanPath.includes(".") && !filename.includes(".")) {
        filename = `${filename}.${ext}`;
      }

      // ✅ เรนเดอร์ด้วย iframe (แก้เคสเปลี่ยน location แล้วขาว)
      const safeTitle = escapeHtml(row.name || "Preview");
      const safeFilename = escapeHtml(filename);

      win.document.open();
      win.document.write(`
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${safeTitle}</title>
          <style>
            html,body{height:100%;margin:0}
            .topbar{
              height:48px; display:flex; align-items:center; gap:12px;
              padding:0 12px; border-bottom:1px solid rgba(0,0,0,.12);
              font-family:ui-sans-serif,system-ui; font-size:14px;
            }
            .name{flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
            .btn{
              padding:6px 10px; border:1px solid rgba(0,0,0,.18);
              border-radius:10px; text-decoration:none; color:inherit;
            }
            iframe{width:100%; height:calc(100% - 48px); border:0; display:block}
          </style>
        </head>
        <body>
          <div class="topbar">
            <div class="name">${safeTitle}</div>
            <a class="btn" href="${blobUrl}" download="${safeFilename}">ดาวน์โหลด</a>
          </div>
          <iframe src="${blobUrl}" title="${safeTitle}"></iframe>
        </body>
      </html>
    `);
      win.document.close();

      // ✅ เคลียร์ object url ทีหลัง
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch (e) {
      try {
        win.close();
      } catch {}
      console.error(e);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "เกิดข้อผิดพลาดในการเชื่อมต่อ",
        buttonsStyling: false,
        customClass: {
          popup: "idoc-ra-swal",
          confirmButton: "idoc-ra-swal-confirm",
        },
      });
    }
  };

  const handleDownloadFile = async () => {
    try {
      const Toast = Swal.mixin({
        toast: true,
        position: "top-end",
        showConfirmButton: false,
        timer: 1600,
        customClass: { popup: "idoc-ra-toast" },
      });
      Toast.fire({ icon: "info", title: "กำลังเริ่มดาวน์โหลด..." });

      const apiUrl = joinUrl(API_BASE, `documents/${row.id}/download`);
      const res = await fetchNoThrowNoStore(apiUrl, { method: "GET" });

      if (!res.ok) {
        const text = await readTextSafe(res);
        const msgFromApi = extractApiMessage(text) || text;

        if (res.status === 401) {
          await Swal.fire({
            icon: "warning",
            title: "Session หมดอายุ",
            text: "กรุณาเข้าสู่ระบบใหม่",
            buttonsStyling: false,
            customClass: {
              popup: "idoc-ra-swal",
              confirmButton: "idoc-ra-swal-confirm",
            },
          });
          return;
        }
        if (res.status === 403) {
          await Swal.fire({
            icon: "warning",
            title: "ดาวน์โหลดไม่ได้",
            text: msgFromApi || "คุณไม่มีสิทธิ์ดาวน์โหลดไฟล์นี้",
            buttonsStyling: false,
            customClass: {
              popup: "idoc-ra-swal",
              confirmButton: "idoc-ra-swal-confirm",
            },
          });
          return;
        }
        if (res.status === 404) {
          await Swal.fire({
            icon: "warning",
            title: "ไม่พบไฟล์",
            text: msgFromApi || "ไฟล์อาจถูกลบไปแล้ว",
            buttonsStyling: false,
            customClass: {
              popup: "idoc-ra-swal",
              confirmButton: "idoc-ra-swal-confirm",
            },
          });
          return;
        }

        await Swal.fire({
          icon: "error",
          title: "ผิดพลาด",
          text: msgFromApi || `ดาวน์โหลดไม่สำเร็จ (${res.status})`,
          buttonsStyling: false,
          customClass: {
            popup: "idoc-ra-swal",
            confirmButton: "idoc-ra-swal-confirm",
          },
        });
        return;
      }

      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);

      let filename = row.name;
      if (
        row.filePath &&
        row.filePath.includes(".") &&
        !filename.includes(".")
      ) {
        const ext = row.filePath.split(".").pop();
        filename = `${filename}.${ext}`;
      }

      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err: any) {
      console.warn("Handled Exception:", err?.message);

      Swal.fire({
        icon: "error",
        title: "ไม่พบไฟล์",
        text: "ไม่พบไฟล์บน Server",
        buttonsStyling: false,
        customClass: {
          popup: "idoc-ra-swal",
          confirmButton: "idoc-ra-swal-confirm",
        },
      });
    }
  };

  const handleMoveFile = async () => {
    handleClose();
    if (!canMove)
      return alertDenied("ต้องมีสิทธิ์แก้ไข (Edit) หรือเป็น Owner/Admin");

    const showDuplicateNameSwal = async (bodyText?: string) => {
      const msg =
        extractApiMessage(String(bodyText ?? "")) ||
        "มีไฟล์ชื่อซ้ำในโฟลเดอร์ปลายทาง กรุณาเปลี่ยนชื่อก่อนย้าย";
      await Swal.fire({
        icon: "warning",
        title: "ชื่อซ้ำ",
        text: msg,
        buttonsStyling: false,
        customClass: {
          popup: "idoc-ra-swal",
          confirmButton: "idoc-ra-swal-confirm",
        },
      });
    };

    const showScopeMismatchSwal = async (bodyText?: string) => {
      const msg =
        extractApiMessage(String(bodyText ?? "")) ||
        "อยู่คนละแผนก/คนละเจ้าของ จึงไม่สามารถย้ายได้";
      await Swal.fire({
        icon: "warning",
        title: "ย้ายไม่ได้",
        text: msg,
        buttonsStyling: false,
        customClass: {
          popup: "idoc-ra-swal",
          confirmButton: "idoc-ra-swal-confirm",
        },
      });
    };

    try {
      // ✅ โหลด allowed dept ก่อน (multi dept)
      const allowSet = new Set<number>();
      try {
        // ✅ FIX: อย่าต่อสตริงแบบ `${BASE_URL}UserDepartments` เพราะอาจไม่มี "/"
        const udRes = await authFetchNoStore(
          joinUrl(API_BASE, "UserDepartments"),
        );
        if (udRes.ok) {
          const rawUD = await udRes.json().catch(() => []);
          const allowed = resolveAllowedDeptIds(rawUD, myUserId);
          for (const id of allowed) allowSet.add(id);
        } else {
          const fallback = Number(
            readLS("departmentId", "DepartmentId") || "0",
          );
          if (fallback > 0) allowSet.add(fallback);
        }
      } catch {
        const fallback = Number(readLS("departmentId", "DepartmentId") || "0");
        if (fallback > 0) allowSet.add(fallback);
      }

      // ✅ โหลด folders แล้ว filter ตามสิทธิ์
      const foldersRes = await authFetchNoStore(
        `${API_CONFIG.Folder_API_URL}?format=flat`,
      );

      let folders: FolderFromApi[] = [];
      if (foldersRes.ok) {
        const rawFolders = await foldersRes.json().catch(() => []);
        folders = normalizeFolders(rawFolders).filter((f) =>
          allowFolderByClient(f, allowSet, myUserId, roleName),
        );
      }

      const sorted = [...folders].sort((a, b) => {
        const ap = String(a.fullPath || a.folderName).toLowerCase();
        const bp = String(b.fullPath || b.folderName).toLowerCase();
        return ap.localeCompare(bp);
      });

      const optionsHtml = sorted
        .map((f) => {
          const labelRaw = f.fullPath || f.folderName || "";
          const depth = computeDepthFromPath(labelRaw);
          const label = `${indent(depth)}${labelRaw}`;
          const isSelected =
            String(f.folderId) === String(row.folderId ?? "") ? "selected" : "";
          return `<option value="${f.folderId}" ${isSelected}>${escapeHtml(
            label,
          )}</option>`;
        })
        .join("");

      const rootSelected = !row.folderId ? "selected" : "";
      const finalOptions =
        `<option value="" ${rootSelected}>🏠 หน้าแรก (Root)</option>` +
        optionsHtml;

      const result = await Swal.fire({
        title: "ย้ายไฟล์",
        html: `
          <div class="idoc-ra-move">
            <div class="idoc-ra-move-file">
              <div class="idoc-ra-move-file-hint">กำลังย้ายเอกสาร:</div>
              <div class="idoc-ra-move-file-name">${escapeHtml(row.name)}</div>
            </div>

            <label class="idoc-ra-move-label">เลือกโฟลเดอร์ปลายทาง</label>

            <select id="swal-folder-select" class="idoc-ra-move-select">
              ${finalOptions}
            </select>

            ${
              sorted.length === 0
                ? `<div class="idoc-ra-move-note">* คุณไม่มีโฟลเดอร์ปลายทางที่มองเห็นได้ (ย้ายไป Root ได้)</div>`
                : ``
            }
          </div>
        `,
        width: 480,
        showCancelButton: true,
        confirmButtonText: "ยืนยันการย้าย",
        cancelButtonText: "ยกเลิก",
        reverseButtons: true,
        focusConfirm: false,
        buttonsStyling: false,
        customClass: {
          popup: "idoc-ra-swal idoc-ra-swal-move",
          confirmButton: "idoc-ra-swal-confirm",
          cancelButton: "idoc-ra-swal-cancel",
        },
        preConfirm: () => {
          const el = document.getElementById(
            "swal-folder-select",
          ) as HTMLSelectElement;
          return el.value;
        },
      });

      if (!result.isConfirmed) return;

      const newFolderId = result.value ? Number(result.value) : null;
      if (newFolderId === (row.folderId ?? null)) return;

      Swal.fire({
        width: 260,
        padding: "24px",
        html: `
          <div class="idoc-ra-loading">
            <div class="idoc-ra-loader"></div>
            <div class="idoc-ra-loading-text">กำลังย้าย...</div>
          </div>
        `,
        showConfirmButton: false,
        allowOutsideClick: false,
        buttonsStyling: false,
        customClass: { popup: "idoc-ra-swal idoc-ra-swal-loading" },
      });

      const candidates = [
        joinUrl(API_BASE, `documents/${row.id}/move-folder`),
        joinUrl(API_BASE, `documents/${row.id}/folder`),
        joinUrl(API_BASE, `documents/${row.id}/move`),
      ];

      let ok = false;
      let lastStatus = 0;
      let lastBody = "";

      for (const url of candidates) {
        const res = await fetchNoThrowNoStore(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ folderId: newFolderId }),
        });

        lastStatus = res.status;

        if (res.status === 404) continue;

        const body = await readTextSafe(res);
        lastBody = body;

        if (res.status === 401) {
          Swal.close();
          await Swal.fire({
            icon: "warning",
            title: "Session หมดอายุ",
            text: "กรุณาเข้าสู่ระบบใหม่",
            buttonsStyling: false,
            customClass: {
              popup: "idoc-ra-swal",
              confirmButton: "idoc-ra-swal-confirm",
            },
          });
          return;
        }

        if (res.status === 409) {
          Swal.close();
          await showDuplicateNameSwal(body);
          return;
        }

        if (res.ok) {
          ok = true;
          break;
        }

        if (res.status === 400 && looksLikeDuplicate(body)) {
          Swal.close();
          await showDuplicateNameSwal(body);
          return;
        }

        if (res.status === 400 && looksLikeScopeMismatch(body)) {
          Swal.close();
          await showScopeMismatchSwal(body);
          return;
        }

        if (res.status === 403) {
          Swal.close();
          await Swal.fire({
            icon: "warning",
            title: "ไม่มีสิทธิ์",
            text: "ต้องมีสิทธิ์แก้ไข (Edit) หรือเป็น Owner/Admin",
            buttonsStyling: false,
            customClass: {
              popup: "idoc-ra-swal",
              confirmButton: "idoc-ra-swal-confirm",
            },
          });
          return;
        }

        break;
      }

      Swal.close();

      if (!ok) {
        const msg =
          extractApiMessage(lastBody) ||
          lastBody ||
          `ไม่สามารถย้ายได้ (status: ${lastStatus})`;
        await Swal.fire({
          icon: "error",
          title: "ย้ายไม่สำเร็จ",
          text: msg,
          buttonsStyling: false,
          customClass: {
            popup: "idoc-ra-swal",
            confirmButton: "idoc-ra-swal-confirm",
          },
        });
        return;
      }

      const Toast = Swal.mixin({
        toast: true,
        position: "top-end",
        showConfirmButton: false,
        timer: 1500,
        timerProgressBar: true,
        customClass: { popup: "idoc-ra-toast" },
      });

      await Toast.fire({
        icon: "success",
        title: "ย้ายไฟล์สำเร็จ",
      });

      onMoved?.(row, newFolderId);
    } catch (err) {
      console.error(err);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "เกิดข้อผิดพลาดในการย้ายไฟล์",
        buttonsStyling: false,
        customClass: {
          popup: "idoc-ra-swal",
          confirmButton: "idoc-ra-swal-confirm",
        },
      });
    }
  };

  return (
    <>
      <IconButton
        size="small"
        onClick={handleOpen}
        className={`idoc-ra-morebtn ${open ? "is-open" : ""}`}
      >
        <MoreVertIcon fontSize="small" />
      </IconButton>

      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        PaperProps={{
          elevation: 0,
          className: "idoc-ra-menu-paper",
        }}
        MenuListProps={{
          className: "idoc-ra-menu-list",
        }}
      >
        {onView && (
          <MenuItem
            className="idoc-ra-menu-item"
            onClick={() => {
              handleClose();
              onView(row);
            }}
          >
            <Eye size={16} className="idoc-ra-ico idoc-ra-ico--accent" />
            ดูรายละเอียด
          </MenuItem>
        )}

        {showOpenFile && row.filePath && (
          <MenuItem
            className="idoc-ra-menu-item"
            onClick={() => {
              handleClose();
              handleOpenFile();
            }}
          >
            <ExternalLink
              size={16}
              className="idoc-ra-ico idoc-ra-ico--muted"
            />
            เปิดไฟล์
          </MenuItem>
        )}

        {showDownload && row.filePath && (
          <MenuItem
            className="idoc-ra-menu-item"
            onClick={() => {
              handleClose();
              handleDownloadFile();
            }}
          >
            <Download size={16} className="idoc-ra-ico idoc-ra-ico--muted" />
            ดาวน์โหลด
          </MenuItem>
        )}

        {row.filePath && onShare && canShareDoc && (
          <MenuItem
            className="idoc-ra-menu-item"
            onClick={() => {
              handleClose();
              onShare(row);
            }}
          >
            <Share2 size={16} className="idoc-ra-ico idoc-ra-ico--muted" />
            แชร์เอกสาร
          </MenuItem>
        )}

        {row.filePath && showMove && canMove && (
          <MenuItem className="idoc-ra-menu-item" onClick={handleMoveFile}>
            <FolderInput size={16} className="idoc-ra-ico idoc-ra-ico--muted" />
            ย้ายไฟล์
          </MenuItem>
        )}

        {onEdit && canEdit && (
          <MenuItem
            className="idoc-ra-menu-item"
            onClick={() => {
              handleClose();
              onEdit(row);
            }}
          >
            <Pencil size={16} className="idoc-ra-ico idoc-ra-ico--muted" />
            แก้ไขเอกสาร
          </MenuItem>
        )}

        {canSubmitDraft && (
          <MenuItem
            className="idoc-ra-menu-item"
            onClick={() => {
              handleClose();
              onSubmitDraft?.(row);
            }}
          >
            <Send size={16} className="idoc-ra-ico idoc-ra-ico--muted" />
            ส่งเอกสาร
          </MenuItem>
        )}

        {showStatus && onStatus && isAdmin && (
          <MenuItem
            className="idoc-ra-menu-item"
            onClick={() => {
              handleClose();
              onStatus(row);
            }}
          >
            <RefreshCw size={16} className="idoc-ra-ico idoc-ra-ico--muted" />
            เปลี่ยนสถานะ
          </MenuItem>
        )}

        {onDelete && canDelete && <Divider className="idoc-ra-divider" />}

        {onDelete && canDelete && (
          <MenuItem
            className="idoc-ra-menu-item idoc-ra-menu-item--danger"
            onClick={() => {
              handleClose();
              onDelete(row);
            }}
          >
            <Trash2 size={16} className="idoc-ra-ico idoc-ra-ico--danger" />
            ลบเอกสาร
          </MenuItem>
        )}
      </Menu>
    </>
  );
}
