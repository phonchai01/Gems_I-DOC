// app/(whatever)/ActivityLogsPage.tsx  ✅ วางทับทั้งไฟล์ได้เลย
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import { authFetch } from "@/lib/authFetch";
import { API_CONFIG } from "@/api_config";
import { DepartmentBadge } from "../../components/department/DepartmentBadge";
import { Filter } from "lucide-react";

/* =========================
   Types
========================= */
type ApiAuditLog = {
  logId?: number;
  LogId?: number;

  userId?: number;
  UserId?: number;

  documentId?: number | null;
  DocumentId?: number | null;
  folderId?: number | null;
  FolderId?: number | null;

  entityType?: string | null;
  EntityType?: string | null;
  entityId?: string | number | null;
  EntityId?: string | number | null;

  departmentId?: number | null;
  DepartmentId?: number | null;
  targetUserId?: number | null;
  TargetUserId?: number | null;
  roleId?: number | null;
  RoleId?: number | null;

  actionType?: string | null;
  ActionType?: string | null;

  timeStamp?: string;
  TimeStamp?: string;
  timestamp?: string;
  Timestamp?: string;

  details?: any;
  Details?: any;
};

type ApiUser = {
  userId?: number;
  UserId?: number;
  id?: number;

  firstName?: string | null;
  FirstName?: string | null;

  lastName?: string | null;
  LastName?: string | null;

  username?: string | null;
  Username?: string | null;

  primaryDepartmentId?: number | null;
  PrimaryDepartmentId?: number | null;

  departmentName?: string | null;
  DepartmentName?: string | null;

  roleName?: string | null;
  RoleName?: string | null;
  role?: string | null;
};

type ApiDepartment = {
  departmentId?: number;
  DepartmentId?: number;
  id?: number;

  departmentName?: string | null;
  DepartmentName?: string | null;
  name?: string | null;
};

type ApiDocument = {
  documentId?: number;
  DocumentId?: number;
  id?: number;

  title?: string | null;
  Title?: string | null;
  name?: string | null;

  filePath?: string | null;
  FilePath?: string | null;
};

type Me = {
  userId: number;
  username: string;
  roleName: string;
  primaryDepartmentId: number;
  departmentName?: string | null;
};

type ActivityEntityType =
  | "เอกสาร"
  | "โฟลเดอร์"
  | "ผู้ใช้"
  | "แผนก"
  | "สิทธิ์เอกสาร"
  | "สิทธิ์โฟลเดอร์"
  | "บทบาท"
  | "อื่นๆ";

type ActivityRow = {
  logId: number;

  userId: number;
  userName: string;

  departmentId: number;
  department: string;

  action: string;

  entityType: ActivityEntityType;
  entityId: string;
  itemName: string;

  actionLabel: string;
  summary: string;

  rawDetails: string;

  documentId: number | null;
  folderId: number | null;

  timestamp: string;
  timestampDate: Date;
};

/** ✅ Period */
type Period = "all" | "today" | "week" | "month" | "year" | "custom";

/* =========================
   Helpers
========================= */
function pickString(v: any, fallback = "") {
  const s = String(v ?? "").trim();
  return s ? s : fallback;
}

function pickNumber(v: any, fallback = 0) {
  const n = Number(v);
  return !isNaN(n) ? n : fallback;
}

function normalizeKeyName(v: any) {
  return String(v ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function safeDateIso(iso?: string | null): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d;
}

function buildFullName(u: ApiUser) {
  const fn = pickString(u.firstName ?? u.FirstName);
  const ln = pickString(u.lastName ?? u.LastName);
  const full = `${fn} ${ln}`.trim();
  return full || pickString(u.username ?? u.Username, "Unknown");
}

function mobilePeriodPill(active: boolean) {
  return [
    "w-full px-3 py-2 rounded-full border text-[13px] font-extrabold",
    "transition-all duration-200 transform-gpu",
    "active:scale-[0.98]",
    "focus:outline-none focus:ring-4 focus:ring-[color:var(--report-focus-ring)]",
    active
      ? "bg-[var(--report-pill-active-bg)] text-[var(--report-pill-active-text)] border-[var(--report-pill-active-border)] shadow-[0_10px_22px_rgba(20,10,0,0.16)]"
      : "bg-[var(--report-pill-inactive-bg)] border-[var(--report-pill-inactive-border)] hover:bg-[var(--report-pill-inactive-hover-bg)] text-[var(--report-muted)]",
  ].join(" ");
}

function fileNameFromPath(path?: string | null) {
  const p = String(path ?? "").trim();
  if (!p) return "";
  const parts = p.split(/[\\/]/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : p;
}

function parseDateInputStart(d: string): Date | null {
  if (!d) return null;
  const dt = new Date(d + "T00:00:00");
  return isNaN(dt.getTime()) ? null : dt;
}

function parseDateInputEnd(d: string): Date | null {
  if (!d) return null;
  const dt = new Date(d + "T23:59:59.999");
  return isNaN(dt.getTime()) ? null : dt;
}

function normalizeDetailsToString(details: any): string {
  if (details === null || details === undefined) return "";
  if (typeof details === "string") return details;
  try {
    return JSON.stringify(details);
  } catch {
    return String(details);
  }
}

/** ✅ ดึงชื่อเอกสารจาก Details เป็น fallback */
function extractDocNameFromDetails(details: string) {
  const s = String(details ?? "");

  const mUploaded = s.match(/uploaded\s+new\s+document\s*['"]([^'"]+)['"]/i);
  if (mUploaded?.[1]) return mUploaded[1].trim();

  const mDoc = s.match(/document\s*['"]([^'"]+)['"]/i);
  if (mDoc?.[1]) return mDoc[1].trim();

  const mFile = s.match(/file\s*['"]([^'"]+)['"]/i);
  if (mFile?.[1]) return mFile[1].trim();

  const parsed: any = safeParseJson(s);
  const t = parsed?.title ?? parsed?.documentTitle ?? parsed?.name;
  if (t) return String(t);

  return "";
}

function isLikelyBrokenDocEndpoint(url: string) {
  return /\/Document\/?$/i.test(url);
}

async function fetchFirstOk(urls: string[]) {
  for (const url of urls) {
    if (!url || !String(url).trim()) continue;
    try {
      const res = await authFetch(url);
      if (res.ok) return await res.json().catch(() => null);
    } catch {
      // ignore
    }
  }
  return null;
}

/* =========================
   Parse Details + สรุปอ่านง่าย
========================= */
function safeParseJson<T = any>(text?: string | null): T | null {
  if (!text) return null;
  const s = text.trim();
  if (!s.startsWith("{") && !s.startsWith("[")) return null;
  try {
    return JSON.parse(s) as T;
  } catch {
    return null;
  }
}

function actionLabel(actionType: string) {
  const raw = String(actionType || "").trim();
  const a = raw.toUpperCase();

  if (a === "FOLDER_CREATE") return "สร้างโฟลเดอร์";
  if (a === "FOLDER_RENAME") return "เปลี่ยนชื่อโฟลเดอร์";
  if (a === "FOLDER_MOVE") return "ย้ายโฟลเดอร์";
  if (a === "FOLDER_DELETE") return "ลบโฟลเดอร์";

  if (a === "FOLDER.CREATE" || a === "FOLDER_CREATE" || a === "FOLDER.CREATED")
    return "สร้างโฟลเดอร์";
  if (a === "FOLDER.RENAME" || a === "FOLDER_RENAME")
    return "เปลี่ยนชื่อโฟลเดอร์";
  if (a === "FOLDER.MOVE" || a === "FOLDER_MOVE") return "ย้ายโฟลเดอร์";
  if (a === "FOLDER.DELETE" || a === "FOLDER_DELETE") return "ลบโฟลเดอร์";
  if (a === "FOLDER.DELETEBLOCKED") return "ลบโฟลเดอร์ (ถูกบล็อก)";

  if (a === "UPDATED") return "แก้ไขเอกสาร";
  if (a === "DELETED") return "ลบเอกสาร";
  if (a === "APPROVED") return "อนุมัติ";
  if (a === "REJECTED") return "ไม่อนุมัติ";
  if (a === "PENDING") return "รออนุมัติ";

  if (a === "USER.CREATE" || a === "USER_CREATE") return "สร้างผู้ใช้";
  if (a === "USER.UPDATE" || a === "USER_UPDATE") return "แก้ไขผู้ใช้";
  if (a === "USER.DELETE" || a === "USER_DELETE") return "ลบผู้ใช้";
  if (a.includes("CHANGE-PASSWORD") || a.includes("CHANGE_PASSWORD"))
    return "เปลี่ยนรหัสผ่าน";
  if (a.includes("UPDATE-PROFILE") || a.includes("UPDATE_PROFILE"))
    return "แก้ไขโปรไฟล์";

  if (a.startsWith("DEPARTMENT.MEMBER.ADD")) return "เพิ่มสมาชิกแผนก";
  if (a.startsWith("DEPARTMENT.MEMBER.REMOVEBLOCKED"))
    return "ลบสมาชิกแผนก (ถูกบล็อก)";
  if (a.startsWith("DEPARTMENT.MEMBER.REMOVE")) return "ลบสมาชิกแผนก";
  if (a.startsWith("USERDEPARTMENT.BULKADDSECONDARY"))
    return "เพิ่มแผนกรอง (หลายคน)";
  if (a.startsWith("USERDEPARTMENT.BULKREMOVESECONDARY"))
    return "ลบแผนกรอง (หลายคน)";

  if (a.startsWith("FOLDERPERMISSION.GRANT")) return "ให้สิทธิ์โฟลเดอร์";
  if (a.startsWith("FOLDERPERMISSION.REVOKE")) return "ยกเลิกสิทธิ์โฟลเดอร์";
  if (a.startsWith("DOCUMENTPERMISSION.GRANT")) return "แชร์เอกสาร";
  if (a.startsWith("DOCUMENTPERMISSION.REVOKE")) return "ยกเลิกแชร์เอกสาร";

  if (
    a.startsWith("DOCUMENTPERMISSION.VIEWMYSHARED") ||
    a === "DOCUMENTPERMISSION_VIEWMYSHARED"
  )
    return "เปิดดูเอกสารที่แชร์ให้ฉัน";

  return actionType || "-";
}

function normalizeEntityType(raw?: string | null): ActivityEntityType | null {
  const s = (raw || "").trim().toLowerCase();
  if (!s) return null;

  if (s === "document" || s === "doc") return "เอกสาร";
  if (s === "folder") return "โฟลเดอร์";
  if (s === "user") return "ผู้ใช้";
  if (s === "department" || s === "dept") return "แผนก";
  if (s === "role") return "บทบาท";

  if (s.includes("permission") && s.includes("folder")) return "สิทธิ์โฟลเดอร์";
  if (s.includes("permission") && s.includes("document")) return "สิทธิ์เอกสาร";

  return null;
}

function extractTargetUserId(rawDetails: string): number | null {
  const d: any = safeParseJson(rawDetails);
  if (!d) return null;

  const n =
    d.targetUserId ??
    d.TargetUserId ??
    d.deletedUserId ??
    d.DeletedUserId ??
    d.userId ??
    d.UserId;

  const id = Number(n);
  return !isNaN(id) && id > 0 ? id : null;
}

function extractTargetUsername(rawDetails: string): string {
  const d: any = safeParseJson(rawDetails);
  if (!d) return "";
  return (
    d.deletedUsername ??
    d.DeletedUsername ??
    d.username ??
    d.Username ??
    d.email ??
    d.Email ??
    ""
  );
}

function inferEntityType(
  actionType: string,
  folderId: number | null,
  documentId: number | null,
  rawEntityType?: string | null
): ActivityEntityType {
  const fromField = normalizeEntityType(rawEntityType);
  if (fromField) return fromField;

  const k = (actionType || "").toLowerCase();

  if (folderId) return "โฟลเดอร์";
  if (documentId) return "เอกสาร";

  if (k.startsWith("folderpermission.")) return "สิทธิ์โฟลเดอร์";
  if (k.startsWith("documentpermission.")) return "สิทธิ์เอกสาร";
  if (k.startsWith("user.")) return "ผู้ใช้";
  if (k.startsWith("department.") || k.startsWith("userdepartment.")) return "แผนก";
  if (k.startsWith("role.")) return "บทบาท";

  if (k.startsWith("folder_") || k.startsWith("folder.")) return "โฟลเดอร์";
  if (["updated", "deleted", "approved", "rejected", "pending"].includes(k))
    return "เอกสาร";

  return "อื่นๆ";
}

function folderNameFromDetails(folderId: number | null, rawDetails: string) {
  if (!folderId) return "";
  const d: any = safeParseJson(rawDetails);
  const name = d?.folderName ?? d?.newName ?? d?.oldName ?? d?.name ?? "";
  return name ? String(name) : "";
}

function shortText(v: any, max = 60) {
  if (v === null || v === undefined) return "ว่าง";
  const s = String(v);
  if (!s.trim()) return "ว่าง";
  return s.length > max ? s.slice(0, max) + "..." : s;
}

function docFieldLabel(key: string) {
  const nk = String(key || "").trim().toLowerCase();

  if (nk === "title") return "ชื่อเอกสาร";
  if (nk === "description") return "รายละเอียด";
  if (nk === "departmentid") return "แผนก";
  if (nk === "folderid") return "โฟลเดอร์";
  if (nk === "filereplaced") return "ไฟล์";

  return key;
}

function formatFolderVal(v: any) {
  if (v === null || v === undefined) return "Root";
  const n = Number(v);
  return isNaN(n) ? shortText(v) : `#${n}`;
}

function buildDocUpdateLines(rawDetails: string): string[] {
  const d: any = safeParseJson(rawDetails);
  const changes: any = d?.changes;

  if (!changes || typeof changes !== "object") return [];

  const lines: string[] = [];

  for (const key of Object.keys(changes)) {
    const label = docFieldLabel(key);

    if (key === "fileReplaced") {
      const fromVer = changes?.fileReplaced?.from?.version ?? "-";
      const toVer = changes?.fileReplaced?.to?.version ?? "-";
      const fromType = changes?.fileReplaced?.from?.fileType ?? "-";
      const toType = changes?.fileReplaced?.to?.fileType ?? "-";
      lines.push(
        `• ${label}: เปลี่ยนไฟล์ (ver ${fromVer} → ${toVer}, type ${fromType} → ${toType})`
      );
      continue;
    }

    const from = changes?.[key]?.from;
    const to = changes?.[key]?.to;

    if (key === "folderId") {
      lines.push(`• ${label}: ${formatFolderVal(from)} → ${formatFolderVal(to)}`);
      continue;
    }

    lines.push(`• ${label}: ${shortText(from)} → ${shortText(to)}`);
  }

  return lines;
}

function summaryText(row: any) {
  const k = (row.action || "").toLowerCase();
  const d: any = safeParseJson(row.rawDetails);

  if (k === "folder_create" || k === "folder.create" || k === "folder.created") {
    const name = d?.folderName ?? row.itemName;
    const parent = d?.parentFolderId ?? null;
    const path = d?.fullPath ?? d?.newPath ?? "";
    const parentTxt = parent === null ? "Root" : `#${parent}`;
    return `สร้าง “${name}” ใต้ ${parentTxt}${path ? `\nPath: ${path}` : ""}`;
  }

  if (k === "folder_rename" || k === "folder.rename") {
    const oldN = d?.oldName ?? "-";
    const newN = d?.newName ?? "-";
    const oldP = d?.oldPath ?? "";
    const newP = d?.newPath ?? "";
    return `“${oldN}” → “${newN}”${
      oldP || newP ? `\n${oldP || "-"} → ${newP || "-"}` : ""
    }`;
  }

  if (k === "folder_move" || k === "folder.move") {
    const fromP = d?.fromParentFolderId ?? null;
    const toP = d?.toParentFolderId ?? null;
    const fromTxt = fromP === null ? "Root" : `#${fromP}`;
    const toTxt = toP === null ? "Root" : `#${toP}`;
    const fromPath = d?.fromPath ?? d?.oldPath ?? "";
    const toPath = d?.toPath ?? d?.newPath ?? "";
    return fromPath || toPath
      ? `ย้าย\n${fromPath || fromTxt} → ${toPath || toTxt}`
      : `ย้าย ${fromTxt} → ${toTxt}`;
  }

  if (k === "folder_delete" || k === "folder.delete") {
    const name = d?.folderName ?? d?.name ?? row.itemName;
    const soft = d?.softDelete ? " (soft)" : "";
    return `ลบ “${name}”${soft}`;
  }

  if (k === "updated") {
    const lines = buildDocUpdateLines(row.rawDetails);
    if (lines.length) return lines.join("\n");
    return `อัปเดต: ${row.documentName || row.itemName}`;
  }
  if (k === "deleted") return `ลบ: ${row.documentName || row.itemName}`;
  if (k === "approved") return `อนุมัติ: ${row.documentName || row.itemName}`;
  if (k === "rejected") return `ไม่อนุมัติ: ${row.documentName || row.itemName}`;

  if (k.startsWith("folderpermission.grant")) {
    const who = row.targetUserName || `User#${row.targetUserId || d?.userId || "-"}`;
    const lvl = d?.accessLevel ?? d?.AccessLevel ?? "-";
    const fid = row.folderId ?? d?.folderId ?? "-";
    return `ให้สิทธิ์โฟลเดอร์ #${fid}\nผู้รับ: ${who}\nสิทธิ์: ${lvl}`;
  }
  if (k.startsWith("folderpermission.revoke")) {
    const who = row.targetUserName || `User#${row.targetUserId || d?.userId || "-"}`;
    const fid = row.folderId ?? d?.folderId ?? "-";
    return `ยกเลิกสิทธิ์โฟลเดอร์ #${fid}\nผู้รับ: ${who}`;
  }

  if (k.startsWith("documentpermission.grant")) {
    const who = row.targetUserName || `User#${row.targetUserId || d?.userId || "-"}`;
    const lvl = d?.accessLevel ?? d?.AccessLevel ?? "-";
    const did = row.documentId ?? d?.documentId ?? "-";
    return `ให้สิทธิ์เอกสาร #${did}\nผู้รับ: ${who}\nสิทธิ์: ${lvl}`;
  }
  if (k.startsWith("documentpermission.revoke")) {
    const who = row.targetUserName || `User#${row.targetUserId || d?.userId || "-"}`;
    const did = row.documentId ?? d?.documentId ?? "-";
    return `ยกเลิกสิทธิ์เอกสาร #${did}\nผู้รับ: ${who}`;
  }

  if (
    k.startsWith("documentpermission.viewmyshared") ||
    k === "documentpermission_viewmyshared"
  ) {
    const did = row.documentId ?? d?.documentId ?? d?.DocumentId ?? "-";
    const t = d?.title ?? d?.Title ?? "";
    return `เปิดดูเอกสารที่แชร์ให้ฉัน\nDocumentId: #${did}${t ? `\nชื่อ: ${t}` : ""}`;
  }

  if (k === "department.member.add") {
    const deptId = row.departmentId ?? d?.departmentId ?? "-";
    const who = row.targetUserName || `User#${row.targetUserId || d?.targetUserId || "-"}`;
    const lvl = d?.accessLevel ?? "-";
    const type = d?.type ?? "Secondary";
    return `เพิ่มสมาชิกแผนก #${deptId}\nผู้ใช้: ${who}\nสิทธิ์: ${lvl}\nประเภท: ${type}`;
  }

  if (k === "department.member.remove") {
    const deptId = row.departmentId ?? d?.departmentId ?? "-";
    const who = row.targetUserName || `User#${row.targetUserId || d?.targetUserId || "-"}`;
    const type = d?.type ?? "Secondary";
    return `ลบสมาชิกแผนก #${deptId}\nผู้ใช้: ${who}\nประเภท: ${type}`;
  }

  if (k === "department.member.removeblocked") {
    const deptId = row.departmentId ?? d?.departmentId ?? "-";
    const who = row.targetUserName || `User#${row.targetUserId || d?.targetUserId || "-"}`;
    const reason = d?.reason ?? "-";
    return `ลบสมาชิกแผนกไม่สำเร็จ #${deptId}\nผู้ใช้: ${who}\nเหตุผล: ${reason}`;
  }

  if (k === "userdepartment.bulkaddsecondary") {
    return `เพิ่มแผนก (รอง) แบบกลุ่ม\nขอ: ${d?.requested ?? "-"} | เพิ่ม: ${
      d?.added ?? "-"
    } | ข้าม: ${d?.skippedAlreadyMember ?? "-"}\nไม่พบ: ${
      (d?.notFoundUserIds ?? []).length
    }`;
  }
  if (k === "userdepartment.bulkremovesecondary") {
    return `ลบแผนก (รอง) แบบกลุ่ม\nขอ: ${d?.requested ?? "-"} | ลบ: ${
      d?.removed ?? "-"
    } | ติด primary: ${(d?.blockedPrimaryUserIds ?? []).length}`;
  }

  if (k === "user.delete") {
    const delId = d?.deletedUserId ?? d?.targetUserId ?? row.targetUserId ?? "-";
    const delName = d?.deletedUsername ?? row.targetUserName ?? "-";
    return `ลบผู้ใช้\n${delName} (#${delId})`;
  }
  if (k === "user.create") return `สร้างผู้ใช้: ${row.itemName || "-"}`;
  if (k === "user.update") return `แก้ไขผู้ใช้: ${row.itemName || "-"}`;

  if (!d && row.rawDetails) return row.rawDetails;
  return "";
}

/* =========================
   Popup Pretty Details
========================= */
function escapeHtml(str: string) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// ✅ 1) แปล key JSON เป็นไทย (เพิ่มได้เรื่อย ๆ)
const AUDIT_TH_KEY: Record<string, string> = {
  // common
  documentid: "รหัสเอกสาร",
  folderid: "รหัสโฟลเดอร์",
  departmentid: "รหัสแผนก",
  targetuserid: "รหัสผู้ใช้เป้าหมาย",
  userid: "รหัสผู้ใช้",
  username: "ชื่อผู้ใช้",
  roleid: "รหัสบทบาท",
  rolename: "ชื่อบทบาท",
  accesslevel: "ระดับสิทธิ์",
  type: "ประเภท",
  reason: "เหตุผล",

  // folder ops
  foldername: "ชื่อโฟลเดอร์",
  parentfolderid: "โฟลเดอร์แม่",
  oldname: "ชื่อเดิม",
  newname: "ชื่อใหม่",
  oldpath: "Path เดิม",
  newpath: "Path ใหม่",
  fullpath: "FullPath",
  fromparentfolderid: "ย้ายจากโฟลเดอร์แม่",
  toparentfolderid: "ย้ายไปโฟลเดอร์แม่",
  frompath: "Path ต้นทาง",
  topath: "Path ปลายทาง",

  // user delete/update
  deleteduserid: "รหัสผู้ใช้ที่ถูกลบ",
  deletedusername: "ชื่อผู้ใช้ที่ถูกลบ",
  fallbackuserid: "FallbackUserId",

  // document update payload
  changes: "การเปลี่ยนแปลง",
  title: "ชื่อเอกสาร",
  description: "รายละเอียด",
  filereplaced: "ไฟล์ถูกเปลี่ยน",
  from: "ก่อนหน้า",
  to: "หลังแก้ไข",
  version: "เวอร์ชัน",
  filetype: "ชนิดไฟล์",
};

function humanizeKeyFallback(k: string) {
  const s = String(k ?? "").trim();
  if (!s) return "-";
  return s
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
}

function thKey(k: string) {
  const key = String(k ?? "").trim().toLowerCase();
  return AUDIT_TH_KEY[key] ?? humanizeKeyFallback(k);
}

// ✅ 2) format ค่า JSON (ตัวเดียว ไม่ซ้ำ)
function formatJsonValue(v: any) {
  if (v === null || v === undefined) return "-";
  if (typeof v === "boolean") return v ? "ใช่" : "ไม่ใช่";
  if (typeof v === "number") return String(v);

  if (typeof v === "string") {
    const s = v.trim();
    if (!s) return "-";
    const d = safeDateIso(s);
    if (d) return d.toLocaleString();
    return s;
  }

  if (Array.isArray(v)) return `Array(${v.length})`;
  if (typeof v === "object") return "Object";
  return String(v);
}

function kv(label: string, value: any) {
  const v = formatJsonValue(value);
  return `
    <div style="display:flex; gap:10px; margin:6px 0; align-items:flex-start;">
      <div style="min-width:130px; font-weight:800;">${escapeHtml(label)}</div>
      <div style="flex:1; white-space:pre-wrap; word-break:break-word;">${escapeHtml(
        v
      )}</div>
    </div>
  `;
}

// ✅ 3) renderer: แสดง JSON เป็น list แบบอ่านง่าย + พับ/ขยายสำหรับ nested
function jsonToPrettyHtml(obj: any, depth = 0): string {
  if (obj === null || obj === undefined) return kv("ค่า", "-");

  // primitive
  if (typeof obj !== "object") return kv("ค่า", obj);

  // array
  if (Array.isArray(obj)) {
    if (!obj.length) return `<div style="opacity:.8;">- ไม่มีรายการ -</div>`;

    // ถ้าเป็น array ของ primitive แสดงรวบ
    const allPrimitive = obj.every(
      (x) => x === null || ["string", "number", "boolean"].includes(typeof x)
    );
    if (allPrimitive) {
      return `<ul style="margin:8px 0 0 18px;padding:0;">${obj
        .map((x) => `<li style="margin:6px 0;">${escapeHtml(formatJsonValue(x))}</li>`)
        .join("")}</ul>`;
    }

    // array ของ object -> พับราย item
    return obj
      .map((item, idx) => {
        const inner = jsonToPrettyHtml(item, depth + 1);
        return `
          <details style="margin-top:8px;" ${depth === 0 ? "open" : ""}>
            <summary style="cursor:pointer;font-weight:800;">รายการ #${idx + 1}</summary>
            <div style="margin-top:8px;padding-left:8px;">${inner}</div>
          </details>
        `;
      })
      .join("");
  }

  // object
  const entries = Object.entries(obj);
  if (!entries.length) return `<div style="opacity:.8;">- ว่าง -</div>`;

  const wrapStart =
    depth >= 1
      ? `<details style="margin-top:8px;" open><summary style="cursor:pointer;font-weight:800;">ดูข้อมูลย่อย</summary><div style="margin-top:8px;">`
      : `<div>`;
  const wrapEnd = depth >= 1 ? `</div></details>` : `</div>`;

  return (
    wrapStart +
    entries
      .map(([k, v]) => {
        if (v && typeof v === "object") {
          const title = thKey(k);
          return `
            <details style="margin-top:8px;" ${depth === 0 ? "open" : ""}>
              <summary style="cursor:pointer;font-weight:800;">${escapeHtml(title)}</summary>
              <div style="margin-top:8px;padding-left:8px;">${jsonToPrettyHtml(
                v,
                depth + 1
              )}</div>
            </details>
          `;
        }
        return kv(thKey(k), v);
      })
      .join("") +
    wrapEnd
  );
}

function rawJsonDetails(parsed: any) {
  const rawJson = JSON.stringify(parsed, null, 2);
  return `
    <details style="margin-top:12px;">
      <summary style="cursor:pointer;">ดู JSON ดิบ</summary>
      <pre style="margin-top:8px; white-space:pre-wrap; word-break:break-word; font-size:12px; background:var(--audit-swal-panel); border:1px solid var(--audit-swal-border); padding:12px; border-radius:10px; max-height:320px; overflow:auto;">${escapeHtml(
        rawJson
      )}</pre>
    </details>
  `;
}

function translateStatusToThai(status: string) {
  const s = String(status || "").trim().toUpperCase();
  if (s === "REJECTED") return "ไม่อนุมัติ (Rejected)";
  if (s === "APPROVED") return "อนุมัติ (Approved)";
  if (s === "PENDING") return "รออนุมัติ (Pending)";
  if (s === "DELETED") return "ลบ (Deleted)";
  return status;
}

function parsePlainDetailsText(raw: string) {
  const text = String(raw || "").trim();
  if (!text) return { kind: "empty" as const, text: "" };

  const m = text.match(/status\s+changed\s+to\s+([a-z_ -]+)/i);
  if (m?.[1]) {
    const statusRaw = m[1].trim();
    return {
      kind: "statusChanged" as const,
      statusRaw,
      statusThai: translateStatusToThai(statusRaw),
      text,
    };
  }

  return { kind: "text" as const, text };
}

function renderPrettyDetailsHtml(title: string, rawDetails: string) {
  const parsed: any = safeParseJson(rawDetails);

  if (!parsed) {
    const plain = parsePlainDetailsText(rawDetails || "");

    if (plain.kind === "statusChanged") {
      return `
        <div style="text-align:left; font-size:13px; line-height:1.55;">
          ${kv("เหตุการณ์", "เปลี่ยนสถานะเอกสาร")}
          ${kv("สถานะใหม่", plain.statusThai)}
          ${kv("ข้อความจากระบบ", plain.text)}
        </div>
      `;
    }

    if (plain.kind === "empty") {
      return `
        <div style="text-align:left; font-size:13px; line-height:1.55; opacity:.8;">
          ไม่มีรายละเอียด
        </div>
      `;
    }

    return `
      <div style="text-align:left; font-size:13px; line-height:1.55;">
        ${kv("รายละเอียด", plain.text)}
      </div>
    `;
  }

  // ✅ 0) USER DELETE
  const delUserId =
    parsed?.deletedUserId ??
    parsed?.DeletedUserId ??
    parsed?.targetUserId ??
    parsed?.TargetUserId ??
    null;

  const delUsername =
    parsed?.deletedUsername ??
    parsed?.DeletedUsername ??
    parsed?.username ??
    parsed?.Username ??
    null;

  if (delUserId !== null || delUsername !== null) {
    const deps = Array.isArray(parsed?.departments) ? parsed.departments : [];

    const depsHtml = deps.length
      ? `
        <div style="margin-top:10px; font-weight:800;">แผนกที่เกี่ยวข้อง</div>
        <ul style="margin:8px 0 0 18px; padding:0;">
          ${deps
            .map((x: any) => {
              const did = x?.departmentId ?? x?.DepartmentId ?? "-";
              const al = x?.accessLevel ?? x?.AccessLevel ?? "-";
              return `<li style="margin:6px 0;">DepartmentId: #${escapeHtml(
                String(did)
              )} | AccessLevel: ${escapeHtml(String(al))}</li>`;
            })
            .join("")}
        </ul>
      `
      : `<div style="margin-top:10px; opacity:.8;">ไม่มีข้อมูลแผนก</div>`;

    return `
      <div style="text-align:left; font-size:13px; line-height:1.55;">
        ${kv("ผู้ใช้ที่ถูกลบ (UserId)", delUserId ? `#${delUserId}` : "-")}
        ${kv("Username", delUsername ?? "-")}
        ${kv(
          "FallbackUserId",
          parsed?.fallbackUserId ?? parsed?.FallbackUserId ?? "-"
        )}
        ${depsHtml}
        ${rawJsonDetails(parsed)}
      </div>
    `;
  }

  // ✅ 0.5) USER UPDATE
  const beforeU = parsed?.before ?? parsed?.Before ?? null;
  const afterU = parsed?.after ?? parsed?.After ?? null;

  const getv = (obj: any, ...keys: string[]) => {
    for (const k of keys) {
      if (obj && obj[k] !== undefined) return obj[k];
    }
    return undefined;
  };

  const sameVal = (a: any, b: any) => String(a ?? "") === String(b ?? "");

  if (beforeU && afterU) {
    const userId =
      getv(afterU, "UserId", "userId", "Id", "id") ??
      getv(beforeU, "UserId", "userId", "Id", "id") ??
      "-";

    const fields = [
      { label: "Username", keys: ["Username", "username"] },
      { label: "Email", keys: ["Email", "email"] },
      { label: "FirstName", keys: ["FirstName", "firstName"] },
      { label: "LastName", keys: ["LastName", "lastName"] },
      { label: "RoleId", keys: ["RoleId", "roleId"] },
      { label: "PrimaryDepartmentId", keys: ["PrimaryDepartmentId", "primaryDepartmentId"] },
    ];

    const changedLines = fields
      .map((f) => {
        const b = getv(beforeU, ...f.keys);
        const a = getv(afterU, ...f.keys);
        if (sameVal(a, b)) return null;
        return `• ${f.label}: ${String(b ?? "-")} → ${String(a ?? "-")}`;
      })
      .filter(Boolean) as string[];

    const primaryChanged =
      parsed?.primaryDepartmentChanged ?? parsed?.PrimaryDepartmentChanged ?? false;

    const ds = parsed?.deptSync ?? parsed?.DeptSync ?? null;
    const added = Array.isArray(ds?.added) ? ds.added : [];
    const removed = Array.isArray(ds?.removed) ? ds.removed : [];
    const changed = Array.isArray(ds?.changed) ? ds.changed : [];

    const listDept = (arr: any[], mode: "added" | "removed" | "changed") => {
      if (!arr.length) return `<div style="opacity:.75;">-</div>`;

      const items = arr
        .map((x) => {
          const did = x?.departmentId ?? x?.DepartmentId ?? "-";
          const lvl = x?.accessLevel ?? x?.AccessLevel ?? "-";
          if (mode === "changed") {
            const from = x?.from ?? x?.From ?? {};
            const to = x?.to ?? x?.To ?? {};
            const fromLvl = from?.accessLevel ?? from?.AccessLevel ?? "-";
            const toLvl = to?.accessLevel ?? to?.AccessLevel ?? "-";
            const deptId = x?.departmentId ?? x?.DepartmentId ?? did;
            return `<li style="margin:6px 0;">DeptId: #${escapeHtml(
              String(deptId)
            )} | Access: ${escapeHtml(String(fromLvl))} → ${escapeHtml(
              String(toLvl)
            )}</li>`;
          }
          return `<li style="margin:6px 0;">DeptId: #${escapeHtml(
            String(did)
          )} | Access: ${escapeHtml(String(lvl))}</li>`;
        })
        .join("");

      return `<ul style="margin:8px 0 0 18px; padding:0;">${items}</ul>`;
    };

    const changesHtml = changedLines.length
      ? `<ul style="margin:8px 0 0 18px; padding:0;">${changedLines
          .map(
            (x) =>
              `<li style="margin:6px 0;">${escapeHtml(
                x.replace(/^•\s?/, "")
              )}</li>`
          )
          .join("")}</ul>`
      : `<div style="opacity:.75;">ไม่มีการเปลี่ยนแปลงข้อมูลหลัก (อาจมี sync แผนก)</div>`;

    return `
      <div style="text-align:left; font-size:13px; line-height:1.55;">
        ${kv("UserId", userId ? `#${userId}` : "-")}
        ${kv("PrimaryDepartmentChanged", String(primaryChanged))}
        <div style="margin-top:10px; font-weight:800;">แก้ไขอะไรบ้าง</div>
        ${changesHtml}

        <div style="margin-top:12px; font-weight:800;">Sync แผนก (deptSync)</div>

        <div style="margin-top:8px; font-weight:700;">เพิ่ม (added)</div>
        ${listDept(added, "added")}

        <div style="margin-top:8px; font-weight:700;">ลบ (removed)</div>
        ${listDept(removed, "removed")}

        <div style="margin-top:8px; font-weight:700;">เปลี่ยนสิทธิ์ (changed)</div>
        ${listDept(changed, "changed")}

        ${rawJsonDetails(parsed)}
      </div>
    `;
  }

  // ✅ 1) Document UPDATED (changes)
  if (parsed?.changes && typeof parsed.changes === "object") {
    const docId = parsed?.documentId ?? "-";
    const docTitle = parsed?.title ?? "-";
    const lines = buildDocUpdateLines(rawDetails);

    const listHtml = lines.length
      ? `<ul style="margin:8px 0 0 18px; padding:0;">${lines
          .map(
            (x) =>
              `<li style="margin:6px 0;">${escapeHtml(
                x.replace(/^•\s?/, "")
              )}</li>`
          )
          .join("")}</ul>`
      : `<div style="opacity:.75;">-</div>`;

    return `
      <div style="text-align:left; font-size:13px; line-height:1.55;">
        ${kv("DocumentId", `#${docId}`)}
        ${kv("ชื่อเอกสาร", docTitle)}
        <div style="margin-top:10px; font-weight:800;">แก้ไขอะไรบ้าง</div>
        ${listHtml}
        ${rawJsonDetails(parsed)}
      </div>
    `;
  }

  // ✅ 2) Rename folder
  if (
    parsed?.folderId !== undefined &&
    (parsed?.oldName !== undefined || parsed?.newName !== undefined)
  ) {
    return `
      <div style="text-align:left; font-size:13px; line-height:1.55;">
        ${kv("FolderId", `#${parsed.folderId}`)}
        ${kv("ชื่อเดิม", parsed?.oldName)}
        ${kv("ชื่อใหม่", parsed?.newName)}
        ${parsed?.oldPath !== undefined ? kv("Path เดิม", parsed?.oldPath) : ""}
        ${parsed?.newPath !== undefined ? kv("Path ใหม่", parsed?.newPath) : ""}
        ${kv("โฟลเดอร์แม่", formatFolderVal(parsed?.parentFolderId))}
        ${rawJsonDetails(parsed)}
      </div>
    `;
  }

  // ✅ 3) Move folder
  if (
    parsed?.folderId !== undefined &&
    (parsed?.fromParentFolderId !== undefined ||
      parsed?.toParentFolderId !== undefined ||
      parsed?.fromPath !== undefined ||
      parsed?.toPath !== undefined)
  ) {
    return `
      <div style="text-align:left; font-size:13px; line-height:1.55;">
        ${kv("FolderId", `#${parsed.folderId}`)}
        ${kv("ย้ายจาก", formatFolderVal(parsed?.fromParentFolderId))}
        ${kv("ย้ายไป", formatFolderVal(parsed?.toParentFolderId))}
        ${parsed?.fromPath !== undefined ? kv("Path เดิม", parsed?.fromPath) : ""}
        ${parsed?.toPath !== undefined ? kv("Path ใหม่", parsed?.toPath) : ""}
        ${rawJsonDetails(parsed)}
      </div>
    `;
  }

  // ✅ 4) Create folder
  if (parsed?.folderId !== undefined && parsed?.folderName !== undefined) {
    return `
      <div style="text-align:left; font-size:13px; line-height:1.55;">
        ${kv("FolderId", `#${parsed.folderId}`)}
        ${kv("ชื่อโฟลเดอร์", parsed?.folderName)}
        ${kv("โฟลเดอร์แม่", formatFolderVal(parsed?.parentFolderId))}
        ${parsed?.fullPath !== undefined ? kv("FullPath", parsed?.fullPath) : ""}
        ${rawJsonDetails(parsed)}
      </div>
    `;
  }

  // ✅ fallback JSON (ใช้ jsonToPrettyHtml + JSON ดิบ)
  return `
    <div style="text-align:left; font-size:13px; line-height:1.55;">
      ${jsonToPrettyHtml(parsed)}
      ${rawJsonDetails(parsed)}
    </div>
  `;
}

async function showDetailsPopup(title: string, rawDetails: string) {
  const parsed = safeParseJson(rawDetails);
  const copyText = parsed ? JSON.stringify(parsed, null, 2) : rawDetails || "-";

  await Swal.fire({
    title,
    width: 860,
    confirmButtonText: "ปิด",
    background: "var(--audit-swal-bg)",
    color: "var(--audit-swal-text)",
    customClass: {
      popup: "audit-swal-popup",
      confirmButton: "audit-swal-confirm",
      cancelButton: "audit-swal-cancel",
      title: "audit-swal-title",
      htmlContainer: "audit-swal-html",
    },
    html: `
      <div style="text-align:right; margin-bottom:10px;">
        <button id="btn-copy-details"
          style="font-size:12px; padding:8px 10px; border-radius:10px; border:1px solid var(--audit-swal-border); background:var(--audit-swal-btn-bg); color:var(--audit-swal-text); cursor:pointer;">
          คัดลอก
        </button>
      </div>
      ${renderPrettyDetailsHtml(title, rawDetails)}
    `,
    didOpen: () => {
      const btn = document.getElementById("btn-copy-details");
      if (!btn) return;
      btn.onclick = async () => {
        try {
          await navigator.clipboard.writeText(copyText);
          Swal.showValidationMessage("คัดลอกแล้ว ✅");
          setTimeout(() => Swal.resetValidationMessage(), 900);
        } catch {
          Swal.showValidationMessage("คัดลอกไม่สำเร็จ (Browser ไม่อนุญาต)");
        }
      };
    },
  });
}

/* =========================
   Page
========================= */
export default function ActivityLogsPage() {
  const getTodayString = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const [period, setPeriod] = useState<Period>("today");

  const [search, setSearch] = useState("");
  const [filterUser, setFilterUser] = useState("ทั้งหมด");
  const [filterDept, setFilterDept] = useState("ทั้งหมด");
  const [filterAction, setFilterAction] = useState("ทั้งหมด");
  const [start, setStart] = useState(getTodayString());
  const [end, setEnd] = useState(getTodayString());

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const [me, setMe] = useState<Me | null>(null);
  const [rows, setRows] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(false);

  const warnedRef = useRef(false);

  // ✅ trigger re-render when toggle dark/light
  const [darkMode, setDarkMode] = useState(false);
  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;

    const update = () => setDarkMode(root.classList.contains("dark"));
    update();

    const obs = new MutationObserver(update);
    obs.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);

  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  const pill = (active: boolean) =>
    [
      "shrink-0 px-4 py-2 rounded-full border font-extrabold",
      "text-xs sm:text-[13px]",
      "transition-all duration-200 transform-gpu",
      "hover:-translate-y-[1px] hover:shadow-md",
      "active:scale-95",
      "focus:outline-none focus:ring-4 focus:ring-[color:var(--report-focus-ring)]",
      active
        ? "bg-[var(--report-pill-active-bg)] text-[var(--report-pill-active-text)] border-[var(--report-pill-active-border)] shadow-[0_12px_26px_rgba(20,10,0,0.18)]"
        : "bg-[var(--report-pill-inactive-bg)] border-[var(--report-pill-inactive-border)] text-[var(--report-muted)] hover:bg-[var(--report-pill-inactive-hover-bg)]",
    ].join(" ");

  const toYmd = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${dd}`;
  };

  const applyQuickRange = (mode: Exclude<Period, "custom">) => {
    const now = new Date();
    setPeriod(mode);

    if (mode === "all") {
      setStart("");
      setEnd("");
      return;
    }

    if (mode === "today") {
      const ymd = toYmd(now);
      setStart(ymd);
      setEnd(ymd);
      return;
    }

    if (mode === "week") {
      const d = new Date(now);
      const day = d.getDay();
      const diffToMon = (day + 6) % 7;
      const startD = new Date(d);
      startD.setDate(d.getDate() - diffToMon);
      const endD = new Date(startD);
      endD.setDate(startD.getDate() + 6);

      setStart(toYmd(startD));
      setEnd(toYmd(endD));
      return;
    }

    if (mode === "month") {
      const startD = new Date(now.getFullYear(), now.getMonth(), 1);
      const endD = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      setStart(toYmd(startD));
      setEnd(toYmd(endD));
      return;
    }

    if (mode === "year") {
      const startD = new Date(now.getFullYear(), 0, 1);
      const endD = new Date(now.getFullYear(), 11, 31);
      setStart(toYmd(startD));
      setEnd(toYmd(endD));
      return;
    }
  };

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);

        // 1) ME
        let meMapped: Me | null = null;
        try {
          const meRes = await authFetch(`${API_CONFIG.BASE_URL}Users/me`);
          if (meRes.ok) {
            const meJson: ApiUser = await meRes.json().catch(() => ({} as any));
            meMapped = {
              userId: pickNumber(meJson.userId ?? meJson.UserId ?? meJson.id),
              username: pickString(meJson.username ?? meJson.Username),
              roleName: pickString(meJson.roleName ?? meJson.RoleName ?? meJson.role),
              primaryDepartmentId: pickNumber(
                meJson.primaryDepartmentId ?? meJson.PrimaryDepartmentId
              ),
              departmentName:
                pickString(meJson.departmentName ?? meJson.DepartmentName) || null,
            };
            setMe(meMapped);
          }
        } catch {
          // ignore
        }

        if (!meMapped?.userId) {
          if (!warnedRef.current) {
            warnedRef.current = true;
            await Swal.fire({
              title: "แจ้งเตือน",
              text: "โหลดข้อมูลผู้ใช้จาก /Users/me ไม่ได้ — ไม่แสดง AuditLogs เพื่อความปลอดภัย",
              icon: "warning",
              background: "var(--audit-swal-bg)",
              color: "var(--audit-swal-text)",
              customClass: {
                popup: "audit-swal-popup",
                confirmButton: "audit-swal-confirm",
              },
            });
          }
          setRows([]);
          return;
        }

        const roleLower = (meMapped.roleName ?? "").toLowerCase();
        const isAdmin = roleLower.includes("admin");
        const isManager = roleLower.includes("manager");
        const isUserRole = !isAdmin && !isManager;

        // 2) Fetch main datasets
        const docUrls: string[] = [];
        if (API_CONFIG.Document_API_URL && String(API_CONFIG.Document_API_URL).trim()) {
          const u = String(API_CONFIG.Document_API_URL).trim();
          if (!isLikelyBrokenDocEndpoint(u)) docUrls.push(u);
        }

        const AUDIT_TAKE = 20000;

        const [auditJson, usersJson, deptJson, docsJson] = await Promise.all([
          fetchFirstOk([
            `${API_CONFIG.BASE_URL}AuditLogs?take=${AUDIT_TAKE}`,
            `${API_CONFIG.BASE_URL}AuditLog?take=${AUDIT_TAKE}`,
          ]),
          fetchFirstOk([`${API_CONFIG.BASE_URL}Users`]),
          fetchFirstOk([
            `${API_CONFIG.BASE_URL}Departments`,
            `${API_CONFIG.BASE_URL}Department`,
          ]),
          docUrls.length ? fetchFirstOk(docUrls) : Promise.resolve(null),
        ]);

        const auditList: ApiAuditLog[] = Array.isArray(auditJson) ? auditJson : [];
        const usersList: ApiUser[] = Array.isArray(usersJson) ? usersJson : [];
        const deptsList: ApiDepartment[] = Array.isArray(deptJson) ? deptJson : [];
        const docsList: ApiDocument[] = Array.isArray(docsJson) ? docsJson : [];

        // 3) Build Maps
        const deptNameById = new Map<number, string>();
        deptsList.forEach((d) => {
          const id = pickNumber(d.departmentId ?? d.DepartmentId ?? d.id);
          if (!id) return;
          const name = pickString(
            d.departmentName ?? d.DepartmentName ?? d.name,
            `Dept#${id}`
          );
          deptNameById.set(id, name);
        });

        const userById = new Map<
          number,
          { fullName: string; deptId: number; deptName: string }
        >();
        usersList.forEach((u) => {
          const id = pickNumber(u.userId ?? u.UserId ?? u.id);
          if (!id) return;

          const fullName = buildFullName(u);
          const deptId = pickNumber(u.primaryDepartmentId ?? u.PrimaryDepartmentId);
          const deptName =
            pickString(u.departmentName ?? u.DepartmentName) ||
            (deptId ? deptNameById.get(deptId) : "") ||
            "-";

          userById.set(id, { fullName, deptId, deptName: deptName || "-" });
        });

        const docNameById = new Map<number, string>();
        docsList.forEach((d) => {
          const id = pickNumber(d.documentId ?? d.DocumentId ?? d.id);
          if (!id) return;

          const title = pickString(d.title ?? d.Title ?? d.name);
          const fileName = fileNameFromPath(d.filePath ?? d.FilePath);
          const best = title || fileName;

          docNameById.set(id, best || `Doc#${id}`);
        });

        // ✅ เติม deptId ของ me จาก /Users
        if (!meMapped.primaryDepartmentId && usersList.length) {
          const meFromUsers = usersList.find(
            (u) => pickNumber(u.userId ?? u.UserId ?? u.id) === meMapped!.userId
          );
          const deptFromUsers = pickNumber(
            meFromUsers?.primaryDepartmentId ?? meFromUsers?.PrimaryDepartmentId,
            0
          );

          if (deptFromUsers) {
            meMapped.primaryDepartmentId = deptFromUsers;
            if (!meMapped.departmentName) {
              meMapped.departmentName = deptNameById.get(deptFromUsers) ?? null;
            }
            setMe({ ...meMapped });
          }
        }

        // 4) Map rows
        let mapped: ActivityRow[] = auditList.map((a) => {
          const logId = pickNumber(a.logId ?? a.LogId);
          const actorUserId = pickNumber(a.userId ?? a.UserId);

          const documentIdRaw = a.documentId ?? a.DocumentId ?? null;
          const documentId =
            documentIdRaw === null || documentIdRaw === undefined
              ? null
              : pickNumber(documentIdRaw, 0) || null;

          const folderIdRaw = a.folderId ?? a.FolderId ?? null;
          const folderId =
            folderIdRaw === null || folderIdRaw === undefined
              ? null
              : pickNumber(folderIdRaw, 0) || null;

          const action = pickString(a.actionType ?? a.ActionType, "-");
          const rawDetails = normalizeDetailsToString(a.details ?? a.Details);

          const tsStr =
            pickString(a.timeStamp ?? a.TimeStamp) ||
            pickString(a.timestamp ?? a.Timestamp) ||
            "";
          const ts = safeDateIso(tsStr) ?? new Date(0);

          const parsed: any = safeParseJson(rawDetails);

          const rawEntityType = pickString(a.entityType ?? a.EntityType) || null;

          const entityIdFromApi = a.entityId ?? a.EntityId ?? null;
          const entityIdFromDetails = parsed?.entityId ?? parsed?.EntityId ?? null;

          const deptIdFromApi = pickNumber(a.departmentId ?? a.DepartmentId, 0);
          const deptIdFromDetails = pickNumber(
            parsed?.departmentId ?? parsed?.DepartmentId,
            0
          );

          const actor = userById.get(actorUserId);
          const actorName =
            actor?.fullName || (actorUserId ? `User#${actorUserId}` : "Unknown");

          const fallbackDeptId = actor?.deptId ?? 0;
          const departmentId = deptIdFromApi || deptIdFromDetails || fallbackDeptId;
          const department =
            (departmentId ? deptNameById.get(departmentId) : "") ||
            actor?.deptName ||
            (departmentId ? `Dept#${departmentId}` : "-") ||
            "-";

          const targetUserId =
            pickNumber(a.targetUserId ?? a.TargetUserId, 0) ||
            extractTargetUserId(rawDetails) ||
            0;

          const targetUserNameFromMap =
            targetUserId && userById.get(targetUserId)
              ? userById.get(targetUserId)!.fullName
              : "";

          const targetUserNameFromDetails = extractTargetUsername(rawDetails);
          const targetUserName =
            targetUserNameFromMap ||
            targetUserNameFromDetails ||
            (targetUserId ? `User#${targetUserId}` : "");

          let documentName =
            documentId && docNameById.get(documentId)
              ? (docNameById.get(documentId) as string)
              : "-";

          if (documentName === "-" && rawDetails) {
            const fromDetails = extractDocNameFromDetails(rawDetails);
            if (fromDetails) documentName = fromDetails;
          }

          const entityType = inferEntityType(action, folderId, documentId, rawEntityType);

          const entityId =
            pickString(entityIdFromApi) ||
            pickString(entityIdFromDetails) ||
            (folderId ? String(folderId) : "") ||
            (documentId ? String(documentId) : "") ||
            (departmentId ? String(departmentId) : "") ||
            (targetUserId ? String(targetUserId) : "") ||
            "-";

          let itemName = "-";

          if (entityType === "เอกสาร") {
            itemName = documentName || (documentId ? `เอกสาร #${documentId}` : "-");
          } else if (entityType === "โฟลเดอร์") {
            const folderName = folderNameFromDetails(folderId, rawDetails);
            itemName = folderName || (folderId ? `โฟลเดอร์ #${folderId}` : "-");
          } else if (entityType === "แผนก") {
            const deptName =
              (departmentId ? deptNameById.get(departmentId) : "") ||
              (departmentId ? `แผนก #${departmentId}` : "-");
            itemName = deptName || "-";
          } else if (entityType === "ผู้ใช้") {
            itemName = targetUserName || (targetUserId ? `User#${targetUserId}` : "-");
          } else if (entityType === "สิทธิ์โฟลเดอร์") {
            const folderName = folderNameFromDetails(folderId, rawDetails);
            itemName = folderName
              ? `โฟลเดอร์: ${folderName}`
              : folderId
              ? `โฟลเดอร์ #${folderId}`
              : "-";
          } else if (entityType === "สิทธิ์เอกสาร") {
            itemName =
              documentName && documentName !== "-"
                ? `เอกสาร: ${documentName}`
                : documentId
                ? `เอกสาร #${documentId}`
                : "-";
          } else if (entityType === "บทบาท") {
            const roleName = pickString(parsed?.roleName ?? parsed?.RoleName);
            itemName = roleName || (entityId ? `Role#${entityId}` : "-");
          } else {
            itemName =
              (folderId ? `#${folderId}` : "") ||
              (documentId ? `#${documentId}` : "") ||
              "-";
          }

          const label = actionLabel(action);

          const summary = summaryText({
            action,
            folderId,
            rawDetails,
            itemName,
            documentName,
            targetUserId: targetUserId || null,
            targetUserName,
            departmentId: departmentId || null,
            departmentName: department,
            documentId,
          } as any);

          return {
            logId: logId || Math.floor(Math.random() * 1_000_000_000),
            userId: actorUserId,
            userName: actorName,
            departmentId,
            department,
            action: action || "-",
            folderId,
            documentId,
            entityType,
            entityId,
            itemName,
            actionLabel: label,
            summary,
            rawDetails,
            timestamp: tsStr || ts.toISOString(),
            timestampDate: ts,
          };
        });

        const myUserId = meMapped.userId;
        const myDeptId = pickNumber(meMapped.primaryDepartmentId, 0);

        if (isAdmin) {
          // see all
        } else if (isManager) {
          if (myDeptId) {
            mapped = mapped.filter((x) => x.departmentId === myDeptId);

            const myDeptName =
              deptNameById.get(myDeptId) ||
              meMapped.departmentName ||
              `Dept#${myDeptId}`;
            setFilterDept(`name:${normalizeKeyName(myDeptName)}`);
          } else {
            mapped = mapped.filter((x) => x.userId === myUserId);

            if (!warnedRef.current) {
              warnedRef.current = true;
              await Swal.fire({
                title: "แจ้งเตือน",
                text: "Role=Manager แต่ /Users/me (และ /Users) ยังไม่มี primaryDepartmentId — แสดงเฉพาะกิจกรรมของตัวเองชั่วคราว",
                icon: "warning",
                background: "var(--audit-swal-bg)",
                color: "var(--audit-swal-text)",
                customClass: {
                  popup: "audit-swal-popup",
                  confirmButton: "audit-swal-confirm",
                },
              });
            }
          }
        } else if (isUserRole) {
          mapped = mapped.filter((x) => x.userId === myUserId);
        }

        mapped.sort((a, b) => b.timestampDate.getTime() - a.timestampDate.getTime());
        setRows(mapped);
      } catch (e) {
        console.error(e);
        await Swal.fire({
          title: "ผิดพลาด",
          text: "โหลด AuditLogs ไม่สำเร็จ (ตรวจสอบ API/Token)",
          icon: "error",
          background: "var(--audit-swal-bg)",
          color: "var(--audit-swal-text)",
          customClass: { popup: "audit-swal-popup", confirmButton: "audit-swal-confirm" },
        });
        setRows([]);
      } finally {
        setLoading(false);
      }
    };

    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setPage(1);
  }, [period, search, filterUser, filterDept, filterAction, start, end, pageSize]);

  const roleLowerUI = (me?.roleName ?? "").toLowerCase();
  const isAdminUI = roleLowerUI.includes("admin");
  const isManagerUI = roleLowerUI.includes("manager");
  const isUserUI = !isAdminUI && !isManagerUI;

  const users = useMemo(() => {
    return Array.from(new Set(rows.map((x) => x.userName))).filter(Boolean);
  }, [rows]);

  const actions = useMemo(() => {
    return Array.from(new Set(rows.map((x) => x.action))).filter(Boolean);
  }, [rows]);

  const deptOptions = useMemo(() => {
    const map = new Map<string, { key: string; name: string }>();
    rows.forEach((r) => {
      const name = pickString(r.department, "-");
      const key = normalizeKeyName(name);
      if (!key || key === "-") return;
      if (!map.has(key)) map.set(key, { key, name });
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, "th"));
  }, [rows]);

  const searchLower = search.toLowerCase();
  const startObj = useMemo(() => parseDateInputStart(start), [start]);
  const endObj = useMemo(() => parseDateInputEnd(end), [end]);

  const filtered = useMemo(() => {
    return rows
      .filter((x) => {
        if (!searchLower) return true;
        return (
          x.userName.toLowerCase().includes(searchLower) ||
          x.department.toLowerCase().includes(searchLower) ||
          x.itemName.toLowerCase().includes(searchLower) ||
          x.action.toLowerCase().includes(searchLower) ||
          x.actionLabel.toLowerCase().includes(searchLower) ||
          x.summary.toLowerCase().includes(searchLower) ||
          x.rawDetails.toLowerCase().includes(searchLower)
        );
      })
      .filter((x) => (filterUser === "ทั้งหมด" ? true : x.userName === filterUser))
      .filter((x) => {
        if (filterDept === "ทั้งหมด") return true;
        if (String(filterDept).startsWith("name:")) {
          const key = String(filterDept).slice(5);
          return normalizeKeyName(x.department) === key;
        }
        return x.departmentId === Number(filterDept);
      })
      .filter((x) => (filterAction === "ทั้งหมด" ? true : x.action === filterAction))
      .filter((x) => {
        if (!startObj && !endObj) return true;
        const t = x.timestampDate;
        if (startObj && t < startObj) return false;
        if (endObj && t > endObj) return false;
        return true;
      });
  }, [rows, searchLower, filterUser, filterDept, filterAction, startObj, endObj]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const visible = useMemo(() => {
    return filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  }, [filtered, safePage, pageSize]);

  // ✅ Mobile Filter Popup (อิง tokens กลาง)
  const openMobileFilterPopup = async () => {
    const periodLabel = (p: Period) => {
      if (p === "today") return "วันนี้";
      if (p === "week") return "สัปดาห์นี้";
      if (p === "month") return "เดือนนี้";
      if (p === "year") return "ปีนี้";
      if (p === "all") return "ทั้งหมด";
      return "กำหนดเอง";
    };

    const today = (() => {
      const d = new Date();
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${dd}`;
    })();

    const startInit = start || today;
    const endInit = end || today;

    const optUsers = [
      `<option value="ทั้งหมด"${filterUser === "ทั้งหมด" ? " selected" : ""}>ผู้ใช้: ทั้งหมด</option>`,
      ...users.map(
        (u) =>
          `<option value="${escapeHtml(u)}"${
            filterUser === u ? " selected" : ""
          }>ผู้ใช้: ${escapeHtml(u)}</option>`
      ),
    ].join("");

    const optDepts = [
      `<option value="ทั้งหมด"${filterDept === "ทั้งหมด" ? " selected" : ""}>แผนก: ทั้งหมด</option>`,
      ...deptOptions.map((d) => {
        const v = `name:${d.key}`;
        return `<option value="${escapeHtml(v)}"${
          filterDept === v ? " selected" : ""
        }>แผนก: ${escapeHtml(d.name)}</option>`;
      }),
    ].join("");

    const optActions = [
      `<option value="ทั้งหมด"${
        filterAction === "ทั้งหมด" ? " selected" : ""
      }>กิจกรรม: ทั้งหมด</option>`,
      ...actions.map((a) => {
        const label = actionLabel(a);
        const text = label && label !== a ? `${a} (${label})` : a;
        return `<option value="${escapeHtml(a)}"${
          filterAction === a ? " selected" : ""
        }>กิจกรรม: ${escapeHtml(text)}</option>`;
      }),
    ].join("");

    const varStyle =
      "--mf-panel:var(--report-surface);--mf-border:var(--report-border-2);--mf-text:var(--report-text);--mf-muted:var(--report-muted);--mf-accent:var(--report-accent);--mf-accent2:var(--report-pill-active-bg);";

    await Swal.fire({
      title: "ตัวกรอง",
      width: "min(92vw, 520px)",
      padding: 14,
      heightAuto: false,
      confirmButtonText: "ใช้ตัวกรอง",
      showCancelButton: true,
      cancelButtonText: "ปิด",
      background: "var(--audit-swal-bg)",
      color: "var(--audit-swal-text)",
      customClass: {
        popup: "audit-swal-popup",
        confirmButton: "audit-swal-confirm",
        cancelButton: "audit-swal-cancel",
        title: "audit-swal-title",
        htmlContainer: "audit-swal-html",
      },
      html: `
        <style>
          .mf-scroll{max-height:70vh;overflow:auto;padding-right:6px;color:var(--mf-text);}
          .mf-section-title{font-weight:900;margin:8px 0 8px;font-size:13px;color:var(--mf-text);}
          .mf-grid-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;}
          .mf-btn{padding:10px;border-radius:12px;border:1px solid var(--mf-border);background:var(--mf-panel);color:var(--mf-text);font-weight:900;cursor:pointer;white-space:nowrap;}
          .mf-btn.active{border-color:var(--mf-accent2);background:var(--mf-accent2);color:white;}
          .mf-col{display:grid;grid-template-columns:1fr;gap:8px;}
          .mf-input,.mf-select{width:100%;padding:10px;border-radius:12px;border:1px solid var(--mf-border);background:var(--mf-panel);color:var(--mf-text);box-sizing:border-box;}
          .mf-row-2{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
          .mf-hint{margin-top:8px;font-size:11px;opacity:.8;color:var(--mf-muted);}
          @media (max-width:380px){.mf-row-2{grid-template-columns:1fr;}.mf-grid-3{grid-template-columns:repeat(2,minmax(0,1fr));}}
        </style>

        <div class="mf-scroll" style="text-align:left; ${varStyle}">
          <div class="mf-section-title">ช่วงเวลา</div>
          <div id="mf-period" class="mf-grid-3" data-selected="${escapeHtml(period)}">
            ${(["today", "week", "month", "year", "all"] as const)
              .map((p) => {
                const active = period === p;
                return `
                  <button type="button" class="mf-btn ${active ? "active" : ""}" data-period="${p}">
                    ${periodLabel(p)}
                  </button>
                `;
              })
              .join("")}
          </div>

          <div class="mf-section-title" style="margin-top:12px;">กำหนดเอง (เลือกวัน)</div>
          <div class="mf-row-2">
            <input id="mf-start" type="date" class="mf-input" value="${escapeHtml(
              startInit
            )}" />
            <input id="mf-end" type="date" class="mf-input" value="${escapeHtml(
              endInit
            )}" />
          </div>
          <div class="mf-hint">* ถ้าเลือกวันเอง ระบบจะถือเป็น “กำหนดเอง (custom)”</div>

          <div class="mf-section-title" style="margin-top:14px;">ตัวกรองเพิ่มเติม</div>
          <div class="mf-col">
            <select id="mf-user" class="mf-select" ${isUserUI ? "disabled" : ""}>
              ${optUsers}
            </select>

            <select id="mf-dept" class="mf-select" ${
              !isAdminUI ? "disabled" : ""
            }>
              ${optDepts}
            </select>

            <select id="mf-action" class="mf-select">
              ${optActions}
            </select>
          </div>
        </div>
      `,
      didOpen: () => {
        const wrap = document.getElementById("mf-period") as HTMLElement | null;

        wrap?.querySelectorAll("button[data-period]")?.forEach((btn) => {
          btn.addEventListener("click", () => {
            const p = (btn as HTMLButtonElement).dataset.period as Period;
            if (!wrap) return;
            wrap.dataset.selected = p;

            wrap.querySelectorAll("button[data-period]").forEach((b) => {
              (b as HTMLButtonElement).classList.remove("active");
            });
            (btn as HTMLButtonElement).classList.add("active");
          });
        });

        const sEl = document.getElementById("mf-start") as HTMLInputElement | null;
        const eEl = document.getElementById("mf-end") as HTMLInputElement | null;

        const markCustom = () => {
          if (!wrap) return;
          wrap.dataset.selected = "custom";
          wrap.querySelectorAll("button[data-period]").forEach((b) => {
            (b as HTMLButtonElement).classList.remove("active");
          });
        };

        sEl?.addEventListener("change", markCustom);
        eEl?.addEventListener("change", markCustom);
      },
      preConfirm: () => {
        const wrap = document.getElementById("mf-period") as any;
        const chosen: Period = (wrap?.dataset?.selected as Period) || period;

        const u = (document.getElementById("mf-user") as HTMLSelectElement)?.value;
        const d = (document.getElementById("mf-dept") as HTMLSelectElement)?.value;
        const a = (document.getElementById("mf-action") as HTMLSelectElement)?.value;

        const s = (document.getElementById("mf-start") as HTMLInputElement)?.value || "";
        const e = (document.getElementById("mf-end") as HTMLInputElement)?.value || "";

        return { chosen, u, d, a, s, e };
      },
    }).then((res) => {
      if (!res.isConfirmed) return;

      const v = res.value as any;
      const chosen: Period = v?.chosen || period;

      if (chosen === "custom") {
        const s = String(v?.s || "").trim();
        const e = String(v?.e || "").trim();
        setStart(s);
        setEnd(e);
        setPeriod("custom");
      } else {
        applyQuickRange(chosen as Exclude<Period, "custom">);
      }

      if (!isUserUI) setFilterUser(v?.u ?? "ทั้งหมด");
      if (isAdminUI) setFilterDept(v?.d ?? "ทั้งหมด");
      setFilterAction(v?.a ?? "ทั้งหมด");
    });
  };

  const resetFilters = () => {
    setSearch("");
    setFilterAction("ทั้งหมด");
    if (!isUserUI) setFilterUser("ทั้งหมด");
    if (isAdminUI) setFilterDept("ทั้งหมด");
    applyQuickRange("today");
  };

  const inputBase =
    "w-full rounded-2xl border px-4 py-3 text-[13px] font-semibold outline-none transition";
  const inputTheme =
    "border-[color:var(--report-border-2)] bg-[var(--report-surface)] text-[var(--report-text)] placeholder:text-[var(--report-muted)] focus:ring-4 focus:ring-[color:var(--report-focus-ring)]";

  return (
    <div
      className={[
        "relative min-h-screen w-full px-4 sm:px-8 py-6 sm:py-10 outline-none overflow-hidden",
        "text-[var(--report-text)]",
      ].join(" ")}
      tabIndex={0}
      data-dark={darkMode ? "1" : "0"}
    >
      {/* ✅ Background เต็มจอ (อิง tokens กลาง) */}
      <div className="page-bg fixed inset-0 -z-10 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--report-bg-from)] via-[var(--report-bg-via)] to-[var(--report-bg-to)]" />
        <div className="absolute inset-0 opacity-[0.22] bg-[image:var(--report-dot-grid)] bg-[size:18px_18px]" />
        <div className="absolute -top-24 -right-24 h-[520px] w-[520px] rounded-full bg-[var(--report-blob-1)] blur-[120px]" />
        <div className="absolute -bottom-28 -left-28 h-[520px] w-[520px] rounded-full bg-[var(--report-blob-2)] blur-[130px]" />
        <div className="absolute top-[30%] left-[55%] h-[420px] w-[420px] rounded-full bg-[var(--report-blob-3)] blur-[140px]" />
        <div className="absolute inset-0 bg-[image:var(--report-vignette)] opacity-60" />
      </div>

      <main className="relative z-10 mx-auto flex w-full max-w-[1700px] flex-col gap-10">
        <div
          className={[
            "w-full overflow-hidden rounded-[2.5rem] border",
            "border-[color:var(--report-border)]",
            "bg-[var(--report-surface)] backdrop-blur-md",
            "shadow-[0_18px_55px_rgba(25,15,5,0.12)]",
            "transition-all duration-300 transform-gpu",
            "hover:shadow-[0_26px_80px_rgba(25,15,5,0.18)] hover:-translate-y-[2px]",
            "warp-in",
          ].join(" ")}
          style={delay(0)}
        >
          <header
            className={[
              "border-b border-[color:var(--report-border)]",
              "bg-gradient-to-r from-[var(--report-accent-soft-1)] via-[var(--report-accent-soft-2)] to-[var(--report-accent-soft-3)]",
              "text-[var(--report-title)] px-6 py-5 sm:py-6",
              "warp-in",
            ].join(" ")}
            style={delay(80)}
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 group">
                <div
                  className={[
                    "h-10 w-10 rounded-2xl border shadow-sm flex items-center justify-center",
                    "bg-[var(--report-surface-2)] border-[color:var(--report-border)]",
                    "transition-transform duration-200 transform-gpu group-hover:scale-[1.06]",
                  ].join(" ")}
                >
                  <span className="text-xl">📜</span>
                </div>

                <div className="transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                    รายงานกิจกรรมผู้ใช้งาน (Audit Logs)
                  </h1>

                  <p className="text-xs sm:text-[13px] font-semibold text-[var(--report-muted)]">
                    {me?.departmentName ? (
                      <>
                        แผนกของฉัน: <b>{me.departmentName}</b> | Role:{" "}
                        <b>{me.roleName}</b>
                      </>
                    ) : (
                      <>ติดตามกิจกรรมการใช้งานภายในระบบ</>
                    )}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={openMobileFilterPopup}
                className={[
                  "sm:hidden inline-flex items-center gap-2 rounded-full border px-4 py-2 font-extrabold",
                  "border-[color:var(--report-border)] bg-[var(--report-surface-2)] text-[var(--report-title)] hover:bg-[var(--report-surface)]",
                  "transition-all duration-200 active:scale-[0.98]",
                ].join(" ")}
                title="เปิดตัวกรอง"
              >
                <Filter size={18} />
                <span className="text-[12px]">ตัวกรอง</span>
              </button>
            </div>

            <div className="mt-5 h-[1px] w-full bg-white/60 dark:bg-white/10" />
          </header>

          <section className="p-6 sm:p-10 bg-[var(--report-surface-soft)] space-y-8">
            {/* =========================
               FILTER BAR (Desktop + quick mobile search)
            ========================= */}
            <div
              className={[
                "rounded-[2rem] border bg-[var(--report-surface)] backdrop-blur-md p-4 sm:p-6",
                "border-[color:var(--report-border)]",
                "shadow-[0_14px_40px_rgba(25,15,5,0.08)]",
                "warp-in",
              ].join(" ")}
              style={delay(160)}
            >
              {/* Mobile quick: search + pills */}
              <div className="sm:hidden space-y-3">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหา (ผู้ใช้ / แผนก / รายการ / รายละเอียด)..."
                  className={`${inputBase} ${inputTheme}`}
                />

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className={mobilePeriodPill(period === "today")}
                    onClick={() => applyQuickRange("today")}
                  >
                    วันนี้
                  </button>
                  <button
                    type="button"
                    className={mobilePeriodPill(period === "week")}
                    onClick={() => applyQuickRange("week")}
                  >
                    สัปดาห์นี้
                  </button>
                  <button
                    type="button"
                    className={mobilePeriodPill(period === "month")}
                    onClick={() => applyQuickRange("month")}
                  >
                    เดือนนี้
                  </button>
                  <button
                    type="button"
                    className={mobilePeriodPill(period === "all")}
                    onClick={() => applyQuickRange("all")}
                  >
                    ทั้งหมด
                  </button>
                </div>

                <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--report-muted)]">
                  <span>
                    แสดง: {filtered.length} รายการ
                    {filtered.length !== rows.length ? ` (จากทั้งหมด ${rows.length})` : ""}
                  </span>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="underline font-extrabold opacity-85 hover:opacity-100"
                  >
                    รีเซ็ต
                  </button>
                </div>
              </div>

              {/* Desktop filter */}
              <div className="hidden sm:block space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className={pill(period === "today")}
                    onClick={() => applyQuickRange("today")}
                  >
                    วันนี้
                  </button>
                  <button
                    type="button"
                    className={pill(period === "week")}
                    onClick={() => applyQuickRange("week")}
                  >
                    สัปดาห์นี้
                  </button>
                  <button
                    type="button"
                    className={pill(period === "month")}
                    onClick={() => applyQuickRange("month")}
                  >
                    เดือนนี้
                  </button>
                  <button
                    type="button"
                    className={pill(period === "year")}
                    onClick={() => applyQuickRange("year")}
                  >
                    ปีนี้
                  </button>
                  <button
                    type="button"
                    className={pill(period === "all")}
                    onClick={() => applyQuickRange("all")}
                  >
                    ทั้งหมด
                  </button>

                  <div className="ml-auto flex items-center gap-3">
                    <span className="text-[12px] font-semibold text-[var(--report-muted)]">
                      แสดง:{" "}
                      <b className="text-[var(--report-title)]">{filtered.length}</b> รายการ
                      {filtered.length !== rows.length ? (
                        <>
                          {" "}
                          (จาก <b>{rows.length}</b>)
                        </>
                      ) : null}
                    </span>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="px-4 py-2 rounded-full border font-extrabold text-[12px] transition hover:-translate-y-[1px] active:scale-95
                      border-[color:var(--report-border)] bg-[var(--report-surface-2)] text-[var(--report-title)] hover:bg-[var(--report-surface)]"
                    >
                      รีเซ็ตตัวกรอง
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-12 gap-3">
                  <div className="col-span-12 md:col-span-4">
                    <label className="block text-[12px] font-extrabold text-[var(--report-muted)] mb-2">
                      ค้นหา
                    </label>
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="ผู้ใช้ / แผนก / รายการ / รายละเอียด..."
                      className={`${inputBase} ${inputTheme}`}
                    />
                  </div>

                  <div className="col-span-12 md:col-span-2">
                    <label className="block text-[12px] font-extrabold text-[var(--report-muted)] mb-2">
                      ผู้ใช้
                    </label>
                    <select
                      className={`${inputBase} ${inputTheme} disabled:opacity-50`}
                      value={filterUser}
                      onChange={(e) => setFilterUser(e.target.value)}
                      disabled={isUserUI}
                    >
                      <option value="ทั้งหมด">ทั้งหมด</option>
                      {users.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-12 md:col-span-2">
                    <label className="block text-[12px] font-extrabold text-[var(--report-muted)] mb-2">
                      แผนก
                    </label>
                    <select
                      className={`${inputBase} ${inputTheme} disabled:opacity-50`}
                      value={filterDept}
                      onChange={(e) => setFilterDept(e.target.value)}
                      disabled={!isAdminUI}
                      title={!isAdminUI ? "Manager/User ถูกจำกัดแผนกตามสิทธิ์" : ""}
                    >
                      <option value="ทั้งหมด">ทั้งหมด</option>
                      {deptOptions.map((d) => (
                        <option key={d.key} value={`name:${d.key}`}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-12 md:col-span-2">
                    <label className="block text-[12px] font-extrabold text-[var(--report-muted)] mb-2">
                      กิจกรรม
                    </label>
                    <select
                      className={`${inputBase} ${inputTheme}`}
                      value={filterAction}
                      onChange={(e) => setFilterAction(e.target.value)}
                    >
                      <option value="ทั้งหมด">ทั้งหมด</option>
                      {actions.map((a) => {
                        const label = actionLabel(a);
                        return (
                          <option key={a} value={a}>
                            {label && label !== a ? `${label} (${a})` : a}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="col-span-12 md:col-span-2">
                    <label className="block text-[12px] font-extrabold text-[var(--report-muted)] mb-2">
                      วันที่ (กำหนดเอง)
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={start}
                        onChange={(e) => {
                          setStart(e.target.value);
                          setPeriod("custom");
                        }}
                        className={`${inputBase} ${inputTheme} px-3`}
                      />
                      <input
                        type="date"
                        value={end}
                        onChange={(e) => {
                          setEnd(e.target.value);
                          setPeriod("custom");
                        }}
                        className={`${inputBase} ${inputTheme} px-3`}
                      />
                    </div>
                    <div className="mt-2 text-[11px] font-semibold text-[var(--report-muted)] opacity-80">
                      * เปลี่ยนวันที่เอง = custom
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ===== TABLE ===== */}
            <section
              className={[
                "rounded-[2rem] border bg-[var(--report-surface)] backdrop-blur-md overflow-hidden",
                "border-[color:var(--report-border)]",
                "shadow-[0_14px_40px_rgba(25,15,5,0.10)]",
                "warp-in",
              ].join(" ")}
              style={delay(240)}
            >
              <div className="bg-[var(--report-surface-header)] border-b border-[color:var(--report-border)] px-6 py-4">
                <h2 className="text-lg font-extrabold text-[var(--report-title)]">
                  รายการกิจกรรม
                </h2>
              </div>

              {/* Desktop table */}
              <div className="hidden sm:block bg-[var(--report-surface)]">
                <div className="table-scroll overflow-x-auto touch-pan-x">
                  <table className="min-w-[1100px] w-full text-sm">
                    <thead className="text-[var(--report-muted)] font-semibold">
                      <tr className="bg-[var(--report-surface-softer)]">
                        <th className="p-3 text-left">ผู้ใช้</th>
                        <th className="p-3 text-left">แผนก</th>
                        <th className="p-3 text-left">ประเภท</th>
                        <th className="p-3 text-left">รายการ</th>
                        <th className="p-3 text-left">กิจกรรม</th>
                        <th className="p-3 text-left">เวลา</th>
                      </tr>
                    </thead>

                    <tbody>
                      {visible.map((x) => (
                        <tr
                          key={x.logId}
                          className="border-t border-[color:var(--report-border)] even:bg-[var(--report-surface-row-even)] hover:bg-[var(--report-surface-row-hover)] align-top text-[16px]"
                        >
                          <td className="p-3">{x.userName}</td>

                          <td className="p-3">
                            <DepartmentBadge deptName={x.department || "-"} />
                          </td>

                          <td className="p-3">
                            <span className="px-2 py-1 rounded-full border border-[color:var(--report-border)] bg-[var(--report-surface-softer)] text-[var(--report-muted)] text-xs font-bold">
                              {x.entityType}
                            </span>
                          </td>

                          <td className="p-3">
                            <div className="font-semibold">{x.itemName || "-"}</div>

                            {x.folderId ? (
                              <div className="text-xs opacity-70">
                                FolderId: #{x.folderId}
                              </div>
                            ) : x.documentId ? (
                              <div className="text-xs opacity-70">
                                DocumentId: #{x.documentId}
                              </div>
                            ) : x.entityId && x.entityId !== "-" ? (
                              <div className="text-xs opacity-70">
                                EntityId: {x.entityId}
                              </div>
                            ) : null}
                          </td>

                          <td className="p-3">
                            <div className="font-semibold">{x.actionLabel}</div>

                            {x.summary ? (
                              <div className="text-xs opacity-80 whitespace-pre-wrap">
                                {x.summary}
                              </div>
                            ) : (
                              <div className="text-xs opacity-60">-</div>
                            )}

                            {x.rawDetails ? (
                              <button
                                className="mt-2 text-xs underline opacity-80 hover:opacity-100"
                                onClick={() =>
                                  showDetailsPopup(`${x.actionLabel}`, x.rawDetails)
                                }
                                type="button"
                              >
                                ดูรายละเอียด
                              </button>
                            ) : null}
                          </td>

                          <td className="p-3 whitespace-nowrap">
                            {x.timestampDate.toLocaleString()}
                          </td>
                        </tr>
                      ))}

                      {!loading && visible.length === 0 && (
                        <tr>
                          <td className="p-6 text-center opacity-70" colSpan={6}>
                            ไม่พบข้อมูลกิจกรรมที่ตรงกับเงื่อนไข
                          </td>
                        </tr>
                      )}

                      {loading && (
                        <tr>
                          <td className="p-6 text-center opacity-70" colSpan={6}>
                            กำลังโหลดข้อมูล...
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile list */}
              <div className="sm:hidden bg-[var(--report-surface)] p-3 space-y-2">
                {!loading && visible.length === 0 && (
                  <div className="py-10 text-center opacity-70 text-sm">
                    ไม่พบข้อมูลกิจกรรมที่ตรงกับเงื่อนไข
                  </div>
                )}

                {loading && (
                  <div className="py-10 text-center opacity-70 text-sm">
                    กำลังโหลดข้อมูล...
                  </div>
                )}

                {!loading &&
                  visible.map((x) => {
                    const title = String(x.itemName || "-")
                      .replace(/^เอกสาร:\s*/i, "")
                      .replace(/^โฟลเดอร์:\s*/i, "");

                    const dateOnly = x.timestampDate.toLocaleDateString("th-TH");

                    return (
                      <div
                        key={x.logId}
                        className="rounded-2xl border border-[color:var(--report-border)] bg-[var(--report-surface)] shadow-[0_6px_14px_rgba(20,10,0,0.06)] p-3"
                      >
                        <div className="font-extrabold text-[13px] truncate">
                          {title || "-"}
                        </div>

                        <div className="mt-1 flex items-center gap-2 min-w-0">
                          <div className="text-[12px] font-bold truncate min-w-0">
                            {x.userName}
                          </div>

                          <div className="ml-auto flex items-center gap-1 shrink-0">
                            {!!x.department && x.department !== "-" && (
                              <span className="px-2 py-[3px] rounded-full border border-[color:var(--report-border)] bg-[var(--report-surface-softer)] text-[var(--report-muted)] text-[10px] font-extrabold max-w-[120px] truncate">
                                {x.department}
                              </span>
                            )}

                            <span className="px-2 py-[3px] rounded-full border border-[color:var(--report-border)] bg-[var(--report-surface-softer)] text-[var(--report-muted)] text-[10px] font-extrabold">
                              {x.entityType}
                            </span>
                          </div>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-3">
                          {x.rawDetails ? (
                            <button
                              className="text-[12px] underline font-extrabold opacity-90 hover:opacity-100"
                              onClick={() =>
                                showDetailsPopup(`${actionLabel(x.action)}`, x.rawDetails)
                              }
                              type="button"
                            >
                              ดูรายละเอียด
                            </button>
                          ) : (
                            <span />
                          )}

                          <div className="text-[11px] font-semibold opacity-70 whitespace-nowrap">
                            {dateOnly}
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>

              {/* PAGINATION */}
              <div className="flex items-center justify-end gap-4 px-4 py-2 text-xs text-[var(--report-muted)] bg-[var(--report-surface-softer)] border-t border-[color:var(--report-border)]">
                <div className="hidden sm:flex items-center gap-2 mr-auto">
                  <span className="font-extrabold text-[var(--report-title)]">
                    หน้า {safePage}/{totalPages}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <span className="font-semibold">Rows per page:</span>
                  <select
                    className="border border-[color:var(--report-border-2)] rounded px-2 py-1 bg-[var(--report-surface)] font-semibold"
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

                <span>
                  {filtered.length === 0
                    ? "0–0 of 0"
                    : `${(safePage - 1) * pageSize + 1}–${Math.min(
                        filtered.length,
                        safePage * pageSize
                      )} of ${filtered.length}`}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    className="w-7 h-7 border border-[color:var(--report-border-2)] rounded bg-[var(--report-surface)] hover:bg-[var(--report-surface-2)] disabled:opacity-40 transition"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={safePage <= 1}
                    title="ก่อนหน้า"
                  >
                    {"<"}
                  </button>
                  <button
                    type="button"
                    className="w-7 h-7 border border-[color:var(--report-border-2)] rounded bg-[var(--report-surface)] hover:bg-[var(--report-surface-2)] disabled:opacity-40 transition"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safePage >= totalPages}
                    title="ถัดไป"
                  >
                    {">"}
                  </button>
                </div>
              </div>
            </section>
          </section>
        </div>
      </main>
    </div>
  );
}
