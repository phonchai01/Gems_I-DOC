"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import { authFetch } from "@/lib/authFetch";
import { API_CONFIG } from "@/api_config";
import { DepartmentBadge } from "../../components/department/DepartmentBadge";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from "recharts";

/* =========================
   SweetAlert2 (theme via CSS variables)
========================= */
const SWAL_BASE = {
  confirmButtonText: "ตกลง",
  buttonsStyling: false,
  customClass: {
    popup: "idoc-swal-popup",
    title: "idoc-swal-title",
    htmlContainer: "idoc-swal-text",
    confirmButton: "idoc-swal-confirm",
    cancelButton: "idoc-swal-cancel",
    icon: "idoc-swal-icon",
  },
} as const;

const alertError = (msg: string) =>
  Swal.fire({
    ...SWAL_BASE,
    icon: "error",
    title: "ผิดพลาด!",
    text: msg,
  });

const alertInfo = (msg: string) =>
  Swal.fire({
    ...SWAL_BASE,
    icon: "info",
    title: "แจ้งเตือน",
    text: msg,
  });

/* =========================
   Types (ยืดหยุ่นให้เข้ากับ API)
========================= */
type ApiUser = {
  userId?: number;
  UserId?: number;
  id?: number;

  username?: string | null;
  Username?: string | null;

  roleName?: string | null;
  RoleName?: string | null;
  role?: string | null;

  primaryDepartmentId?: number | null;
  PrimaryDepartmentId?: number | null;

  departmentName?: string | null;
  DepartmentName?: string | null;
};

type Me = {
  userId: number;
  username: string;
  roleName: string;
  primaryDepartmentId: number;
  departmentName?: string | null;
};

type ApiDocument = {
  documentId?: number;
  DocumentId?: number;
  id?: number;

  title?: string | null;
  Title?: string | null;
  name?: string | null;

  status?: string | null;
  Status?: string | null;
  documentStatus?: string | null;
  DocumentStatus?: string | null;

  departmentId?: number | null;
  DepartmentId?: number | null;

  departmentName?: string | null;
  DepartmentName?: string | null;

  // owner / uploader
  uploadedBy?: number | null;
  UploadedBy?: number | null;
  ownerId?: number | null;
  OwnerId?: number | null;
  createdBy?: number | null;
  CreatedBy?: number | null;

  createdAt?: string | null;
  CreatedAt?: string | null;

  approvedAt?: string | null;
  ApprovedAt?: string | null;

  filePath?: string | null;
  FilePath?: string | null;

  fileType?: string | null;
  FileType?: string | null;
};

type DocStatus = "Approved" | "Rejected" | "Pending" | "Draft";

type DocRow = {
  id: number;
  title: string;

  status: DocStatus;
  rawStatus: string;

  // ✅ เอาไว้ตัด status null/ว่าง ออกจาก donut + table
  isNullStatus: boolean;

  departmentId: number;
  departmentName: string;

  ownerId: number;

  createdAtIso: string;
  createdAt: Date | null;

  approvedAtIso: string;
  approvedAt: Date | null;

  filePath: string;
  fileName: string;
  ext: string;
  fileType: string;
};

type Period = "all" | "today" | "month" | "year";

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
function safeDate(iso?: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d;
}
function fileNameFromPath(path?: string | null) {
  const p = String(path ?? "").trim();
  if (!p) return "";
  const parts = p.split(/[\\/]/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : p;
}
function fileExt(name: string) {
  const n = (name ?? "").trim();
  const m = n.match(/\.([a-z0-9]+)$/i);
  return (m?.[1] ?? "none").toLowerCase();
}
function normalizeStatus(s: string): DocStatus {
  const x = (s ?? "").trim().toLowerCase();
  if (x.includes("approve")) return "Approved";
  if (x.includes("reject")) return "Rejected";
  if (x.includes("pending") || x.includes("wait")) return "Pending";
  return "Draft";
}
function getRoleFlags(roleName: string) {
  const roleLower = (roleName ?? "").toLowerCase();
  const isAdmin = roleLower.includes("admin");
  const isManager = !isAdmin && roleLower.includes("manager");
  const isUser = !isAdmin && !isManager;
  return { isAdmin, isManager, isUser };
}

function toCsvBOM(rows: Record<string, any>[]) {
  const bom = "\uFEFF";
  if (!rows.length) return bom + "empty\n";
  const headers = Object.keys(rows[0]);
  const esc = (v: any) => {
    const s = String(v ?? "");
    if (s.includes('"') || s.includes(",") || s.includes("\n"))
      return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const lines = [
    headers.join(","),
    ...rows.map((r) => headers.map((h) => esc(r[h])).join(",")),
  ];
  return bom + lines.join("\n");
}
function downloadTextFile(filename: string, content: string, mime = "text/csv") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function fetchFirstOkJson(urls: string[]) {
  for (const url of urls) {
    if (!url) continue;
    try {
      const res = await authFetch(url);
      if (!res.ok) continue;
      const json = await res.json().catch(() => null);
      if (json) return json;
    } catch {
      // ignore
    }
  }
  return null;
}
function arrayFromPossible(json: any): any[] {
  if (Array.isArray(json)) return json;
  if (Array.isArray(json?.data)) return json.data;
  if (Array.isArray(json?.items)) return json.items;
  if (Array.isArray(json?.result)) return json.result;
  return [];
}

/* =========================
   Period helpers
========================= */
function startOfAll() {
  return new Date(0);
}
function endOfAll(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}
function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}
function endOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}
function startOfWeekMonday(d: Date) {
  const dd = new Date(d);
  const day = (dd.getDay() + 6) % 7; // Monday=0
  dd.setDate(dd.getDate() - day);
  return startOfDay(dd);
}
function endOfWeekSunday(d: Date) {
  const s = startOfWeekMonday(d);
  const e = new Date(s);
  e.setDate(e.getDate() + 6);
  return endOfDay(e);
}
function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
}
function endOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
}
function startOfYear(d: Date) {
  return new Date(d.getFullYear(), 0, 1, 0, 0, 0, 0);
}
function endOfYear(d: Date) {
  return new Date(d.getFullYear(), 11, 31, 23, 59, 59, 999);
}
function isBetween(t: Date, a: Date, b: Date) {
  return t >= a && t <= b;
}

function toYmd(d: Date) {
  const yyyy = d.getFullYear().toString();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/* date input yyyy-mm-dd -> Date */
function parseInputDate(value: string): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return isNaN(dt.getTime()) ? null : dt;
}
function parseInputStart(value: string): Date | null {
  const d = parseInputDate(value);
  return d ? startOfDay(d) : null;
}
function parseInputEnd(value: string): Date | null {
  const d = parseInputDate(value);
  return d ? endOfDay(d) : null;
}

function statusBadgeClass(s: DocStatus) {
  // (สถานะยังใช้สีมาตรฐานของ tailwind ได้เลย)
  if (s === "Approved") return "bg-green-600 text-white dark:bg-green-500";
  if (s === "Rejected") return "bg-red-600 text-white dark:bg-red-500";
  if (s === "Pending") return "bg-amber-500 text-white dark:bg-amber-400";
  return "bg-gray-500 text-white dark:bg-slate-500";
}

/* =========================
   UI small components
========================= */
function StatCard({
  title,
  value,
  subtitle,
}: {
  title: string;
  value: number;
  subtitle?: string;
}) {
  const t = (title ?? "").toLowerCase();
  const tone =
    t.includes("approve")
      ? "approved"
      : t.includes("reject")
      ? "rejected"
      : t.includes("pending")
      ? "pending"
      : "total";

  const toneBadge =
    tone === "approved"
      ? "bg-green-500 dark:bg-green-400"
      : tone === "rejected"
      ? "bg-red-500 dark:bg-red-400"
      : tone === "pending"
      ? "bg-amber-500 dark:bg-amber-400"
      : "bg-[color:var(--report-muted)] dark:bg-slate-300";

  const toneRing =
    tone === "approved"
      ? "hover:ring-green-500/20 dark:hover:ring-green-400/15"
      : tone === "rejected"
      ? "hover:ring-red-500/20 dark:hover:ring-red-400/15"
      : tone === "pending"
      ? "hover:ring-amber-500/20 dark:hover:ring-amber-400/15"
      : "hover:ring-[color:var(--report-focus-ring)]";

  return (
    <div
      className={[
        "bg-[color:var(--report-surface)] backdrop-blur-sm",
        "shadow-[0_12px_34px_rgba(20,10,0,0.10)] dark:shadow-[0_18px_60px_rgba(0,0,0,0.35)]",
        "rounded-[2rem] border border-[color:var(--report-border)] p-5",
        "transition-all duration-200 transform-gpu",
        "hover:-translate-y-[2px] hover:shadow-[0_18px_52px_rgba(20,10,0,0.14)] dark:hover:shadow-[0_22px_70px_rgba(0,0,0,0.45)]",
        "hover:ring-4",
        toneRing,
      ].join(" ")}
    >
      <div className="flex items-center gap-2">
        <div className={`w-2.5 h-2.5 rounded-full ${toneBadge}`} />
        <div className="text-[color:var(--report-muted)] font-extrabold text-[18px]">
          {title}
        </div>
      </div>

      <div className="text-[color:var(--report-text)] font-extrabold text-[46px] leading-none mt-3">
        {value}
      </div>

      {subtitle ? (
        <div className="text-[color:var(--report-muted)] opacity-70 text-sm mt-2 font-semibold">
          {subtitle}
        </div>
      ) : null}
    </div>
  );
}

/* =========================
   Mobile-only UI helpers
========================= */
function mobilePeriodPill(active: boolean) {
  return [
    "w-full px-3 py-2 rounded-full border text-[13px] font-extrabold",
    "transition-all duration-200 transform-gpu",
    "active:scale-[0.98]",
    "focus:outline-none focus:ring-4 focus:ring-[color:var(--report-focus-ring)]",
    active
      ? "bg-[color:var(--report-pill-active-bg)] text-[color:var(--report-pill-active-text)] border-[color:var(--report-pill-active-border)] shadow-[0_10px_22px_rgba(20,10,0,0.16)]"
      : "bg-[color:var(--report-pill-inactive-bg)] border-[color:var(--report-pill-inactive-border)] hover:bg-[color:var(--report-pill-inactive-hover-bg)]",
  ].join(" ");
}

function mobileStatusChipClass(s: DocStatus) {
  if (s === "Approved")
    return "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/25 dark:text-green-200 dark:border-green-800/60";
  if (s === "Rejected")
    return "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/25 dark:text-red-200 dark:border-red-800/60";
  if (s === "Pending")
    return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/25 dark:text-amber-200 dark:border-amber-800/60";
  return "bg-gray-50 text-gray-700 border-gray-200 dark:bg-slate-800/45 dark:text-slate-200 dark:border-slate-700/60";
}

function MobileMiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "approved" | "rejected" | "pending" | "total";
}) {
  const dot =
    tone === "approved"
      ? "bg-green-500 dark:bg-green-400"
      : tone === "rejected"
      ? "bg-red-500 dark:bg-red-400"
      : tone === "pending"
      ? "bg-amber-500 dark:bg-amber-400"
      : "bg-[color:var(--report-muted)] dark:bg-slate-300";

  const ring =
    tone === "approved"
      ? "hover:ring-green-500/15 dark:hover:ring-green-400/15"
      : tone === "rejected"
      ? "hover:ring-red-500/15 dark:hover:ring-red-400/15"
      : tone === "pending"
      ? "hover:ring-amber-500/15 dark:hover:ring-amber-400/15"
      : "hover:ring-[color:var(--report-focus-ring)]";

  return (
    <div
      className={[
        "rounded-[1.35rem] border border-[color:var(--report-border)] bg-[color:var(--report-surface)] backdrop-blur-sm",
        "shadow-[0_10px_26px_rgba(20,10,0,0.08)] dark:shadow-[0_14px_44px_rgba(0,0,0,0.30)]",
        "p-3 transition-all duration-200 transform-gpu",
        "hover:-translate-y-[1px] hover:shadow-[0_14px_34px_rgba(20,10,0,0.10)] dark:hover:shadow-[0_18px_54px_rgba(0,0,0,0.40)] hover:ring-4",
        ring,
      ].join(" ")}
    >
      <div className="flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${dot}`} />
        <div className="text-[color:var(--report-muted)] font-extrabold text-[12px]">
          {label}
        </div>
      </div>
      <div className="mt-1 text-[color:var(--report-text)] font-extrabold text-[26px] leading-none">
        {value}
      </div>
    </div>
  );
}

/* =========================
   Page
========================= */
export default function DocumentsReportPage() {
  const [showChart, setShowChart] = useState(false);
  const [period, setPeriod] = useState<Period>("month");

  const [startDate, setStartDate] = useState(""); // yyyy-mm-dd
  const [endDate, setEndDate] = useState(""); // yyyy-mm-dd

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "All" | Exclude<DocStatus, "Draft">
  >("All");
  const [extFilter, setExtFilter] = useState<string>("All");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const [me, setMe] = useState<Me | null>(null);
  const [rawRows, setRawRows] = useState<DocRow[]>([]);
  const [loading, setLoading] = useState(false);

  const warnedNoDocsRef = useRef(false);
  const warnedManagerNoDeptRef = useRef(false);
  const warnedUserNoOwnerRef = useRef(false);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    window.scrollTo(0, 0);
  }, []);

  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  // ✅ sync ช่วงวันที่กับ period (และตัด week ออก)
  useEffect(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    if (period === "all") {
      setStartDate("");
      setEndDate("");
      return;
    }

    if (period === "today") {
      const ymd = toYmd(now);
      setStartDate(ymd);
      setEndDate(ymd);
      return;
    }

    if (period === "month") {
      setStartDate(toYmd(startOfMonth(now)));
      setEndDate(toYmd(endOfMonth(now)));
      return;
    }

    if (period === "year") {
      setStartDate(toYmd(startOfYear(now)));
      setEndDate(toYmd(endOfYear(now)));
      return;
    }
  }, [period]);

  /* =========================
     Load: me + documents
  ========================= */
  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);

        // ME
        let meMapped: Me | null = null;
        try {
          const meRes = await authFetch(`${API_CONFIG.BASE_URL}Users/me`);
          if (meRes.ok) {
            const meJson: ApiUser = await meRes
              .json()
              .catch(() => ({} as any));
            meMapped = {
              userId: pickNumber(meJson.userId ?? meJson.UserId ?? meJson.id),
              username: pickString(meJson.username ?? meJson.Username),
              roleName: pickString(
                meJson.roleName ?? meJson.RoleName ?? meJson.role,
              ),
              primaryDepartmentId: pickNumber(
                meJson.primaryDepartmentId ?? meJson.PrimaryDepartmentId,
                0,
              ),
              departmentName:
                pickString(meJson.departmentName ?? meJson.DepartmentName) ||
                null,
            };
            setMe(meMapped);
          }
        } catch {
          // ignore
        }

        if (!meMapped?.userId) {
          await alertError("โหลดผู้ใช้จาก /Users/me ไม่ได้ (ตรวจ token / API)");
          setRawRows([]);
          return;
        }

        // Documents
        const docUrls = [
          `${API_CONFIG.BASE_URL}Documents`,
          `${API_CONFIG.BASE_URL}Document`,
          (API_CONFIG as any).Document_API_URL
            ? String((API_CONFIG as any).Document_API_URL)
            : "",
          (API_CONFIG as any).Document_API_URL?.toString?.() ?? "",
          (API_CONFIG as any).Document_API_URL
            ? String((API_CONFIG as any).Document_API_URL).replace(/\/$/, "")
            : "",
        ].filter(Boolean);

        const docsJson = await fetchFirstOkJson(docUrls);
        const docsList: ApiDocument[] = arrayFromPossible(docsJson);

        if (!docsList.length && !warnedNoDocsRef.current) {
          warnedNoDocsRef.current = true;
          await alertInfo(
            "ไม่พบเอกสารจาก API (เช็ค endpoint /Documents หรือ /Document)",
          );
        }

        const mapped: DocRow[] = docsList.map((d) => {
          const id = pickNumber(d.documentId ?? d.DocumentId ?? d.id);
          const title = pickString(d.title ?? d.Title ?? d.name, `Doc#${id}`);

          const rawStatusValue =
            d.status ?? d.Status ?? d.documentStatus ?? d.DocumentStatus;
          const rawStatus = String(rawStatusValue ?? "").trim();

          const rawLower = rawStatus.toLowerCase();
          const isNullStatus =
            !rawStatus || rawLower === "null" || rawLower === "undefined";
          const status = isNullStatus ? "Draft" : normalizeStatus(rawStatus);

          const departmentId = pickNumber(d.departmentId ?? d.DepartmentId, 0);
          const departmentName = pickString(
            d.departmentName ?? d.DepartmentName,
            departmentId ? `Dept#${departmentId}` : "-",
          );

          const ownerId = pickNumber(
            d.uploadedBy ??
              d.UploadedBy ??
              d.ownerId ??
              d.OwnerId ??
              d.createdBy ??
              d.CreatedBy,
            0,
          );

          const createdAtIso = pickString(d.createdAt ?? d.CreatedAt);
          const approvedAtIso = pickString(d.approvedAt ?? d.ApprovedAt);

          const createdAt = safeDate(createdAtIso);
          const approvedAt = safeDate(approvedAtIso);

          const filePath = pickString(d.filePath ?? d.FilePath);
          const fileName = fileNameFromPath(filePath) || title;

          const ext = fileExt(fileName);
          const fileType = pickString(
            d.fileType ?? d.FileType,
            ext === "none" ? "" : ext,
          );

          return {
            id,
            title,
            status,
            rawStatus,
            isNullStatus,
            departmentId,
            departmentName,
            ownerId,
            createdAtIso,
            createdAt,
            approvedAtIso,
            approvedAt,
            filePath,
            fileName,
            ext,
            fileType,
          };
        });

        mapped.sort((a, b) => {
          const ta = (a.approvedAt ?? a.createdAt ?? new Date(0)).getTime();
          const tb = (b.approvedAt ?? b.createdAt ?? new Date(0)).getTime();
          return tb - ta;
        });

        setRawRows(mapped);
      } catch (e) {
        console.error(e);
        await alertError("โหลดข้อมูลเอกสารไม่สำเร็จ");
        setRawRows([]);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const getDocDateForFilter = (r: DocRow) => r.approvedAt ?? r.createdAt;

  const scopedRows = useMemo(() => {
    if (!me) return [];
    const { isAdmin, isManager } = getRoleFlags(me.roleName);

    const myUserId = me.userId;
    const myDeptId = pickNumber(me.primaryDepartmentId, 0);

    if (isAdmin) return rawRows;

    if (isManager) {
      if (!myDeptId) return [];
      return rawRows.filter((r) => r.departmentId === myDeptId);
    }

    const ownerFieldExists = rawRows.some((r) => r.ownerId !== 0);
    if (!ownerFieldExists) return [];

    return rawRows.filter((r) => r.ownerId === myUserId);
  }, [rawRows, me]);

  useEffect(() => {
    if (!me) return;
    const { isManager, isUser } = getRoleFlags(me.roleName);
    const myDeptId = pickNumber(me.primaryDepartmentId, 0);

    if (isManager && !myDeptId && !warnedManagerNoDeptRef.current) {
      warnedManagerNoDeptRef.current = true;
      alertInfo(
        "Role=Manager แต่ /Users/me ยังไม่มี primaryDepartmentId — จึงไม่สามารถจำกัดตามแผนกได้",
      );
    }

    if (isUser) {
      const hasDocs = rawRows.length > 0;
      const ownerFieldExists = rawRows.some((r) => r.ownerId !== 0);

      if (hasDocs && !ownerFieldExists && !warnedUserNoOwnerRef.current) {
        warnedUserNoOwnerRef.current = true;
        alertInfo(
          "API เอกสารยังไม่ส่ง uploadedBy/ownerId มา — จึงไม่สามารถแยกไฟล์ของ User ได้ (ระบบจะไม่แสดงเอกสารเพื่อความปลอดภัย)",
        );
      }
    }
  }, [me, rawRows]);

  const scopeLabel = useMemo(() => {
    if (!me) return "-";
    const { isAdmin, isManager, isUser } = getRoleFlags(me.roleName);
    if (isAdmin) return "ทุกแผนก";
    if (isManager) return me.departmentName || `Dept#${me.primaryDepartmentId || "-"}`;
    if (isUser) return me.departmentName || `Dept#${me.primaryDepartmentId || "-"}`;
    return me.departmentName || "-";
  }, [me]);

  const extOptions = useMemo(() => {
    const set = new Set<string>();
    scopedRows
      .filter((r) => !r.isNullStatus)
      .filter((r) => r.status !== "Draft") // ✅ เพิ่ม
      .forEach((r) => set.add(r.ext || "none"));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [scopedRows]);

  const { periodStart, periodEnd, periodTitle } = useMemo(() => {
    const now = new Date();

    if (period === "all")
      return { periodStart: startOfAll(), periodEnd: endOfAll(now), periodTitle: "ทั้งหมด" };
    if (period === "today")
      return { periodStart: startOfDay(now), periodEnd: endOfDay(now), periodTitle: "วันนี้" };
    if (period === "month")
      return { periodStart: startOfMonth(now), periodEnd: endOfMonth(now), periodTitle: "เดือนนี้" };
    if (period === "year")
      return { periodStart: startOfYear(now), periodEnd: endOfYear(now), periodTitle: "ปีนี้" };

    return { periodStart: startOfMonth(now), periodEnd: endOfMonth(now), periodTitle: "เดือนนี้" };
  }, [period]);

  const startDateObj = useMemo(() => parseInputStart(startDate), [startDate]);
  const endDateObj = useMemo(() => parseInputEnd(endDate), [endDate]);

  const searchLower = search.toLowerCase();

  const baseFiltered = useMemo(() => {
    return scopedRows
      .filter((r) => !r.isNullStatus)
      .filter((r) => r.status !== "Draft") // ✅ เพิ่มบรรทัดนี้ (ไม่ให้ Draft แสดง)
      .filter((r) => (extFilter === "All" ? true : r.ext === extFilter))
      .filter((r) => {
        if (!searchLower) return true;
        return (
          r.title.toLowerCase().includes(searchLower) ||
          r.fileName.toLowerCase().includes(searchLower) ||
          r.rawStatus.toLowerCase().includes(searchLower) ||
          r.departmentName.toLowerCase().includes(searchLower)
        );
      })
      .filter((r) => {
        const dt = getDocDateForFilter(r);
        if (!dt) return false;

        if (!isBetween(dt, periodStart, periodEnd)) return false;

        if (startDateObj && dt < startDateObj) return false;
        if (endDateObj && dt > endDateObj) return false;

        return true;
      });
  }, [scopedRows, extFilter, searchLower, periodStart, periodEnd, startDateObj, endDateObj]);

  const chartRows = useMemo(() => {
    return baseFiltered.filter((r) =>
      statusFilter === "All" ? true : r.status === statusFilter,
    );
  }, [baseFiltered, statusFilter]);

  const tableRows = chartRows;

  useEffect(() => {
    setPage(1);
  }, [period, startDate, endDate, search, statusFilter, extFilter, pageSize]);

  const total = tableRows.length;
  const totalPages = Math.max(1, Math.ceil((total || 1) / pageSize));
  const safePage = Math.min(page, totalPages);

  const startIndex = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = total === 0 ? 0 : Math.min(total, safePage * pageSize);

  const visibleRows = useMemo(() => {
    return tableRows.slice((safePage - 1) * pageSize, safePage * pageSize);
  }, [tableRows, safePage, pageSize]);

  const summary = useMemo(() => {
    let approved = 0;
    let rejected = 0;
    let pending = 0;

    for (const r of chartRows) {
      if (r.status === "Approved") approved++;
      else if (r.status === "Rejected") rejected++;
      else if (r.status === "Pending") pending++;
    }
    const total = approved + rejected + pending;
    return { approved, rejected, pending, total };
  }, [chartRows]);

  const donutData = useMemo(() => {
    const c = { Approved: 0, Rejected: 0, Pending: 0 };
    chartRows.forEach((r) => {
      if (r.status === "Approved") c.Approved += 1;
      else if (r.status === "Rejected") c.Rejected += 1;
      else if (r.status === "Pending") c.Pending += 1;
    });

    return [
      { name: "Approved", value: c.Approved },
      { name: "Rejected", value: c.Rejected },
      { name: "Pending", value: c.Pending },
    ].filter((x) => x.value > 0);
  }, [chartRows]);

  const DONUT_COLORS: Record<string, string> = {
    Approved: "var(--report-status-approved)",
    Rejected: "var(--report-status-rejected)",
    Pending: "var(--report-status-pending)",
  };

  const exportTableCsv = () => {
    const csvRows = tableRows.map((r) => {
      const dt = getDocDateForFilter(r);
      return {
        DocumentId: r.id,
        Title: r.title,
        Status: r.status,
        Department: r.departmentName,
        OwnerId: r.ownerId,
        Date: dt ? dt.toISOString() : "",
        ApprovedAt: r.approvedAtIso || "",
        CreatedAt: r.createdAtIso || "",
        FileName: r.fileName,
        Extension: r.ext,
        FileType: r.fileType,
        FilePath: r.filePath,
      };
    });
    downloadTextFile(`documents-report-${period}.csv`, toCsvBOM(csvRows), "text/csv");
  };

  const pill = (active: boolean) =>
    [
      "px-4 py-2 rounded-full border text-[18px] font-extrabold",
      "transition-all duration-200 transform-gpu",
      "hover:-translate-y-[1px] hover:shadow-md",
      "focus:outline-none focus:ring-4 focus:ring-[color:var(--report-focus-ring)]",
      active
        ? "bg-[color:var(--report-pill-active-bg)] text-[color:var(--report-pill-active-text)] border-[color:var(--report-pill-active-border)] shadow-[0_12px_26px_rgba(20,10,0,0.18)]"
        : "bg-[color:var(--report-pill-inactive-bg)] border-[color:var(--report-pill-inactive-border)] hover:bg-[color:var(--report-pill-inactive-hover-bg)]",
    ].join(" ");

  const emptyForUserNoOwner =
    !!me &&
    getRoleFlags(me.roleName).isUser &&
    rawRows.length > 0 &&
    rawRows.every((r) => r.ownerId === 0);

  // Recharts tooltip theme (CSS vars)
  const tooltipContentStyle = useMemo(() => {
    return {
      background: "var(--report-tooltip-bg)",
      border: "1px solid var(--report-tooltip-border)",
      borderRadius: 14,
      boxShadow: "var(--report-shadow-tooltip)",
    } as any;
  }, []);

  const tooltipItemStyle = useMemo(() => {
    return {
      color: "var(--report-text)",
      fontWeight: 800,
    } as any;
  }, []);

  const tooltipLabelStyle = useMemo(() => {
    return {
      color: "var(--report-muted)",
      fontWeight: 900,
    } as any;
  }, []);

  return (
    <div className="idoc-report relative min-h-screen w-full px-4 sm:px-8 py-6 sm:py-10 outline-none overflow-hidden">
      {/* ✅ Full Background (no hardcoded colors in JSX) */}
      <div className="fixed inset-0 -z-10 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--report-bg-from)] via-[var(--report-bg-via)] to-[var(--report-bg-to)]" />
        <div className="absolute inset-0 opacity-[0.20] bg-[image:var(--report-dot-grid)] bg-[size:18px_18px] dark:opacity-[0.14]" />
        <div className="absolute -top-24 -right-24 h-[520px] w-[520px] rounded-full bg-[color:var(--report-blob-1)] blur-[120px]" />
        <div className="absolute -bottom-28 -left-28 h-[520px] w-[520px] rounded-full bg-[color:var(--report-blob-2)] blur-[130px]" />
        <div className="absolute top-[30%] left-[55%] h-[420px] w-[420px] rounded-full bg-[color:var(--report-blob-3)] blur-[140px]" />
        <div className="absolute inset-0 bg-[image:var(--report-vignette)] opacity-60 dark:opacity-70" />
      </div>

      {/* ============================================================
          ✅ MOBILE ONLY
      ============================================================ */}
      <main className="relative z-10 mx-auto flex w-full max-w-[720px] flex-col gap-5 sm:hidden">
        <div
          className={[
            "w-full overflow-hidden rounded-[2rem] border border-[color:var(--report-border)]",
            "bg-[color:var(--report-surface)] backdrop-blur-md",
            "shadow-[0_14px_44px_rgba(25,15,5,0.10)] dark:shadow-[0_20px_70px_rgba(0,0,0,0.45)]",
            "warp-in",
          ].join(" ")}
          style={delay(0) as any}
        >
          {/* MOBILE HEADER */}
          <header
            className={[
              "bg-gradient-to-r from-[var(--report-accent-soft-1)] via-[var(--report-accent-soft-2)] to-[var(--report-accent-soft-3)]",
              "text-[color:var(--report-title)] px-4 py-4 border-b border-[color:var(--report-border)]",
              "warp-in",
            ].join(" ")}
            style={delay(80) as any}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-[18px] font-extrabold m-0 tracking-tight">
                  รายงานเอกสาร : {periodTitle}
                </h1>
                {me && (
                  <div className="text-[12px] opacity-80 mt-1 font-semibold truncate">
                    <b>{me.username}</b> • <b>{me.roleName}</b> •{" "}
                    <b>{scopeLabel}</b>
                  </div>
                )}
              </div>
              <div className="shrink-0 text-[12px] font-extrabold text-[color:var(--report-muted)] opacity-85">
                {periodStart.toLocaleDateString()}
              </div>
            </div>
          </header>

          <div className="p-3 space-y-4">
            {/* PERIOD */}
            <section
              className={[
                "rounded-[1.6rem] border border-[color:var(--report-border)] bg-[color:var(--report-surface)] backdrop-blur-sm",
                "shadow-[0_10px_26px_rgba(20,10,0,0.08)] dark:shadow-[0_16px_56px_rgba(0,0,0,0.35)] p-3",
                "warp-in",
              ].join(" ")}
              style={delay(140) as any}
            >
              <details className="group">
                <summary className="cursor-pointer select-none flex items-center justify-between">
                  <div className="text-[16px] font-extrabold text-[color:var(--report-muted)] flex items-center gap-2">
                    <span>
                      เลือกช่วงเวลา:{" "}
                      <span className="text-[color:var(--report-accent)]">
                        {period.toUpperCase()}
                      </span>
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[color:var(--report-muted)] opacity-50 group-open:rotate-180 transition-transform">
                    ▼
                  </span>
                </summary>

                <div className="mt-3 space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    {["all", "today", "month", "year"].map((p) => (
                      <button
                        key={p}
                        className={mobilePeriodPill(period === p)}
                        onClick={() => setPeriod(p as any)}
                      >
                        {p === "all"
                          ? "ทั้งหมด"
                          : p === "today"
                          ? "วันนี้"
                          : p === "month"
                          ? "เดือนนี้"
                          : "ปีนี้"}
                      </button>
                    ))}
                  </div>

                  <hr className="border-[color:var(--report-border)]/50" />

                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-[color:var(--report-muted)] opacity-70">
                      ระบุวันที่เอง:
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[color:var(--report-surface-softer)] border border-[color:var(--report-border-2)]">
                        <input
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="w-full bg-transparent outline-none text-[12px] font-semibold text-[color:var(--report-text)]"
                        />
                      </div>
                      <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[color:var(--report-surface-softer)] border border-[color:var(--report-border-2)]">
                        <input
                          type="date"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          className="w-full bg-transparent outline-none text-[12px] font-semibold text-[color:var(--report-text)]"
                        />
                      </div>
                    </div>

                    {(startDate || endDate) && (
                      <button
                        onClick={() => {
                          setStartDate("");
                          setEndDate("");
                        }}
                        className="w-full px-4 py-2 rounded-full border border-[color:var(--report-border)] bg-[color:var(--report-surface-2)] text-[12px] font-extrabold text-[color:var(--report-muted)]"
                      >
                        ล้างช่วงวันที่
                      </button>
                    )}
                  </div>
                </div>
              </details>
            </section>

            {/* FILTERS */}
            <section
              className={[
                "rounded-[1.6rem] border border-[color:var(--report-border)] bg-[color:var(--report-surface)] backdrop-blur-sm",
                "shadow-[0_10px_26px_rgba(20,10,0,0.08)] dark:shadow-[0_16px_56px_rgba(0,0,0,0.35)] p-3 space-y-2",
                "warp-in",
              ].join(" ")}
              style={delay(200) as any}
            >
              <input
                type="text"
                placeholder="ค้นหาเอกสาร / ไฟล์ / สถานะ..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={[
                  "w-full px-4 py-2.5 rounded-xl text-[14px] font-semibold",
                  "border border-[color:var(--report-border-2)] bg-[color:var(--report-surface-2)]",
                  "text-[color:var(--report-text)] placeholder:text-slate-400",
                  "transition-all duration-200 transform-gpu",
                  "active:scale-[0.995]",
                  "focus:outline-none focus:ring-4 focus:ring-[color:var(--report-focus-ring-2)] focus:border-[color:var(--report-accent)]",
                ].join(" ")}
              />

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className={[
                    "min-w-0 px-3 py-2.5 rounded-xl text-[13px] font-extrabold",
                    "border border-[color:var(--report-border-2)] bg-[color:var(--report-surface-2)]",
                    "text-[color:var(--report-text)]",
                    "transition-all duration-200 transform-gpu active:scale-[0.995]",
                    "focus:outline-none focus:ring-4 focus:ring-[color:var(--report-focus-ring-2)] focus:border-[color:var(--report-accent)]",
                  ].join(" ")}
                >
                  <option value="All">สถานะ: ทั้งหมด</option>
                  <option value="Pending">Pending</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                </select>

                <select
                  value={extFilter}
                  onChange={(e) => setExtFilter(e.target.value)}
                  className={[
                    "min-w-0 px-3 py-2.5 rounded-xl text-[13px] font-extrabold",
                    "border border-[color:var(--report-border-2)] bg-[color:var(--report-surface-2)]",
                    "text-[color:var(--report-text)]",
                    "transition-all duration-200 transform-gpu active:scale-[0.995]",
                    "focus:outline-none focus:ring-4 focus:ring-[color:var(--report-focus-ring-2)] focus:border-[color:var(--report-accent)]",
                  ].join(" ")}
                >
                  <option value="All">ไฟล์: ทั้งหมด</option>
                  {extOptions.map((x) => (
                    <option key={x} value={x}>
                      {x === "none" ? "(ไม่มีนามสกุล)" : x}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={exportTableCsv}
                className={[
                  "w-full px-4 py-2.5 rounded-full text-[14px] font-extrabold",
                  "bg-[color:var(--report-accent)] hover:bg-[color:var(--report-accent-hover)] text-white",
                  "dark:text-[color:var(--report-pill-active-text)]",
                  "shadow-[0_12px_26px_rgba(20,10,0,0.16)] dark:shadow-[0_16px_56px_rgba(0,0,0,0.35)]",
                  "transition-all duration-200 transform-gpu",
                  "active:scale-[0.98]",
                  "disabled:opacity-50 disabled:hover:shadow-none",
                  "focus:outline-none focus:ring-4 focus:ring-[color:var(--report-focus-ring)]",
                ].join(" ")}
                disabled={loading || tableRows.length === 0}
                title={tableRows.length === 0 ? "ไม่มีข้อมูลให้ export" : "Export CSV"}
              >
                Export ตาราง (CSV)
              </button>
            </section>

            {emptyForUserNoOwner && (
              <div
                className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/50 text-red-700 dark:text-red-200 rounded-[1.6rem] p-3 warp-in"
                style={delay(250) as any}
              >
                <div className="font-extrabold text-[14px]">
                  ไม่สามารถแสดงเอกสารของ User ได้
                </div>
                <div className="text-[12px] mt-1 font-semibold">
                  ตอนนี้ API ยังไม่ส่ง <b>uploadedBy/ownerId</b> มา
                  จึงไม่สามารถแยกว่าไฟล์ไหนเป็นของคุณ
                  ระบบจึงไม่แสดงรายการเพื่อความปลอดภัย
                </div>
              </div>
            )}

            {/* SUMMARY + COLLAPSIBLE CHART */}
            <section className="warp-in space-y-2" style={delay(280) as any}>
              <div className="grid grid-cols-4 gap-1.5">
                <MobileMiniStat label="Wait" value={summary.pending} tone="pending" />
                <MobileMiniStat label="Pass" value={summary.approved} tone="approved" />
                <MobileMiniStat label="Fail" value={summary.rejected} tone="rejected" />
                <MobileMiniStat label="Total" value={summary.total} tone="total" />
              </div>

              <div className="rounded-[1.6rem] border border-[color:var(--report-border)] bg-[color:var(--report-surface)] overflow-hidden shadow-sm dark:shadow-[0_16px_56px_rgba(0,0,0,0.35)]">
                <button
                  onClick={() => setShowChart(!showChart)}
                  className="w-full px-4 py-2 flex items-center justify-between text-[color:var(--report-muted)] hover:bg-[color:var(--report-surface-soft)] transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-extrabold">📊 ดูสัดส่วนกราฟ</span>
                    <span className="text-[10px] bg-[color:var(--report-focus-ring-2)] px-2 py-0.5 rounded-full opacity-70">
                      {chartRows.length} รายการ
                    </span>
                  </div>
                  <span className="text-[12px] font-bold">{showChart ? "▲ ปิด" : "▼ ดู"}</span>
                </button>

                {showChart && (
                  <div className="p-4 pt-0 flex flex-col items-center animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="h-[160px] w-full max-w-[200px]">
                      {isMounted && (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={donutData}
                              dataKey="value"
                              nameKey="name"
                              innerRadius={40}
                              outerRadius={65}
                              paddingAngle={3}
                            >
                              {donutData.map((x, idx) => (
                                <Cell key={idx} fill={DONUT_COLORS[x.name] ?? "#6b7280"} />
                              ))}
                            </Pie>

                            <Tooltip
                              contentStyle={tooltipContentStyle}
                              labelStyle={tooltipLabelStyle}
                              itemStyle={tooltipItemStyle}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      )}
                    </div>

                    <div className="flex justify-center gap-4 text-[10px] font-bold text-[color:var(--report-muted)] opacity-80 mt-2">
                      {[
                        { k: "Approved", c: DONUT_COLORS.Approved },
                        { k: "Pending", c: DONUT_COLORS.Pending },
                        { k: "Rejected", c: DONUT_COLORS.Rejected },
                      ].map((x) => (
                        <div key={x.k} className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full" style={{ background: x.c }} />
                          {x.k}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* MOBILE LIST */}
            <section className="warp-in" style={delay(340) as any}>
              <div className="bg-[color:var(--report-surface-header)] border border-[color:var(--report-border)] rounded-[1.6rem] rounded-b-none px-4 py-3 shadow-sm">
                <h2 className="text-[14px] font-extrabold text-[color:var(--report-muted)]">
                  รายการไฟล์ : {periodTitle}
                </h2>
              </div>

              <div className="bg-[color:var(--report-surface)] border border-[color:var(--report-border)] border-t-0 rounded-b-[1.6rem] shadow-md dark:shadow-[0_16px_56px_rgba(0,0,0,0.35)] overflow-hidden">
                <div className="p-2 space-y-2">
                  {!loading &&
                    visibleRows.map((r) => {
                      const dt = getDocDateForFilter(r);
                      const dateLabel = dt ? dt.toLocaleDateString() : "-";
                      const extLabel = r.ext === "none" ? "-" : r.ext;

                      return (
                        <div
                          key={r.id}
                          className={[
                            "rounded-[1.2rem] border border-[color:var(--report-border)] bg-[color:var(--report-surface-2)]",
                            "p-3 shadow-[0_8px_18px_rgba(20,10,0,0.06)] dark:shadow-[0_14px_44px_rgba(0,0,0,0.35)]",
                            "transition-all duration-200 transform-gpu",
                            "hover:-translate-y-[1px] hover:shadow-[0_12px_26px_rgba(20,10,0,0.08)] dark:hover:shadow-[0_18px_56px_rgba(0,0,0,0.45)]",
                          ].join(" ")}
                        >
                          <div className="flex items-start gap-2 min-w-0">
                            <div className="min-w-0 flex-1">
                              <div className="font-extrabold text-[color:var(--report-text)] text-[14px] truncate">
                                {r.title}.{extLabel}
                              </div>
                            </div>
                            <div className="shrink-0 text-[11px] font-extrabold text-[color:var(--report-muted)] opacity-80">
                              #{r.id}
                            </div>
                          </div>

                          <div className="mt-2 flex items-center gap-2 text-[11px] text-[color:var(--report-muted)] min-w-0">
                            <span
                              className={[
                                "px-2 py-[3px] rounded-full border font-extrabold",
                                mobileStatusChipClass(r.status),
                              ].join(" ")}
                            >
                              {r.status}
                            </span>

                            <div className="min-w-0 flex-1">
                              <div className="truncate">
                                <span className="text-[10px] font-bold text-[color:var(--report-muted)] opacity-70 bg-[color:var(--report-surface-soft)] px-2 py-[2px] rounded-md border border-[color:var(--report-border)]">
                                  {r.departmentName || "-"}
                                </span>
                              </div>
                            </div>
                            <span className="shrink-0 opacity-80 font-semibold">
                              {dateLabel}
                            </span>
                          </div>
                        </div>
                      );
                    })}

                  {!loading && visibleRows.length === 0 && (
                    <div className="p-4 text-center text-gray-500 dark:text-slate-300 font-semibold text-[13px]">
                      ไม่พบข้อมูลตามตัวกรอง (หรือถูกตัดเพราะสถานะเป็น null/ว่าง)
                    </div>
                  )}

                  {loading && (
                    <div className="p-4 text-center text-gray-500 dark:text-slate-300 font-semibold text-[13px]">
                      กำลังโหลดข้อมูล...
                    </div>
                  )}
                </div>

                {/* MOBILE PAGINATION */}
                <div className="flex items-center justify-between gap-2 px-3 py-2 text-[11px] text-[color:var(--report-muted)] bg-[color:var(--report-surface-soft)] border-t border-[color:var(--report-border)]">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">Rows:</span>
                    <select
                      className="border border-[color:var(--report-border-2)] rounded-lg px-2 py-1 bg-[color:var(--report-surface-2)] font-extrabold text-[color:var(--report-text)]"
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

                  <div className="font-semibold">
                    {total === 0 ? "0–0 of 0" : `${startIndex}–${endIndex} of ${total}`}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      className="w-8 h-8 border border-[color:var(--report-border-2)] rounded-xl bg-[color:var(--report-surface-2)] hover:bg-[color:var(--report-surface)] disabled:opacity-40 transition font-extrabold text-[color:var(--report-text)]"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={safePage <= 1}
                    >
                      {"<"}
                    </button>
                    <button
                      className="w-8 h-8 border border-[color:var(--report-border-2)] rounded-xl bg-[color:var(--report-surface-2)] hover:bg-[color:var(--report-surface)] disabled:opacity-40 transition font-extrabold text-[color:var(--report-text)]"
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={safePage >= totalPages}
                    >
                      {">"}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>

      {/* ============================================================
          ✅ DESKTOP
      ============================================================ */}
      <main className="relative z-10 mx-auto hidden w-full max-w-[1700px] sm:flex flex-col gap-8">
        <div
          className={[
            "w-full overflow-hidden rounded-[2.5rem] border border-[color:var(--report-border)]",
            "bg-[color:var(--report-surface)] backdrop-blur-md",
            "shadow-[0_18px_55px_rgba(25,15,5,0.12)] dark:shadow-[0_24px_80px_rgba(0,0,0,0.48)]",
            "transition-all duration-300 transform-gpu",
            "hover:shadow-[0_26px_80px_rgba(25,15,5,0.18)] dark:hover:shadow-[0_30px_96px_rgba(0,0,0,0.58)] hover:-translate-y-[2px]",
            "warp-in",
          ].join(" ")}
          style={delay(0) as any}
        >
          <header
            className={[
              "bg-gradient-to-r from-[var(--report-accent-soft-1)] via-[var(--report-accent-soft-2)] to-[var(--report-accent-soft-3)]",
              "text-[color:var(--report-title)] px-6 py-5 sm:py-6 border-b border-[color:var(--report-border)]",
              "warp-in",
            ].join(" ")}
            style={delay(80) as any}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold m-0 tracking-tight">
                  รายงานเอกสาร : {periodTitle}
                </h1>
                {me && (
                  <div className="text-sm opacity-80 mt-1 font-semibold">
                    Me: <b>{me.username}</b> | Role: <b>{me.roleName}</b> | แผนก:{" "}
                    <b>{scopeLabel}</b>
                  </div>
                )}
              </div>
            </div>
          </header>

          <div className="p-4 sm:p-8 space-y-8">
            {/* PERIOD BUTTONS + CALENDAR */}
            <section
              className={[
                "bg-[color:var(--report-surface)] backdrop-blur-sm",
                "shadow-[0_12px_34px_rgba(20,10,0,0.10)] dark:shadow-[0_18px_70px_rgba(0,0,0,0.45)]",
                "rounded-[2rem] border border-[color:var(--report-border)] p-4",
                "transition-all duration-200 transform-gpu",
                "hover:-translate-y-[2px] hover:shadow-[0_18px_52px_rgba(20,10,0,0.14)] dark:hover:shadow-[0_24px_86px_rgba(0,0,0,0.55)]",
                "hover:ring-4 hover:ring-[color:var(--report-focus-ring)]",
                "warp-in",
              ].join(" ")}
              style={delay(140) as any}
            >
              <div className="flex flex-wrap gap-3 items-center">
                <button className={pill(period === "all")} onClick={() => setPeriod("all")}>
                  ทั้งหมด
                </button>
                <button className={pill(period === "today")} onClick={() => setPeriod("today")}>
                  วันนี้
                </button>
                <button className={pill(period === "month")} onClick={() => setPeriod("month")}>
                  เดือนนี้
                </button>
                <button className={pill(period === "year")} onClick={() => setPeriod("year")}>
                  ปีนี้
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-[color:var(--report-muted)]">
                <span className="opacity-80 font-semibold">ช่วงวันที่ (กรองเพิ่ม):</span>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-2 px-3 py-2 rounded-full bg-[color:var(--report-surface-softer)] border border-[color:var(--report-border-2)] transition hover:shadow-sm">
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="bg-transparent outline-none text-sm font-semibold text-[color:var(--report-text)]"
                    />
                  </div>

                  <span className="font-semibold opacity-80">ถึง</span>

                  <div className="flex items-center gap-2 px-3 py-2 rounded-full bg-[color:var(--report-surface-softer)] border border-[color:var(--report-border-2)] transition hover:shadow-sm">
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="bg-transparent outline-none text-sm font-semibold text-[color:var(--report-text)]"
                    />
                  </div>
                </div>

                {(startDate || endDate) && (
                  <button
                    onClick={() => {
                      setStartDate("");
                      setEndDate("");
                    }}
                    className={[
                      "ml-auto px-4 py-2 rounded-full border border-[color:var(--report-border)]",
                      "bg-[color:var(--report-surface-2)] hover:bg-[color:var(--report-surface-soft)]",
                      "text-[16px] font-extrabold text-[color:var(--report-muted)]",
                      "transition-all duration-200 transform-gpu",
                      "hover:-translate-y-[1px] hover:shadow-md",
                      "focus:outline-none focus:ring-4 focus:ring-[color:var(--report-focus-ring)]",
                    ].join(" ")}
                  >
                    ล้างช่วงวันที่
                  </button>
                )}
              </div>
            </section>

            {/* FILTERS */}
            <section
              className={[
                "bg-[color:var(--report-surface)] backdrop-blur-sm",
                "shadow-[0_12px_34px_rgba(20,10,0,0.10)] dark:shadow-[0_18px_70px_rgba(0,0,0,0.45)]",
                "rounded-[2rem] border border-[color:var(--report-border)] p-4 space-y-3",
                "transition-all duration-200 transform-gpu",
                "hover:-translate-y-[2px] hover:shadow-[0_18px_52px_rgba(20,10,0,0.14)] dark:hover:shadow-[0_24px_86px_rgba(0,0,0,0.55)]",
                "hover:ring-4 hover:ring-[color:var(--report-focus-ring)]",
                "warp-in",
              ].join(" ")}
              style={delay(200) as any}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                <div className="lg:col-span-6">
                  <input
                    type="text"
                    placeholder="ค้นหาเอกสาร / ไฟล์ / สถานะ..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className={[
                      "w-full px-4 py-2 rounded-xl text-[18px] font-semibold",
                      "border border-[color:var(--report-border-2)] bg-[color:var(--report-surface-2)]",
                      "text-[color:var(--report-text)] placeholder:text-slate-400",
                      "transition-all duration-200 transform-gpu",
                      "hover:-translate-y-[1px] hover:shadow-sm",
                      "focus:outline-none focus:ring-4 focus:ring-[color:var(--report-focus-ring-2)] focus:border-[color:var(--report-accent)]",
                    ].join(" ")}
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className={[
                    "lg:col-span-3 px-3 py-2 rounded-xl text-[18px] font-semibold",
                    "border border-[color:var(--report-border-2)] bg-[color:var(--report-surface-2)]",
                    "text-[color:var(--report-text)]",
                    "transition-all duration-200 transform-gpu",
                    "hover:-translate-y-[1px] hover:shadow-sm",
                    "focus:outline-none focus:ring-4 focus:ring-[color:var(--report-focus-ring-2)] focus:border-[color:var(--report-accent)]",
                  ].join(" ")}
                >
                  <option value="All">สถานะ: ทั้งหมด</option>
                  <option value="Pending">สถานะ: Pending</option>
                  <option value="Approved">สถานะ: Approved</option>
                  <option value="Rejected">สถานะ: Rejected</option>
                </select>

                <select
                  value={extFilter}
                  onChange={(e) => setExtFilter(e.target.value)}
                  className={[
                    "lg:col-span-3 px-3 py-2 rounded-xl text-[18px] font-semibold",
                    "border border-[color:var(--report-border-2)] bg-[color:var(--report-surface-2)]",
                    "text-[color:var(--report-text)]",
                    "transition-all duration-200 transform-gpu",
                    "hover:-translate-y-[1px] hover:shadow-sm",
                    "focus:outline-none focus:ring-4 focus:ring-[color:var(--report-focus-ring-2)] focus:border-[color:var(--report-accent)]",
                  ].join(" ")}
                >
                  <option value="All">นามสกุลไฟล์: ทั้งหมด</option>
                  {extOptions.map((x) => (
                    <option key={x} value={x}>
                      นามสกุลไฟล์ : {x === "none" ? "(ไม่มีนามสกุล)" : x}
                    </option>
                  ))}
                </select>

                <div className="lg:col-span-12 flex items-center gap-3">
                  <button
                    onClick={exportTableCsv}
                    className={[
                      "ml-auto px-4 py-2 rounded-full text-[18px] font-extrabold",
                      "bg-[color:var(--report-accent)] hover:bg-[color:var(--report-accent-hover)] text-white",
                      "shadow-[0_14px_34px_rgba(20,10,0,0.18)] dark:shadow-[0_18px_70px_rgba(0,0,0,0.45)]",
                      "transition-all duration-200 transform-gpu",
                      "hover:-translate-y-[1px] hover:shadow-[0_18px_44px_rgba(20,10,0,0.22)] dark:hover:shadow-[0_24px_86px_rgba(0,0,0,0.55)]",
                      "active:scale-95",
                      "disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none",
                      "focus:outline-none focus:ring-4 focus:ring-[color:var(--report-focus-ring)]",
                    ].join(" ")}
                    disabled={loading || tableRows.length === 0}
                    title={tableRows.length === 0 ? "ไม่มีข้อมูลให้ export" : "Export CSV"}
                  >
                    Export ตาราง (CSV)
                  </button>
                </div>
              </div>
            </section>

            {emptyForUserNoOwner && (
              <div
                className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/50 text-red-700 dark:text-red-200 rounded-2xl p-4 warp-in"
                style={delay(250) as any}
              >
                <div className="font-extrabold text-[18px]">
                  ไม่สามารถแสดงเอกสารของ User ได้
                </div>
                <div className="text-sm mt-1 font-semibold">
                  ตอนนี้ API ยังไม่ส่ง <b>uploadedBy/ownerId</b> มา
                  จึงไม่สามารถแยกว่าไฟล์ไหนเป็นของคุณ
                  ระบบจึงไม่แสดงรายการเพื่อความปลอดภัย
                </div>
              </div>
            )}

            {/* SUMMARY + DONUT */}
            <section
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 warp-in"
              style={delay(280) as any}
            >
              <div className="lg:col-span-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <StatCard title="Pending" value={summary.pending} subtitle="รออนุมัติ" />
                  <StatCard title="Approved" value={summary.approved} subtitle="อนุมัติแล้ว" />
                  <StatCard title="Rejected" value={summary.rejected} subtitle="ปฏิเสธแล้ว" />
                  <StatCard title="รวมทั้งหมด" value={summary.total} subtitle="รวม 3 สถานะหลัก" />
                </div>
              </div>

              <div className="lg:col-span-4">
                <div
                  className={[
                    "bg-[color:var(--report-surface)] backdrop-blur-sm",
                    "shadow-[0_12px_34px_rgba(20,10,0,0.10)] dark:shadow-[0_18px_70px_rgba(0,0,0,0.45)]",
                    "rounded-[2rem] border border-[color:var(--report-border)] p-5 h-full",
                    "transition-all duration-200 transform-gpu",
                    "hover:-translate-y-[2px] hover:shadow-[0_18px_52px_rgba(20,10,0,0.14)] dark:hover:shadow-[0_24px_86px_rgba(0,0,0,0.55)]",
                    "hover:ring-4 hover:ring-[color:var(--report-focus-ring)]",
                  ].join(" ")}
                >
                  <h2 className="text-[20px] font-extrabold text-[color:var(--report-muted)] mb-1">
                    สัดส่วนสถานะ
                  </h2>

                  <div className="h-[360px] min-h-[360px] w-full">
                    {isMounted && (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={donutData} dataKey="value" nameKey="name" innerRadius={85} outerRadius={125}>
                            {donutData.map((x, idx) => (
                              <Cell key={idx} fill={DONUT_COLORS[x.name] ?? "#6b7280"} />
                            ))}
                          </Pie>

                          <Tooltip contentStyle={tooltipContentStyle} labelStyle={tooltipLabelStyle} itemStyle={tooltipItemStyle} />

                          <Legend
                            formatter={(value: any) => (
                              <span className="font-extrabold text-[color:var(--report-muted)]">
                                {String(value)}
                              </span>
                            )}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                  </div>

                  <div className="text-xs text-[color:var(--report-muted)] opacity-70 font-semibold">
                    จำนวนรายการในกราฟ: <b>{chartRows.length}</b>
                  </div>
                </div>
              </div>
            </section>

            {/* TABLE */}
            <section className="warp-in" style={delay(340) as any}>
              <div className="bg-[color:var(--report-surface-header)] border border-[color:var(--report-border)] rounded-2xl rounded-b-none px-5 py-3 shadow-sm">
                <h2 className="text-[20px] font-extrabold text-[color:var(--report-muted)]">
                  รายการไฟล์ : {periodTitle}
                </h2>
              </div>

              <div className="bg-[color:var(--report-surface)] border border-[color:var(--report-border)] border-t-0 rounded-b-2xl shadow-md dark:shadow-[0_18px_70px_rgba(0,0,0,0.45)] overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-[color:var(--report-surface-soft)] font-extrabold text-[color:var(--report-muted)] text-[18px]">
                    <tr>
                      <th className="p-3 text-left">ชื่อเอกสาร</th>
                      <th className="p-3 text-left">สถานะ</th>
                      <th className="p-3 text-left">นามสกุล</th>
                      <th className="p-3 text-left">แผนก</th>
                      <th className="p-3 text-left">วันที่</th>
                    </tr>
                  </thead>

                  <tbody>
                    {!loading &&
                      visibleRows.map((r) => {
                        const dt = getDocDateForFilter(r);
                        return (
                          <tr
                            key={r.id}
                            className="border-t border-[color:var(--report-border)] even:bg-[color:var(--report-surface-row-even)] hover:bg-[color:var(--report-surface-row-hover)] text-[18px] transition-colors"
                          >
                            <td className="p-3">
                              <div className="font-extrabold text-[color:var(--report-text)]">
                                {r.title}
                              </div>
                              <div className="text-xs opacity-70 font-semibold text-[color:var(--report-muted)]">
                                {r.fileName}
                              </div>
                            </td>
                            <td className="p-3">
                              <span className={`px-3 py-1 rounded-full text-[14px] font-extrabold ${statusBadgeClass(r.status)}`}>
                                {r.status}
                              </span>
                            </td>
                            <td className="p-3 font-semibold text-[color:var(--report-text)]">
                              {r.ext === "none" ? "-" : r.ext}
                            </td>
                            <td className="p-3">
                              <DepartmentBadge deptName={r.departmentName || "-"} />
                            </td>
                            <td className="p-3 font-semibold text-[color:var(--report-text)]">
                              {dt ? dt.toLocaleString() : "-"}
                            </td>
                          </tr>
                        );
                      })}

                    {!loading && visibleRows.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="p-4 text-center text-gray-500 dark:text-slate-300 font-semibold"
                        >
                          ไม่พบข้อมูลตามตัวกรอง (หรือถูกตัดเพราะสถานะเป็น null/ว่าง)
                        </td>
                      </tr>
                    )}

                    {loading && (
                      <tr>
                        <td
                          colSpan={5}
                          className="p-4 text-center text-gray-500 dark:text-slate-300 font-semibold"
                        >
                          กำลังโหลดข้อมูล...
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>

                {/* PAGINATION */}
                <div className="flex items-center justify-end gap-4 px-4 py-2 text-xs text-[color:var(--report-muted)] bg-[color:var(--report-surface-soft)] border-t border-[color:var(--report-border)]">
                  <div className="flex items-center gap-1">
                    <span className="font-semibold">Rows per page:</span>
                    <select
                      className="border border-[color:var(--report-border-2)] rounded px-2 py-1 bg-[color:var(--report-surface-2)] font-semibold text-[color:var(--report-text)]"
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

                  <span className="font-semibold">
                    {total === 0 ? "0–0 of 0" : `${startIndex}–${endIndex} of ${total}`}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      className="w-7 h-7 border border-[color:var(--report-border-2)] rounded bg-[color:var(--report-surface-2)] hover:bg-[color:var(--report-surface)] disabled:opacity-40 transition text-[color:var(--report-text)]"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={safePage <= 1}
                    >
                      {"<"}
                    </button>
                    <button
                      className="w-7 h-7 border border-[color:var(--report-border-2)] rounded bg-[color:var(--report-surface-2)] hover:bg-[color:var(--report-surface)] disabled:opacity-40 transition text-[color:var(--report-text)]"
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={safePage >= totalPages}
                    >
                      {">"}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
