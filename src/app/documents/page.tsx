// src/app/documents/page.tsx
"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { FileIcon, FilterBar, DocumentTable } from "@/app/components/documents";
import { API_CONFIG } from "@/api_config";
import Swal from "sweetalert2";

import { DepartmentBadge } from "../components/department/DepartmentBadge";

// ✅ ใช้ของเดียวกับ MyDocuments
import {
  RowActionsCell,
  type ActionRow,
} from "@/app/components/documents/RowActionsCell";

/* ============================
   Types จาก API ฝั่ง .NET
============================ */
interface DocumentFromApi {
  documentId: number;
  title: string;
  description: string | null;
  filePath: string;
  fileType: string | null;

  uploadedBy: number;
  uploadedByUsername: string;

  departmentId: number | null;
  departmentName: string | null;

  createdAt: string | null;
  currentVersionNo: number | null;

  status?: string | null; // Draft/Pending/Approved/Rejected
}

interface DepartmentFromApi {
  departmentId: number;
  departmentName: string;
}

interface MeFromApi {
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
}

/* แถวที่ใช้ในตารางหน้าเว็บ */
interface DocumentRow {
  id: number;
  name: string;
  date: string;
  createdAt: string | null;

  departmentId: number | null; // 0 = ส่วนกลาง
  department: string;

  fileType: string;
  description: string;

  status: string; // Draft/Pending/Approved/Rejected
  ownerId: number;
  ownerName: string;

  filePath: string;
}

/* ============================
   URL Helpers
============================ */
function ensureTrailingSlash(url: string) {
  return url.endsWith("/") ? url : `${url}/`;
}

const API_BASE = ensureTrailingSlash(API_CONFIG.BASE_URL || "");
const DOC_API = ensureTrailingSlash(API_CONFIG.Document_API_URL || "");

// base สำหรับเปิดไฟล์ (ตัด /api ออก)
const FILE_BASE_URL =
  (API_CONFIG.BASE_URL || "").replace(/\/api\/?$/i, "").replace(/\/$/, "") ||
  "http://localhost:5263";

function buildFileUrl(filePath: string) {
  const base = String(FILE_BASE_URL || "").replace(/\/$/, "");
  const raw = String(filePath ?? "").trim();
  if (!raw) return base;

  if (/^https?:\/\//i.test(raw)) return raw;

  const normalized = raw.replace(/\\/g, "/");
  const withSlash = normalized.startsWith("/") ? normalized : `/${normalized}`;
  return `${base}${withSlash}`;
}

/* ============================
   Helpers
============================ */
function pickString(v: any, fallback = "") {
  const s = String(v ?? "").trim();
  return s ? s : fallback;
}
function pickNumber(v: any, fallback = 0) {
  const n = Number(v);
  return !Number.isNaN(n) ? n : fallback;
}
function isoToDate(iso?: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}
function toYmd(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}
function endOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}
function startOfWeekMonday(d: Date) {
  const day = d.getDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day; // Monday as start
  const x = new Date(d);
  x.setDate(d.getDate() + diff);
  return startOfDay(x);
}
function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
}
function startOfYear(d: Date) {
  return new Date(d.getFullYear(), 0, 1, 0, 0, 0, 0);
}

function roleFlags(roleName?: string | null) {
  const r = (roleName ?? "").toLowerCase();
  return {
    isAdmin: r.includes("admin"),
    isManager: r.includes("manager"),
    isUser: !r.includes("admin") && !r.includes("manager"),
  };
}

function normalizeStatus(raw?: string | null) {
  const s = String(raw ?? "").trim();
  const l = s.toLowerCase();

  if (!s) return "Pending";
  if (l.includes("draft")) return "Draft";
  if (l.includes("pending")) return "Pending";
  if (l.includes("approved") || l.includes("approve")) return "Approved";
  if (l.includes("rejected") || l.includes("reject") || l.includes("ต้องแก้ไข"))
    return "Rejected";

  return s;
}

function thaiDate(iso?: string | null) {
  const d = isoToDate(iso);
  if (!d) return "";
  return d.toLocaleDateString("th-TH", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/** fetch แบบใส่ token อัตโนมัติ + คืน Response */
async function apiFetch(url: string, init?: RequestInit) {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const headers = new Headers(init?.headers || {});
  headers.set("Accept", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  return fetch(url, { ...init, headers });
}

/* ============================
   Tabs
============================ */
const TAB_ITEMS = [
  { id: "latest", label: "เอกสารล่าสุด" },
  { id: "all", label: "เอกสารทั้งหมด" },
  { id: "fix", label: "ต้องแก้ไข/ถูกตีกลับ" },
] as const;

type TabId = (typeof TAB_ITEMS)[number]["id"];

/* ============================
   Tabs UI (local)
============================ */
function PillTabs({
  value,
  counts,
  onChange,
}: {
  value: TabId;
  counts: Record<TabId, number>;
  onChange: (id: TabId) => void;
}) {
  return (
    <div className="idoc-docs-tabs" role="tablist" aria-label="Documents Tabs">
      {TAB_ITEMS.map((t) => {
        const active = value === t.id;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={["idoc-docs-tab", active ? "is-active" : ""].join(" ")}
            onClick={() => onChange(t.id)}
          >
            <span className="idoc-docs-tab__label">{t.label}</span>
            <span className="idoc-docs-tab__count">{counts[t.id] ?? 0}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ============================
   Dashboard Components
============================ */
function CardShell({
  title,
  value,
  sub,
  icon,
  onClick,
  accent = "from-[#fff7ec] via-[#fdeccb] to-[#f8dab1]",
}: {
  title: string;
  value: string;
  sub?: string;
  icon?: string;
  onClick?: () => void;
  accent?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "group w-full text-left rounded-[1.75rem] border bg-white/92",
        "border-[#ecdcc8] shadow-[0_10px_25px_rgba(92,70,50,0.10)] hover:shadow-[0_16px_35px_rgba(92,70,50,0.16)]",
        "transition-all duration-200 transform-gpu hover:-translate-y-[2px]",
        onClick ? "cursor-pointer" : "cursor-default",
        "dark:bg-[#0f141b]/75 dark:border-white/10 dark:shadow-[0_12px_40px_rgba(0,0,0,0.45)] dark:hover:shadow-[0_18px_60px_rgba(0,0,0,0.55)]",
      ].join(" ")}
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[#8a7357] dark:text-slate-300">
              {title}
            </div>
            <div className="mt-1 text-2xl font-extrabold text-[#5C4632] dark:text-slate-50">
              {value}
            </div>
            {sub ? (
              <div className="mt-2 text-xs text-[#9b856a] dark:text-slate-300">
                {sub}
              </div>
            ) : null}
          </div>

          <div
            className={[
              "h-10 w-10 rounded-xl border border-[#ecdcc8] dark:border-white/10",
              "bg-gradient-to-br",
              accent,
              "flex items-center justify-center",
              "text-lg",
            ].join(" ")}
          >
            {icon ?? "✨"}
          </div>
        </div>

        <div className="mt-4 h-[1px] w-full bg-[#f2e6d7] dark:bg-white/10" />

        <div className="mt-3 text-[11px] text-[#b19a7b] dark:text-slate-300 opacity-90">
          {onClick ? (
            <span className="group-hover:underline">
              คลิกเพื่อกรองตารางด้านล่าง
            </span>
          ) : (
            <span>สรุปภาพรวม</span>
          )}
        </div>
      </div>
    </button>
  );
}

/* ============================
   Pill / Tag
============================ */
type Tone = "neutral" | "warn" | "danger" | "success" | "info";

function toneClass(tone: Tone) {
  return tone === "danger"
    ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900/40 dark:bg-red-950/35 dark:text-red-200 dark:hover:bg-red-950/55"
    : tone === "warn"
      ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200 dark:hover:bg-amber-950/50"
      : tone === "success"
        ? "border-green-200 bg-green-50 text-green-700 hover:bg-green-100 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200 dark:hover:bg-emerald-950/50"
        : tone === "info"
          ? "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-sky-900/40 dark:bg-sky-950/30 dark:text-sky-200 dark:hover:bg-sky-950/50"
          : "border-[#e6d8c8] bg-[#FAF7F2] text-[#5C4632] hover:bg-[#f5efe6] dark:border-white/10 dark:bg-white/5 dark:text-slate-100 dark:hover:bg-white/10";
}

function Pill({
  label,
  onClick,
  tone = "neutral",
  size = "md",
  selected = false,
}: {
  label: string;
  onClick?: () => void;
  tone?: Tone;
  size?: "sm" | "md";
  selected?: boolean;
}) {
  const base =
    size === "sm"
      ? "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap"
      : "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold transition whitespace-nowrap";

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        base,
        toneClass(tone),
        selected ? "ring-4 ring-amber-200/35 dark:ring-white/10" : "",
        onClick ? "cursor-pointer" : "cursor-default",
      ].join(" ")}
      aria-pressed={selected}
    >
      <span className="truncate">{label}</span>
    </button>
  );
}

function Tag({
  label,
  onRemove,
  tone = "neutral",
  size = "md",
}: {
  label: string;
  onRemove: () => void;
  tone?: Tone;
  size?: "sm" | "md";
}) {
  const base =
    size === "sm"
      ? "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap"
      : "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold transition whitespace-nowrap";

  return (
    <button
      type="button"
      onClick={onRemove}
      className={[base, toneClass(tone), "cursor-pointer"].join(" ")}
      aria-label={`ลบตัวกรอง: ${label}`}
      title="ลบตัวกรอง"
    >
      <span className="truncate">{label}</span>
      <span className="opacity-70">✕</span>
    </button>
  );
}

/* ============================
   Page
============================ */
export default function DocumentsPage() {
  const router = useRouter();

  // จับ dark mode เพื่อส่งให้ component actions (ถ้ามีใช้)
  const [isDark, setIsDark] = useState(false);
  useEffect(() => {
    const apply = () =>
      setIsDark(document.documentElement.classList.contains("dark"));
    apply();

    const obs = new MutationObserver(apply);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => obs.disconnect();
  }, []);

  const [activeTab, setActiveTab] = useState<TabId>("latest");
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [mobileMoreMetrics, setMobileMoreMetrics] = useState(false);

  // media query แบบ JS
  const [useMobileLayout, setUseMobileLayout] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const apply = () => setUseMobileLayout(mq.matches);
    apply();
    mq.addEventListener?.("change", apply);
    return () => mq.removeEventListener?.("change", apply);
  }, []);
  useEffect(() => {
    if (!useMobileLayout) {
      setMobileFilterOpen(false);
      setMobileMoreMetrics(false);
    }
  }, [useMobileLayout]);

  // filter state
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ทั้งหมด");
  const [department, setDepartment] = useState("ทั้งหมด");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [quick, setQuick] = useState<
    "วันนี้" | "สัปดาห์นี้" | "เดือนนี้" | "ปีนี้" | "ทั้งหมด"
  >("ทั้งหมด");

  // กัน quick ชนกับการตั้งวันที่เอง
  const clearTime = () => {
    setQuick("ทั้งหมด");
    setStart("");
    setEnd("");
  };
  const setStartSafe = (v: string) => {
    setStart(v);
    if (quick !== "ทั้งหมด") setQuick("ทั้งหมด");
  };
  const setEndSafe = (v: string) => {
    setEnd(v);
    if (quick !== "ทั้งหมด") setQuick("ทั้งหมด");
  };

  // data
  const [rows, setRows] = useState<DocumentRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [pageSize, setPageSize] = useState(10);

  const [departments, setDepartments] = useState<DepartmentFromApi[]>([]);

  // me
  const [me, setMe] = useState<{
    userId: number;
    username: string;
    roleName: string;
    primaryDepartmentId: number;
    departmentName: string;
  } | null>(null);

  const { isAdmin, isManager } = roleFlags(me?.roleName);
  const canSeeCentral = isAdmin || isManager;

  // UI helper
  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  // MOBILE ONLY UI (กัน DataGrid height=0)
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, []);

  /* ============================
     Quick range -> start/end
  ============================= */
  useEffect(() => {
    if (quick === "ทั้งหมด") return;

    const now = new Date();
    if (quick === "วันนี้") {
      const t = toYmd(now);
      setStart(t);
      setEnd(t);
      return;
    }
    if (quick === "สัปดาห์นี้") {
      setStart(toYmd(startOfWeekMonday(now)));
      setEnd(toYmd(now));
      return;
    }
    if (quick === "เดือนนี้") {
      setStart(toYmd(startOfMonth(now)));
      setEnd(toYmd(now));
      return;
    }
    if (quick === "ปีนี้") {
      setStart(toYmd(startOfYear(now)));
      setEnd(toYmd(now));
      return;
    }
  }, [quick]);

  /* ============================
     โหลด ME + เอกสาร + แผนก
  ============================= */
  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);

        const meUrl = `${API_BASE}Users/me`;
        const docsUrl = DOC_API; // GET list
        const deptUrl = `${API_BASE}Departments`;

        // ---- ME ----
        let mappedMe: {
          userId: number;
          username: string;
          roleName: string;
          primaryDepartmentId: number;
          departmentName: string;
        } | null = null;

        const meRes = await apiFetch(meUrl, { method: "GET" }).catch(
          () => null as any,
        );

        if (meRes?.ok) {
          const mj = (await meRes.json().catch(() => ({}))) as MeFromApi;
          mappedMe = {
            userId: pickNumber(mj.userId ?? mj.UserId ?? mj.id),
            username: pickString(mj.username ?? mj.Username, "-"),
            roleName: pickString(mj.roleName ?? mj.RoleName ?? mj.role, "-"),
            primaryDepartmentId: pickNumber(
              mj.primaryDepartmentId ?? mj.PrimaryDepartmentId,
              0,
            ),
            departmentName: pickString(
              mj.departmentName ?? mj.DepartmentName,
              "-",
            ),
          };
          if (mappedMe.userId) setMe(mappedMe);
        } else {
          // fallback localStorage
          const uid = pickNumber(localStorage.getItem("userId"), 0);
          const depId = pickNumber(localStorage.getItem("departmentId"), 0);
          const roleName = pickString(localStorage.getItem("roleName"), "-");
          const username = pickString(localStorage.getItem("username"), "-");
          const departmentName = pickString(
            localStorage.getItem("departmentName"),
            "-",
          );
          if (uid) {
            mappedMe = {
              userId: uid,
              username,
              roleName,
              primaryDepartmentId: depId,
              departmentName,
            };
            setMe(mappedMe);
          }
        }

        // ✅ FIX: ใช้ role จาก mappedMe โดยตรง (กัน canSeeCentral เป็นค่าเก่าตอนโหลดครั้งแรก)
        const roleNow = roleFlags(mappedMe?.roleName);
        const canSeeCentralNow = roleNow.isAdmin || roleNow.isManager;

        // ---- Departments + Documents ----
        const [deptRes, docRes] = await Promise.all([
          apiFetch(deptUrl, { method: "GET" }),
          apiFetch(docsUrl, { method: "GET" }),
        ]);

        // Departments
        let deptMap: Record<number, string> = {};
        if (deptRes.ok) {
          const deptData: DepartmentFromApi[] = await deptRes
            .json()
            .catch(() => []);
          setDepartments(deptData);
          deptMap = deptData.reduce(
            (acc, d) => {
              acc[d.departmentId] = d.departmentName;
              return acc;
            },
            {} as Record<number, string>,
          );
        } else {
          const body = await deptRes.text().catch(() => "");
          console.error("❌ load departments error:", deptRes.status, body);
        }

        // Documents
        if (!docRes.ok) {
          const body = await docRes.text().catch(() => "");
          console.error("❌ load documents error:", docRes.status, body);
        } else {
          const data: DocumentFromApi[] = await docRes.json().catch(() => []);

          const mapped: DocumentRow[] = data
            .map((d) => {
              const st = normalizeStatus(d.status);
              const depId = d.departmentId ?? null;

              // label แผนก: central (null/0) -> "ส่วนกลาง"
              const isCentral = !depId || depId === 0;
              const depName = isCentral
                ? "ส่วนกลาง"
                : pickString(d.departmentName, deptMap[depId] ?? "-");

              return {
                id: d.documentId,
                name: pickString(d.title, "-"),
                date: thaiDate(d.createdAt),
                createdAt: d.createdAt,

                departmentId: isCentral ? 0 : depId,
                department: depName,

                fileType: d.fileType || "-",
                description: d.description ?? "-",

                status: st,
                ownerId: pickNumber(d.uploadedBy, 0),
                ownerName: pickString(d.uploadedByUsername, "-"),

                filePath: d.filePath,
              };
            })
            // ✅ FIX: กรอง “ส่วนกลาง” ด้วย canSeeCentralNow
            .filter((x) => (canSeeCentralNow ? true : x.departmentId !== 0));

          setRows(mapped);
        }
      } catch (err) {
        console.error("🔥 load documents/departments exception:", err);
      } finally {
        setLoading(false);
      }
    };

    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ============================
     Options สำหรับ FilterBar
  ============================= */
  const departmentOptions = useMemo(() => {
    const fromDb = departments.map((d) => d.departmentName).filter(Boolean);
    const fromDocs = rows.map((r) => r.department).filter(Boolean);

    let merged = Array.from(new Set([...fromDb, ...fromDocs]));

    if (canSeeCentral) {
      if (!merged.includes("ส่วนกลาง")) merged = [...merged, "ส่วนกลาง"];
    } else {
      merged = merged.filter((x) => x !== "ส่วนกลาง");
    }

    return ["ทั้งหมด", ...merged];
  }, [departments, rows, canSeeCentral]);

  /* ============================
     Delete
  ============================= */
  const handleDelete = useCallback(async (row: DocumentRow) => {
    const result = await Swal.fire({
      title: "ลบเอกสาร?",
      html: `คุณแน่ใจหรือไม่ว่าต้องการลบ<br><b>${row.name}</b>`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบเอกสาร",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "#e74c3c",
    });

    if (!result.isConfirmed) return;

    const token =
      typeof window !== "undefined" ? localStorage.getItem("token") : null;

    if (!token) {
      await Swal.fire(
        "เกิดข้อผิดพลาด",
        "ไม่พบ token กรุณาเข้าสู่ระบบใหม่อีกครั้ง",
        "error",
      );
      return;
    }

    const extractErrorMessage = async (res: Response): Promise<string> => {
      const raw = await res.text().catch(() => "");
      if (!raw) return "";
      try {
        const j = JSON.parse(raw);
        if (typeof j === "string") return j;
        if (j?.message) return String(j.message);
        if (j?.error) return String(j.error);
        return raw;
      } catch {
        try {
          const maybe = raw.trim();
          if (
            (maybe.startsWith('"') && maybe.endsWith('"')) ||
            (maybe.startsWith("'") && maybe.endsWith("'"))
          ) {
            const unquoted = JSON.parse(maybe);
            if (typeof unquoted === "string") {
              try {
                const j2 = JSON.parse(unquoted);
                if (j2?.message) return String(j2.message);
                return unquoted;
              } catch {
                return unquoted;
              }
            }
          }
        } catch {}
        return raw;
      }
    };

    const showFriendlyServerError = async (status: number, message: string) => {
      const msg = (message || "").toLowerCase();

      if (
        status === 500 &&
        (msg.includes("already in a transaction") ||
          msg.includes("cannot participate in another transaction"))
      ) {
        await Swal.fire({
          icon: "warning",
          title: "ระบบติดปัญหาชั่วคราว",
          html: `
            ระบบกำลังประมวลผลซ้อนกัน ทำให้ลบเอกสารไม่สำเร็จในขณะนี้<br/>
            <b>แนะนำ:</b> ลองใหม่อีกครั้ง หรือรีเฟรชหน้า
          `,
          confirmButtonText: "ตกลง",
        });
        return;
      }

      if (status >= 500) {
        await Swal.fire({
          icon: "error",
          title: "Server Error",
          html: message
            ? `ลบเอกสารไม่สำเร็จ<br/><span style="font-size:12px;opacity:.8">${message}</span>`
            : "ลบเอกสารไม่สำเร็จ เนื่องจากระบบขัดข้อง",
          confirmButtonText: "ตกลง",
        });
        return;
      }

      await Swal.fire("ผิดพลาด", `ลบเอกสารไม่สำเร็จ (${status})`, "error");
    };

    try {
      const url = `${DOC_API}${row.id}/delete`;

      const res = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 204) {
        setRows((prev) => prev.filter((r) => r.id !== row.id));
        await Swal.fire("สำเร็จ", "ลบเอกสารเรียบร้อยแล้ว", "success");
        return;
      }

      const message = await extractErrorMessage(res);

      if (res.status === 403) {
        await Swal.fire("ไม่มีสิทธิ์", "คุณไม่มีสิทธิ์ลบเอกสารนี้", "error");
        return;
      }
      if (res.status === 404) {
        await Swal.fire("ไม่พบเอกสาร", "เอกสารนี้อาจถูกลบไปแล้ว", "warning");
        return;
      }
      if (res.status === 401) {
        await Swal.fire(
          "Session หมดอายุ",
          "กรุณาเข้าสู่ระบบใหม่อีกครั้ง",
          "warning",
        );
        return;
      }

      await showFriendlyServerError(res.status, message);

      if (process.env.NODE_ENV === "development") {
        console.log("delete failed:", { status: res.status, message });
      }
    } catch (err: any) {
      await Swal.fire({
        icon: "error",
        title: "ผิดพลาด",
        text: "เกิดข้อผิดพลาดระหว่างลบเอกสาร (เชื่อมต่อไม่สำเร็จ)",
        confirmButtonText: "ตกลง",
      });

      if (process.env.NODE_ENV === "development") {
        console.log("delete exception:", err);
      }
    }
  }, []);

  /* ============================
     Filter
  ============================= */
  const parseInputDateStart = (value: string) => {
    if (!value) return null;
    const [year, month, day] = value.split("-").map(Number);
    const d = new Date(year, month - 1, day, 0, 0, 0, 0);
    return Number.isNaN(d.getTime()) ? null : d;
  };
  const parseInputDateEnd = (value: string) => {
    if (!value) return null;
    const [year, month, day] = value.split("-").map(Number);
    const d = new Date(year, month - 1, day, 23, 59, 59, 999);
    return Number.isNaN(d.getTime()) ? null : d;
  };

  const startDate = useMemo(() => parseInputDateStart(start), [start]);
  const endDate = useMemo(() => parseInputDateEnd(end), [end]);

  const applyFilter = useCallback(
    (source: DocumentRow[]) => {
      const searchLower = search.toLowerCase();

      return source.filter((doc) => {
        if (search) {
          const hit =
            doc.name.toLowerCase().includes(searchLower) ||
            doc.description.toLowerCase().includes(searchLower) ||
            doc.ownerName.toLowerCase().includes(searchLower) ||
            doc.fileType.toLowerCase().includes(searchLower);
          if (!hit) return false;
        }

        if (status !== "ทั้งหมด" && doc.status !== status) return false;
        if (department !== "ทั้งหมด" && doc.department !== department)
          return false;

        if (doc.createdAt) {
          const created = new Date(doc.createdAt);
          if (startDate && created < startDate) return false;
          if (endDate && created > endDate) return false;
        } else {
          if (startDate || endDate) return false;
        }

        return true;
      });
    },
    [search, status, department, startDate, endDate],
  );

  // sort by createdAt desc (ฐานข้อมูลตามสิทธิ์)
  const sortedByCreated = useMemo(() => {
    return [...rows].sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tb - ta;
    });
  }, [rows]);

  // tab raw (ฐานข้อมูลตามสิทธิ์)
  const latestRaw = useMemo(
    () => sortedByCreated.slice(0, 20),
    [sortedByCreated],
  );

  // fix: Rejected + Draft (ฐานข้อมูลตามสิทธิ์)
  const fixRaw = useMemo(
    () => rows.filter((r) => r.status === "Rejected" || r.status === "Draft"),
    [rows],
  );

  // filtered for table
  const latestDocs = useMemo(
    () => applyFilter(latestRaw),
    [applyFilter, latestRaw],
  );
  const allDocs = useMemo(() => applyFilter(rows), [applyFilter, rows]);
  const fixDocs = useMemo(() => applyFilter(fixRaw), [applyFilter, fixRaw]);

  const rowsToShow =
    activeTab === "latest"
      ? latestDocs
      : activeTab === "fix"
        ? fixDocs
        : allDocs;

  const tabCounts: Record<TabId, number> = {
    latest: latestRaw.length,
    all: rows.length,
    fix: fixRaw.length,
  };

  /* ============================
     ✅ Single filter for Overview Cards (แยกกัน ไม่รวมกัน)
  ============================= */
  type SingleFilter =
    | { type: "status"; value: string }
    | { type: "quick"; value: typeof quick }
    | { type: "tab"; value: TabId }
    | { type: "search"; value: string };

  const applySingleFilter = (filter: SingleFilter) => {
    // ล้างทุก filter ก่อน
    setSearch("");
    setStatus("ทั้งหมด");
    setDepartment("ทั้งหมด");
    setQuick("ทั้งหมด");
    setStart("");
    setEnd("");
    setActiveTab("all");

    // แล้วค่อยตั้งค่าอันเดียวที่เลือก
    switch (filter.type) {
      case "status":
        setStatus(filter.value);
        break;
      case "quick":
        setQuick(filter.value);
        break;
      case "tab":
        setActiveTab(filter.value);
        break;
      case "search":
        setSearch(filter.value);
        break;
    }
  };

  /* ============================
     ✅ Dashboard Metrics (ต้อง "ไม่เปลี่ยนตามตัวกรอง")
     -> ใช้ rows (ฐานข้อมูลตามสิทธิ์) เท่านั้น
  ============================= */
  const metrics = useMemo(() => {
    const list = rows; // ✅ ฐานข้อมูลตามสิทธิ์ (ไม่ผูก filter)
    const total = list.length;

    const now = new Date();
    const todayStart = startOfDay(now);
    const todayEnd = endOfDay(now);

    const uploadedToday = list.filter((x) => {
      const d = isoToDate(x.createdAt);
      if (!d) return false;
      return d >= todayStart && d <= todayEnd;
    }).length;

    const pending = list.filter(
      (x) => (x.status || "").toLowerCase() === "pending",
    ).length;
    const approved = list.filter(
      (x) => (x.status || "").toLowerCase() === "approved",
    ).length;

    const needFix = list.filter((x) => {
      const s = (x.status || "").toLowerCase();
      return s === "rejected" || s === "draft";
    }).length;

    const myId = me?.userId ?? 0;
    const myUploads = myId ? list.filter((x) => x.ownerId === myId).length : 0;

    const deptCount = new Map<string, number>();
    list.forEach((x) => {
      const key = x.department || "-";
      deptCount.set(key, (deptCount.get(key) ?? 0) + 1);
    });
    const topDept = Array.from(deptCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 1)[0];

    return {
      total,
      uploadedToday,
      pending,
      approved,
      needFix,
      myUploads,
      topDeptName: topDept?.[0] ?? "-",
      topDeptCount: topDept?.[1] ?? 0,
    };
  }, [rows, me?.userId]);

  /* ============================
     Active Filter Chips (แสดงใน Filter section)
  ============================= */
  const activeFilterChips = useMemo(() => {
    const chips: Array<{
      key: string;
      label: string;
      tone?: Tone;
      onClear: () => void;
    }> = [];

    if (activeTab !== "all") {
      chips.push({
        key: "tab",
        label: `แท็บ: ${activeTab === "latest" ? "ล่าสุด" : "ต้องแก้ไข"}`,
        tone: "info",
        onClear: () => setActiveTab("all"),
      });
    }

    if (search.trim()) {
      chips.push({
        key: "search",
        label: `ค้นหา: ${search.trim()}`,
        tone: "neutral",
        onClear: () => setSearch(""),
      });
    }

    if (status !== "ทั้งหมด") {
      chips.push({
        key: "status",
        label: `สถานะ: ${status}`,
        tone:
          status === "Rejected"
            ? "danger"
            : status === "Approved"
              ? "success"
              : status === "Pending"
                ? "warn"
                : status === "Draft"
                  ? "info"
                  : "neutral",
        onClear: () => setStatus("ทั้งหมด"),
      });
    }

    if (department !== "ทั้งหมด") {
      chips.push({
        key: "dept",
        label: `แผนก: ${department}`,
        tone: "neutral",
        onClear: () => setDepartment("ทั้งหมด"),
      });
    }

    if (quick === "ทั้งหมด") {
      if (start) {
        chips.push({
          key: "start",
          label: `เริ่ม: ${start}`,
          tone: "neutral",
          onClear: () => setStart(""),
        });
      }
      if (end) {
        chips.push({
          key: "end",
          label: `ถึง: ${end}`,
          tone: "neutral",
          onClear: () => setEnd(""),
        });
      }
    } else {
      chips.push({
        key: "quick",
        label: `ช่วงเร็ว: ${quick}`,
        tone: "info",
        onClear: clearTime,
      });
    }

    return chips;
  }, [activeTab, search, status, department, start, end, quick]);

  const clearAllFilters = () => {
    setSearch("");
    setStatus("ทั้งหมด");
    setDepartment("ทั้งหมด");
    clearTime();
    setActiveTab("all");
  };

  /* ============================
     Actions (ใช้ RowActionsCell ของ MyDocuments)
  ============================= */
  const buildActionsForRow = useCallback(
    (row: DocumentRow) => {
      const actions: ActionRow[] = [
        {
          key: "view",
          label: "ดูรายละเอียด",
          onClick: () => {
            Swal.fire({
              title: row.name,
              html: `
                <div style="text-align:left;font-size:14px;line-height:1.6">
                  <p><b>เจ้าของเอกสาร:</b> ${row.ownerName || "-"}</p>
                  <p><b>แผนก:</b> ${row.department || "-"}</p>
                  <p><b>วันที่สร้าง:</b> ${row.date || "-"}</p>
                  <p><b>ประเภทไฟล์:</b> ${row.fileType || "-"}</p>
                  <p><b>รายละเอียด:</b> ${row.description || "-"}</p>
                  <p><b>สถานะ:</b> ${row.status || "-"}</p>
                </div>
              `,
              icon: "info",
              confirmButtonText: "ปิด",
            });
          },
        } as any,
        {
          key: "open",
          label: "เปิดไฟล์",
          onClick: () =>
            window.open(buildFileUrl(row.filePath), "_blank", "noopener,noreferrer"),
        } as any,
        {
          key: "edit",
          label: "แก้ไขเอกสาร",
          onClick: () => router.push(`/documents/${row.id}/edit`),
        } as any,
        {
          key: "delete",
          label: "ลบเอกสาร",
          danger: true,
          onClick: () => handleDelete(row),
        } as any,
      ];

      return actions;
    },
    [handleDelete, router],
  );

  /* ============================
     Columns สำหรับ DocumentTable
  ============================= */
  type RenderCellParams = { row: DocumentRow; value?: any };

  function CardMini({
    title,
    value,
    icon,
    onClick,
    accent = "from-[#fff7ec] via-[#fdeccb] to-[#f8dab1]",
  }: {
    title: string;
    value: string;
    icon?: string;
    onClick?: () => void;
    accent?: string;
  }) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={[
          "w-full text-left rounded-2xl border bg-white/92",
          "border-[#ecdcc8] shadow-[0_8px_18px_rgba(92,70,50,0.10)]",
          "transition-all duration-200 transform-gpu active:scale-[0.99]",
          onClick ? "cursor-pointer" : "cursor-default",
          "dark:bg-[#0f141b]/75 dark:border-white/10 dark:shadow-[0_12px_38px_rgba(0,0,0,0.45)]",
        ].join(" ")}
      >
        <div className="p-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-[#8a7357] dark:text-slate-300 leading-tight line-clamp-2">
                {title}
              </div>
              <div className="mt-1 text-[18px] font-extrabold text-[#5C4632] dark:text-slate-50 leading-none">
                {value}
              </div>
            </div>

            <div
              className={[
                "shrink-0 h-9 w-9 rounded-xl border border-[#ecdcc8] dark:border-white/10",
                "bg-gradient-to-br",
                accent,
                "flex items-center justify-center",
                "text-base",
              ].join(" ")}
            >
              {icon ?? "✨"}
            </div>
          </div>
        </div>
      </button>
    );
  }

  const statusPillDesktop = (value: string) => {
    const v = String(value || "").trim();
    const cls =
      v === "Approved"
        ? "bg-green-100 text-green-700 dark:bg-emerald-950/40 dark:text-emerald-200"
        : v === "Rejected"
          ? "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-200"
          : v === "Draft"
            ? "bg-blue-100 text-blue-700 dark:bg-sky-950/40 dark:text-sky-200"
            : "bg-yellow-100 text-yellow-700 dark:bg-amber-950/35 dark:text-amber-200";

    return (
      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${cls}`}>
        {v || "-"}
      </span>
    );
  };

  const RowActionsCellAny = RowActionsCell as any;

  const columns = [
    {
      field: "name",
      headerName: "ชื่อเอกสาร",
      flex: 1,
      renderCell: (p: RenderCellParams) => (
        <div className="flex items-center gap-3">
          <FileIcon name={p.row.name} />
          {p.row.name}
        </div>
      ),
    },
    { field: "date", headerName: "วันที่", width: 140 },
    {
      field: "department",
      headerName: "แผนก",
      flex: 1,
      width: 140,
      renderCell: (params: any) => <DepartmentBadge deptName={params.value} />,
    },
    { field: "fileType", headerName: "ประเภทไฟล์", width: 130 },
    {
      field: "status",
      headerName: "สถานะ",
      width: 140,
      renderCell: (p: RenderCellParams) => statusPillDesktop(p.value),
    },
    {
      field: "actions",
      headerName: "",
      width: 60,
      sortable: false,
      renderCell: (p: RenderCellParams) => (
        <RowActionsCellAny
          row={p.row}
          data={p.row}
          isDark={isDark}
          actions={buildActionsForRow(p.row)}
          items={buildActionsForRow(p.row)}
        />
      ),
    },
  ];

  // MOBILE columns
  const mobileColumns = useMemo(() => {
    const statusPill = (value: string) => {
      const v = String(value || "").trim();
      const cls =
        v === "Approved"
          ? "bg-green-100 text-green-700 dark:bg-emerald-950/40 dark:text-emerald-200"
          : v === "Rejected"
            ? "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-200"
            : v === "Draft"
              ? "bg-blue-100 text-blue-700 dark:bg-sky-950/40 dark:text-sky-200"
              : "bg-yellow-100 text-yellow-800 dark:bg-amber-950/35 dark:text-amber-200";

      return (
        <span
          className={[
            "px-2 py-[2px] rounded-full text-[10px] font-extrabold",
            cls,
          ].join(" ")}
        >
          {v || "-"}
        </span>
      );
    };

    return [
      {
        field: "name",
        headerName: "เอกสาร",
        flex: 1,
        minWidth: 260,
        sortable: false,
        renderCell: (p: RenderCellParams) => (
          <div className="flex items-start gap-3 w-full min-w-0 py-1 leading-tight">
            <div className="mt-[2px] shrink-0">
              <FileIcon name={p.row.name} />
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-extrabold text-[#2a2017] dark:text-slate-50 truncate">
                {p.row.name}
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-1.5 min-w-0">
                <DepartmentBadge deptName={p.row.department || "-"} />
                {statusPill(p.row.status)}
                <span className="text-[11px] font-semibold text-[#6d5b45] dark:text-slate-300">
                  {p.row.date || "-"}
                </span>
              </div>
            </div>
          </div>
        ),
      },
      {
        field: "actions",
        headerName: "",
        width: 56,
        sortable: false,
        renderCell: (p: RenderCellParams) => (
          <RowActionsCellAny
            row={p.row}
            data={p.row}
            isDark={isDark}
            actions={buildActionsForRow(p.row)}
            items={buildActionsForRow(p.row)}
          />
        ),
      },
    ];
  }, [buildActionsForRow, isDark]);

  /* ============================
     UI
  ============================= */
  const roleHint = useMemo(() => {
    if (!me?.roleName) return "กำลังตรวจสอบสิทธิ์...";
    if (isAdmin) return "คุณเป็น Admin: มองเห็นข้อมูลข้ามแผนกได้";
    if (isManager) return "คุณเป็น Manager: มองเห็นข้อมูลในแผนกของคุณ";
    return "คุณเป็น User: มองเห็นเฉพาะเอกสารที่คุณเข้าถึงได้";
  }, [me?.roleName, isAdmin, isManager]);

  const sectionCardClass = [
    "group overflow-hidden rounded-[2rem] border bg-white",
    "border-[#eee5d8] shadow-sm transition-all duration-250 transform-gpu",
    "hover:-translate-y-[2px] hover:shadow-[0_18px_44px_rgba(20,10,0,0.12)]",
    "hover:ring-4 hover:ring-[#b67328]/10",
    "dark:bg-[#0f141b] dark:border-white/10",
    "dark:shadow-[0_12px_40px_rgba(0,0,0,0.45)]",
    "dark:hover:shadow-[0_20px_70px_rgba(0,0,0,0.55)]",
    "dark:hover:ring-white/10",
  ].join(" ");

  return (
    <div className="idoc-docs-page relative min-h-screen w-full px-4 sm:px-8 py-6 sm:py-10 outline-none overflow-hidden text-[#2a2017] dark:text-slate-100">
      {/* Background */}
      <div className="page-bg fixed inset-0 -z-10 pointer-events-none">
        {/* LIGHT */}
        <div className="absolute inset-0 dark:hidden bg-gradient-to-br from-[#f5efe4] via-[#fbfaf7] to-[#ece1d1]" />
        <div className="absolute inset-0 dark:hidden opacity-[0.22] bg-[radial-gradient(circle_at_1px_1px,rgba(60,40,20,0.18)_1px,transparent_0)] bg-[size:18px_18px]" />
        <div className="absolute -top-24 -right-24 h-[520px] w-[520px] rounded-full bg-[#e9caa0]/35 blur-[120px] dark:hidden" />
        <div className="absolute -bottom-28 -left-28 h-[520px] w-[520px] rounded-full bg-[#d18b34]/18 blur-[130px] dark:hidden" />
        <div className="absolute top-[30%] left-[55%] h-[420px] w-[420px] rounded-full bg-[#9fb7ff]/16 blur-[140px] dark:hidden" />
        <div className="absolute inset-0 dark:hidden bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(20,10,0,0.25)_120%)] opacity-60" />

        {/* DARK */}
        <div className="absolute inset-0 hidden dark:block bg-gradient-to-br from-[#06080d] via-[#0b1018] to-[#0f172a]" />
        <div className="absolute inset-0 hidden dark:block opacity-[0.18] bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.10)_1px,transparent_0)] bg-[size:18px_18px]" />
        <div className="absolute -top-24 -right-24 h-[520px] w-[520px] rounded-full hidden dark:block bg-[#a78bfa]/12 blur-[140px]" />
        <div className="absolute -bottom-28 -left-28 h-[520px] w-[520px] rounded-full hidden dark:block bg-[#f59e0b]/10 blur-[150px]" />
        <div className="absolute top-[30%] left-[55%] h-[420px] w-[420px] rounded-full hidden dark:block bg-[#60a5fa]/10 blur-[160px]" />
        <div className="absolute inset-0 hidden dark:block bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(0,0,0,0.75)_120%)] opacity-70" />
      </div>

      <div
        role="main"
        className="relative z-10 mx-auto w-full max-w-[1700px] 2xl:max-w-[1900px] flex flex-col gap-10"
      >
        <div
          className={[
            "w-full overflow-hidden rounded-[2.5rem] border",
            "border-[#e7dccb] bg-white/92 backdrop-blur-md",
            "shadow-[0_18px_55px_rgba(25,15,5,0.12)]",
            "transition-all duration-300 transform-gpu",
            "hover:shadow-[0_26px_80px_rgba(25,15,5,0.18)] hover:-translate-y-[2px]",
            "warp-in",
            "dark:border-white/10 dark:bg-[#0f141b]/75",
            "dark:shadow-[0_18px_65px_rgba(0,0,0,0.55)]",
            "dark:hover:shadow-[0_26px_90px_rgba(0,0,0,0.65)]",
          ].join(" ")}
          style={delay(0)}
        >
          {/* HEADER */}
          <header
            className={[
              "border-b border-[#e7dccb] px-6 py-6",
              "bg-gradient-to-r from-[#E9CAA0] via-[#F3D9AE] to-[#E3B984]",
              "text-[#3b2a1d]",
              "warp-in",
              "dark:border-white/10",
              "dark:bg-gradient-to-r dark:from-[#0b1220] dark:via-[#0f172a] dark:to-[#111827]",
              "dark:text-slate-100",
            ].join(" ")}
            style={delay(80)}
          >
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 rounded-full bg-white/70 px-4 py-1 text-xs font-semibold text-[#8a7357] shadow-sm border border-white/50 dark:bg-white/10 dark:text-slate-200 dark:border-white/10">
                  <span className="opacity-80">ศูนย์รวมเอกสาร</span>
                  <span className="text-[#c88a41] dark:text-slate-300">/</span>
                  <span className="text-[#c88a41] dark:text-slate-200">
                    Command Center
                  </span>
                </div>

                <h1 className="flex items-center gap-3 text-[28px] sm:text-[30px] font-extrabold leading-tight text-[#2f241a] dark:text-slate-50 tracking-tight">
                  <span>📚</span>
                  <span>จัดการเอกสารทั้งหมด</span>
                </h1>

                <div className="text-sm text-[#5C4632]/85 dark:text-slate-200 font-semibold">
                  {roleHint}
                  {me?.departmentName ? (
                    <>
                      {" "}
                      • แผนกของฉัน:{" "}
                      <b className="text-[#2f241a] dark:text-slate-50">
                        {me.departmentName}
                      </b>
                    </>
                  ) : null}
                  {me?.roleName ? (
                    <>
                      {" "}
                      • Role:{" "}
                      <b className="text-[#2f241a] dark:text-slate-50">
                        {me.roleName}
                      </b>
                    </>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
                <PillTabs
                  value={activeTab}
                  counts={tabCounts}
                  onChange={(id) => setActiveTab(id)}
                />
              </div>
            </div>

            <div className="mt-5 h-[1px] w-full bg-white/60 dark:bg-white/10" />
          </header>

          {/* CONTENT */}
          <section className="p-6 sm:p-10 space-y-8 bg-[#fbfaf7] dark:bg-[#0b1016]">
            {/* OVERVIEW CARDS */}
            <div className="warp-in" style={delay(160)}>
              <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-[#2a2017] dark:text-slate-50">
                    ภาพรวม (ทั้งหมดตามสิทธิ์)
                  </h2>
                  <p className="mt-1 text-xs text-[#6d5b45] dark:text-slate-300 font-medium">
                    การ์ดเป็น “ทางลัด” เพื่อกรองตารางด้านล่าง (ตัวเลขไม่เปลี่ยนตามตัวกรอง)
                  </p>
                </div>
                <div className="text-xs font-bold text-[#7a654e] dark:text-slate-300 uppercase tracking-widest">
                  Overview
                </div>
              </div>

              {useMobileLayout ? (
                <>
                  <section className="grid grid-cols-2 gap-3">
                    <CardMini
                      title="เอกสารทั้งหมด"
                      value={loading ? "..." : metrics.total.toLocaleString()}
                      icon="🗂️"
                      onClick={() => applySingleFilter({ type: "tab", value: "all" })}
                    />
                    <CardMini
                      title="อัปโหลดวันนี้"
                      value={
                        loading ? "..." : metrics.uploadedToday.toLocaleString()
                      }
                      icon="🆕"
                      accent="from-[#eafff6] via-[#d7fff0] to-[#bfffe6]"
                      onClick={() =>
                        applySingleFilter({ type: "quick", value: "วันนี้" })
                      }
                    />
                    <CardMini
                      title="รออนุมัติ"
                      value={loading ? "..." : metrics.pending.toLocaleString()}
                      icon="⏳"
                      accent="from-[#fff9db] via-[#fff1b8] to-[#ffe38a]"
                      onClick={() =>
                        applySingleFilter({ type: "status", value: "Pending" })
                      }
                    />
                    <CardMini
                      title="ต้องแก้ไข"
                      value={loading ? "..." : metrics.needFix.toLocaleString()}
                      icon="🛠️"
                      accent="from-[#ffecec] via-[#ffd7d7] to-[#ffc2c2]"
                      onClick={() => applySingleFilter({ type: "tab", value: "fix" })}
                    />
                  </section>

                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => setMobileMoreMetrics((v) => !v)}
                      className={[
                        "w-full rounded-2xl border px-4 py-2.5",
                        "border-[#efe5d7] bg-white/90",
                        "text-[12px] font-extrabold text-[#2a2017]",
                        "shadow-sm transition-all duration-200",
                        "hover:bg-white focus:outline-none focus:ring-4 focus:ring-amber-200/35",
                        "dark:border-white/10 dark:bg-white/5 dark:text-slate-50 dark:hover:bg-white/10 dark:focus:ring-white/10",
                      ].join(" ")}
                    >
                      {mobileMoreMetrics
                        ? "ซ่อนข้อมูลเพิ่มเติม"
                        : "ดูข้อมูลเพิ่มเติม"}
                    </button>

                    {mobileMoreMetrics ? (
                      <section className="mt-3 grid grid-cols-2 gap-3">
                        <CardMini
                          title="อนุมัติแล้ว"
                          value={
                            loading ? "..." : metrics.approved.toLocaleString()
                          }
                          icon="✅"
                          accent="from-[#eafff6] via-[#d9fff2] to-[#c6ffe9]"
                          onClick={() =>
                            applySingleFilter({
                              type: "status",
                              value: "Approved",
                            })
                          }
                        />
                        <CardMini
                          title="ของฉัน"
                          value={
                            loading ? "..." : metrics.myUploads.toLocaleString()
                          }
                          icon="👤"
                          accent="from-[#eef4ff] via-[#dde8ff] to-[#cfdcff]"
                          onClick={() => {
                            if (me?.username) {
                              applySingleFilter({
                                type: "search",
                                value: me.username,
                              });
                            }
                          }}
                        />
                      </section>
                    ) : null}
                  </div>
                </>
              ) : (
                <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  <CardShell
                    title="เอกสารทั้งหมด"
                    value={loading ? "..." : metrics.total.toLocaleString()}
                    sub={`แผนกที่มีเยอะสุด: ${metrics.topDeptName} (${metrics.topDeptCount})`}
                    icon="🗂️"
                    onClick={() => applySingleFilter({ type: "tab", value: "all" })}
                  />
                  <CardShell
                    title="อัปโหลดวันนี้"
                    value={
                      loading ? "..." : metrics.uploadedToday.toLocaleString()
                    }
                    sub="กรองตารางเป็นเอกสารของวันนี้"
                    icon="🆕"
                    accent="from-[#eafff6] via-[#d7fff0] to-[#bfffe6]"
                    onClick={() =>
                      applySingleFilter({ type: "quick", value: "วันนี้" })
                    }
                  />
                  <CardShell
                    title="รออนุมัติ (Pending)"
                    value={loading ? "..." : metrics.pending.toLocaleString()}
                    sub={
                      isManager || isAdmin
                        ? "สิ่งที่ต้องทำของผู้อนุมัติ"
                        : "สถานะทั่วไปของเอกสาร"
                    }
                    icon="⏳"
                    accent="from-[#fff9db] via-[#fff1b8] to-[#ffe38a]"
                    onClick={() =>
                      applySingleFilter({ type: "status", value: "Pending" })
                    }
                  />
                  <CardShell
                    title="อนุมัติแล้ว (Approved)"
                    value={loading ? "..." : metrics.approved.toLocaleString()}
                    sub="กรองตารางเป็นเอกสารที่อนุมัติแล้ว"
                    icon="✅"
                    accent="from-[#eafff6] via-[#d9fff2] to-[#c6ffe9]"
                    onClick={() =>
                      applySingleFilter({ type: "status", value: "Approved" })
                    }
                  />
                  <CardShell
                    title="ต้องแก้ไข/ถูกตีกลับ"
                    value={loading ? "..." : metrics.needFix.toLocaleString()}
                    sub="กรองตารางไปที่แท็บ “ต้องแก้ไข”"
                    icon="🛠️"
                    accent="from-[#ffecec] via-[#ffd7d7] to-[#ffc2c2]"
                    onClick={() => applySingleFilter({ type: "tab", value: "fix" })}
                  />
                  <CardShell
                    title="ที่ฉันอัปโหลด"
                    value={loading ? "..." : metrics.myUploads.toLocaleString()}
                    sub={me?.username ? `ผู้ใช้: ${me.username}` : "ผูกกับผู้ใช้"}
                    icon="👤"
                    accent="from-[#eef4ff] via-[#dde8ff] to-[#cfdcff]"
                    onClick={() => {
                      if (me?.username) {
                        applySingleFilter({ type: "search", value: me.username });
                      }
                    }}
                  />
                </section>
              )}
            </div>

            {/* FILTER BAR */}
            <section
              className={[sectionCardClass, "warp-in"].join(" ")}
              style={delay(310)}
            >
              <div className="px-6 pt-6 pb-4 border-b border-[#f1e6d7] bg-gradient-to-r from-white to-[#fff5e6] dark:border-white/10 dark:bg-gradient-to-r dark:from-[#0b1220] dark:to-[#0f172a]">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#2a2017] dark:text-slate-50">
                      ตัวกรองเอกสาร (Advanced)
                    </h2>
                    <p className="mt-1 text-xs text-[#6d5b45] dark:text-slate-300 font-medium">
                      ค้นหาเอกสารด้วยหลายเงื่อนไข: คำค้น / แผนก / สถานะ / ช่วงวันที่
                    </p>
                  </div>

                  <div className="text-xs font-bold text-[#7a654e] dark:text-slate-300 uppercase tracking-widest">
                    Filters
                  </div>
                </div>
              </div>

              {useMobileLayout ? (
                <div className="p-4">
                  <button
                    type="button"
                    onClick={() => setMobileFilterOpen((v) => !v)}
                    className="idoc-docs-mobileToggle w-full rounded-2xl border px-4 py-3 text-[14px] font-extrabold shadow-sm transition-all duration-200"
                  >
                    {mobileFilterOpen
                      ? "ซ่อนตัวกรอง"
                      : `เปิดตัวกรอง${
                          activeFilterChips.length
                            ? ` (${activeFilterChips.length})`
                            : ""
                        }`}
                  </button>

                  {mobileFilterOpen ? (
                    <div className="mt-3 space-y-3">
                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="ค้นหาเอกสาร... (ชื่อ/รายละเอียด/ผู้สร้าง/ประเภท)"
                        className="idoc-docs-input w-full rounded-2xl border px-3 py-2.5 text-[13px] font-semibold"
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={department}
                          onChange={(e) => setDepartment(e.target.value)}
                          className="idoc-docs-select w-full rounded-2xl border px-3 py-2.5 text-[13px] font-extrabold"
                        >
                          {departmentOptions.map((d) => (
                            <option key={d} value={d}>
                              {d === "ทั้งหมด" ? "แผนก: ทั้งหมด" : d}
                            </option>
                          ))}
                        </select>

                        <select
                          value={status}
                          onChange={(e) => setStatus(e.target.value)}
                          className="idoc-docs-select w-full rounded-2xl border px-3 py-2.5 text-[13px] font-extrabold"
                        >
                          <option value="ทั้งหมด">สถานะ: ทั้งหมด</option>
                          <option value="Draft">Draft</option>
                          <option value="Pending">Pending</option>
                          <option value="Approved">Approved</option>
                          <option value="Rejected">Rejected</option>
                        </select>
                      </div>

                      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                        <Pill
                          size="sm"
                          label="ทั้งหมด"
                          tone="neutral"
                          selected={quick === "ทั้งหมด"}
                          onClick={() => setQuick("ทั้งหมด")}
                        />
                        <Pill
                          size="sm"
                          label="วันนี้"
                          tone="info"
                          selected={quick === "วันนี้"}
                          onClick={() => setQuick("วันนี้")}
                        />
                        <Pill
                          size="sm"
                          label="สัปดาห์นี้"
                          tone="info"
                          selected={quick === "สัปดาห์นี้"}
                          onClick={() => setQuick("สัปดาห์นี้")}
                        />
                        <Pill
                          size="sm"
                          label="เดือนนี้"
                          tone="info"
                          selected={quick === "เดือนนี้"}
                          onClick={() => setQuick("เดือนนี้")}
                        />
                        <Pill
                          size="sm"
                          label="ปีนี้"
                          tone="info"
                          selected={quick === "ปีนี้"}
                          onClick={() => setQuick("ปีนี้")}
                        />
                      </div>

                      <details className="idoc-docs-details rounded-2xl border px-3 py-2.5">
                        <summary className="cursor-pointer text-[12px] font-extrabold">
                          เพิ่มเติม: ช่วงวันที่
                        </summary>

                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <div>
                            <div className="idoc-docs-mutedLabel text-[11px] font-bold mb-1">
                              เริ่ม
                            </div>
                            <input
                              type="date"
                              value={start}
                              onChange={(e) => setStartSafe(e.target.value)}
                              className="idoc-docs-input w-full rounded-2xl border px-3 py-2 text-[12px] font-semibold"
                            />
                          </div>

                          <div>
                            <div className="idoc-docs-mutedLabel text-[11px] font-bold mb-1">
                              ถึง
                            </div>
                            <input
                              type="date"
                              value={end}
                              onChange={(e) => setEndSafe(e.target.value)}
                              className="idoc-docs-input w-full rounded-2xl border px-3 py-2 text-[12px] font-semibold"
                            />
                          </div>
                        </div>

                        <div className="mt-2 flex gap-2">
                          <button
                            type="button"
                            onClick={clearTime}
                            className="idoc-docs-btn flex-1 rounded-2xl border px-3 py-2 text-[12px] font-extrabold"
                          >
                            ล้างวันที่
                          </button>
                          <button
                            type="button"
                            onClick={clearAllFilters}
                            className="idoc-docs-btn idoc-docs-btn--strong flex-1 rounded-2xl border px-3 py-2 text-[12px] font-extrabold"
                          >
                            ล้างทั้งหมด
                          </button>
                        </div>
                      </details>
                    </div>
                  ) : null}

                  {/* ✅ Active chips */}
                  <div className="mt-4">
                    <div className="text-xs font-semibold text-[#8a7357] dark:text-slate-300">
                      ตัวกรองที่ใช้อยู่
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {activeFilterChips.length === 0 ? (
                        <Pill label="ไม่มีตัวกรองเพิ่มเติม (แสดงทั้งหมดตามสิทธิ์)" />
                      ) : (
                        <>
                          {activeFilterChips.map((c) => (
                            <Tag
                              key={c.key}
                              label={c.label}
                              tone={c.tone ?? "neutral"}
                              onRemove={c.onClear}
                            />
                          ))}
                          <Pill
                            label="ล้างทั้งหมด"
                            tone="neutral"
                            onClick={clearAllFilters}
                          />
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-5 sm:p-6">
                  <FilterBar
                    quick={quick}
                    setQuick={(v: any) => setQuick(v)}
                    start={start}
                    setStart={setStartSafe}
                    end={end}
                    setEnd={setEndSafe}
                    search={search}
                    setSearch={setSearch}
                    department={department}
                    setDepartment={setDepartment}
                    status={status}
                    setStatus={setStatus}
                    departments={departmentOptions}
                  />

                  {/* ✅ Active chips */}
                  <div className="mt-5">
                    <div className="text-xs font-semibold text-[#8a7357] dark:text-slate-300">
                      ตัวกรองที่ใช้อยู่
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {activeFilterChips.length === 0 ? (
                        <Pill label="ไม่มีตัวกรองเพิ่มเติม (แสดงทั้งหมดตามสิทธิ์)" />
                      ) : (
                        <>
                          {activeFilterChips.map((c) => (
                            <Tag
                              key={c.key}
                              label={c.label}
                              tone={c.tone ?? "neutral"}
                              onRemove={c.onClear}
                            />
                          ))}
                          <Pill
                            label="ล้างทั้งหมด"
                            tone="neutral"
                            onClick={clearAllFilters}
                          />
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* TABLE */}
            <section
              className={[sectionCardClass, "warp-in"].join(" ")}
              style={delay(380)}
            >
              <div className="idoc-docs-sectionHead px-6 pt-6 pb-4 border-b">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="idoc-docs-h2 text-lg font-extrabold">
                      {activeTab === "latest"
                        ? "ผลลัพธ์: เอกสารล่าสุด"
                        : activeTab === "fix"
                          ? "ผลลัพธ์: เอกสารที่ต้องแก้ไข"
                          : "ผลลัพธ์: เอกสารทั้งหมด"}
                    </h2>
                    <p className="idoc-docs-p mt-1 text-xs font-medium">
                      แสดง{" "}
                      <span className="idoc-docs-subStrong font-extrabold">
                        {rowsToShow.length.toLocaleString()}
                      </span>{" "}
                      รายการ ตามตัวกรองปัจจุบัน
                    </p>
                  </div>

                  <div className="hidden sm:block idoc-docs-kicker text-xs font-bold uppercase tracking-widest">
                    Data table
                  </div>
                </div>
              </div>

              {useMobileLayout ? (
                <div className="px-3 py-4 w-full min-w-0">
                  <div className="w-full min-w-0">
                    {mounted ? (
                      <DocumentTable
                        rows={rowsToShow}
                        columns={mobileColumns as any}
                        pageSize={pageSize}
                        setPageSize={setPageSize}
                      />
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="px-4 py-5 lg:px-6 lg:py-6 w-full min-w-0">
                  <div className="w-full min-w-0" style={{ height: 640 }}>
                    <DocumentTable
                      rows={rowsToShow}
                      columns={columns as any}
                      pageSize={pageSize}
                      setPageSize={setPageSize}
                    />
                  </div>
                </div>
              )}
            </section>
          </section>
        </div>
      </div>
    </div>
  );
}
