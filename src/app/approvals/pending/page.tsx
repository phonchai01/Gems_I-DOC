// src/app/approvals/pending/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";

import { authFetch } from "@/lib/authFetch";
import { API_CONFIG } from "@/api_config";
import { DepartmentBadge } from "../../components/department/DepartmentBadge";

/* =========================
   Types (จาก API)
========================= */
type ApiDocument = {
  documentId: number;
  title: string;
  description?: string | null;
  filePath: string;
  fileType?: string | null;
  uploadedBy: number;
  uploadedByUsername?: string | null;
  departmentId: number;
  departmentName?: string | null;
  createdAt?: string | null;
  folderId?: number | null;
  status?: string | null;
};

type Doc = {
  id: number;
  name: string;
  date: string; // dd/mm/yyyy
  createdAt: string | null;

  departmentId: number;
  department: string;

  ownerId: number;
  ownerName: string;

  type: string;
  size: string;

  status: "Pending" | "Approved" | "Rejected" | string;

  filePath: string;
  description: string;
  folderId?: number | null;
};

const TARGET_STATUS = "Pending";

/* =========================
   Helpers
========================= */
function normalizeStatus(v: any): "Pending" | "Approved" | "Rejected" | string {
  const s = String(v ?? "").trim().toLowerCase();
  if (s === "pending") return "Pending";
  if (s === "approved") return "Approved";
  if (s === "rejected") return "Rejected";
  return String(v ?? "Pending");
}

function formatDate(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = String(d.getFullYear());
  return `${dd}/${mm}/${yyyy}`;
}

function parseThaiDate(d: string): Date {
  const [day, month, year] = d.split("/").map(Number);
  return new Date(year, month - 1, day);
}

function parseInputDate(value: string): Date | null {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function getFileUrl(filePath: string) {
  try {
    const origin = new URL(API_CONFIG.Document_API_URL).origin;
    const path = filePath?.startsWith("/") ? filePath : `/${filePath}`;
    return `${origin}${path}`;
  } catch {
    return filePath;
  }
}

async function safeText(res: Response) {
  try {
    return await res.text();
  } catch {
    return "";
  }
}

const TINY_PILL_CLASS = "ap-tiny-pill";

export default function PendingApprovalsPage() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(false);

  // ✅ เก็บว่าเอกสารไหน "กดดาวน์โหลดแล้ว" (เฉพาะหน้า Pending)
  const [downloadedIds, setDownloadedIds] = useState<Set<number>>(new Set());

  // search + filter
  const [search, setSearch] = useState("");
  const [filterDept, setFilterDept] = useState("ทั้งหมด");
  const [filterFileType, setFilterFileType] = useState("ทั้งหมด");
  const [filterOwner, setFilterOwner] = useState("ทั้งหมด");

  // date range
  const [startDate, setStartDate] = useState(""); // yyyy-mm-dd
  const [endDate, setEndDate] = useState(""); // yyyy-mm-dd

  // pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // ✅ ฟีลเหมือน ContactPage
  useEffect(() => {
    try {
      window.scrollTo(0, 0);
    } catch {
      // ignore
    }
  }, []);

  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  /* =========================
     Load from API (แล้วกรอง Pending)
  ========================= */
  useEffect(() => {
    const fetchPendingDocs = async () => {
      try {
        setLoading(true);

        const res = await authFetch(`${API_CONFIG.Document_API_URL}`);
        if (!res.ok) {
          console.error("❌ load documents failed:", res.status, await safeText(res));
          await Swal.fire("โหลดไม่สำเร็จ", `โหลดเอกสารไม่สำเร็จ (${res.status})`, "error");
          setDocs([]);
          return;
        }

        const data = (await res.json().catch(() => [])) as ApiDocument[];
        const list = Array.isArray(data) ? data : [];

        const rows: Doc[] = list
          .map((d) => {
            const status = normalizeStatus(d.status);
            return {
              id: Number(d.documentId),
              name: String(d.title ?? "Untitled"),
              date: formatDate(d.createdAt),
              createdAt: d.createdAt ?? null,

              departmentId: Number(d.departmentId ?? 0),
              department: String(d.departmentName ?? "-"),

              ownerId: Number(d.uploadedBy ?? 0),
              ownerName: String(d.uploadedByUsername ?? "-"),

              type: String(d.fileType ?? "-"),
              size: "-",

              status,
              filePath: String(d.filePath ?? ""),
              description: String(d.description ?? "-"),
              folderId: d.folderId ?? null,
            };
          })
          .filter((x) => normalizeStatus(x.status) === TARGET_STATUS);

        setDocs(rows);
        setPage(1);
        setDownloadedIds(new Set()); // รีเซ็ตการดาวน์โหลดเมื่อโหลดใหม่
      } catch (e) {
        console.error("❌ fetchPendingDocs error:", e);
        await Swal.fire("ผิดพลาด", "เกิดข้อผิดพลาดระหว่างโหลดเอกสาร", "error");
        setDocs([]);
      } finally {
        setLoading(false);
      }
    };

    fetchPendingDocs();
  }, []);

  // reset หน้าเมื่อ filter/search/date เปลี่ยน
  useEffect(() => {
    setPage(1);
  }, [search, filterDept, filterFileType, filterOwner, startDate, endDate]);

  // options สำหรับ dropdown
  const departmentOptions = useMemo(
    () => Array.from(new Set(docs.map((d) => d.department))).filter(Boolean),
    [docs]
  );
  const fileTypeOptions = useMemo(
    () => Array.from(new Set(docs.map((d) => d.type))).filter(Boolean),
    [docs]
  );
  const ownerOptions = useMemo(
    () => Array.from(new Set(docs.map((d) => d.ownerName))).filter(Boolean),
    [docs]
  );

  const searchLower = search.toLowerCase();
  const startDateObj = parseInputDate(startDate);
  const endDateObj = parseInputDate(endDate);

  const filteredDocs = useMemo(() => {
    return docs
      .filter((d) => d.name.toLowerCase().includes(searchLower))
      .filter((d) => (filterDept === "ทั้งหมด" ? true : d.department === filterDept))
      .filter((d) => (filterFileType === "ทั้งหมด" ? true : d.type === filterFileType))
      .filter((d) => (filterOwner === "ทั้งหมด" ? true : d.ownerName === filterOwner))
      .filter((d) => {
        if (!startDateObj && !endDateObj) return true;
        if (!d.date) return true;
        const docDate = parseThaiDate(d.date);
        if (startDateObj && docDate < startDateObj) return false;
        if (endDateObj && docDate > endDateObj) return false;
        return true;
      });
  }, [docs, searchLower, filterDept, filterFileType, filterOwner, startDateObj, endDateObj]);

  // pagination
  const total = filteredDocs.length;
  const totalPages = Math.max(1, Math.ceil((total || 1) / pageSize));
  const safePage = Math.min(page, totalPages);

  const startIndex = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = total === 0 ? 0 : Math.min(total, safePage * pageSize);

  const visibleDocs = filteredDocs.slice((safePage - 1) * pageSize, safePage * pageSize);

  /* =========================
     Actions
  ========================= */

  // Download: เมื่อกดดาวน์โหลดแล้ว "ปลดล็อก" ปุ่ม Approve/Reject
  const handleDownload = (doc: Doc) => {
    setDownloadedIds((prev) => {
      const next = new Set(prev);
      next.add(doc.id);
      return next;
    });

    const url = getFileUrl(doc.filePath);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  // เปลี่ยนสถานะเฉพาะ Pending -> Approved/Rejected เท่านั้น (Manager flow)
  const updateStatus = async (doc: Doc, newStatus: "Approved" | "Rejected") => {
    if (!downloadedIds.has(doc.id)) {
      await Swal.fire("ยังไม่ดาวน์โหลด", "กรุณาดาวน์โหลดเอกสารก่อนจึงจะอนุมัติ/ปฏิเสธได้", "warning");
      return;
    }

    const confirm = await Swal.fire({
      icon: newStatus === "Approved" ? "question" : "warning",
      title: newStatus === "Approved" ? "ยืนยันอนุมัติ?" : "ยืนยันปฏิเสธ?",
      text: doc.name,
      showCancelButton: true,
      confirmButtonText: newStatus === "Approved" ? "อนุมัติ" : "ปฏิเสธ",
      cancelButtonText: "ยกเลิก",
      reverseButtons: true,
    });

    if (!confirm.isConfirmed) return;

    try {
      Swal.fire({
        title: "กำลังอัปเดตสถานะ...",
        allowOutsideClick: false,
        allowEscapeKey: false,
        didOpen: () => Swal.showLoading(),
      });

      const res = await authFetch(`${API_CONFIG.Document_API_URL}${doc.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      Swal.close();

      if (res.status === 401) return Swal.fire("Session หมดอายุ", "กรุณาเข้าสู่ระบบใหม่", "warning");
      if (res.status === 403) return Swal.fire("ไม่มีสิทธิ์", "คุณไม่มีสิทธิ์อนุมัติเอกสาร", "warning");
      if (res.status === 404) return Swal.fire("ไม่พบเอกสาร", "เอกสารถูกลบหรือไม่อยู่ในระบบ", "info");

      if (!res.ok) {
        console.error("❌ update status failed:", res.status, await safeText(res));
        return Swal.fire("อัปเดตไม่สำเร็จ", `เปลี่ยนสถานะไม่สำเร็จ (${res.status})`, "error");
      }

      // หน้านี้คือ Pending: เมื่อเปลี่ยนเป็น Approved/Rejected ให้หายไปจาก list
      setDocs((prev) => prev.filter((x) => x.id !== doc.id));
      setDownloadedIds((prev) => {
        const next = new Set(prev);
        next.delete(doc.id);
        return next;
      });

      await Swal.fire({
        icon: "success",
        title: "อัปเดตแล้ว",
        text: `เปลี่ยนเป็น ${newStatus} เรียบร้อย`,
        timer: 900,
        showConfirmButton: false,
      });
    } catch (e) {
      console.error(e);
      Swal.close();
      await Swal.fire("ผิดพลาด", "เกิดข้อผิดพลาดระหว่างเปลี่ยนสถานะ", "error");
    }
  };

  const pageTitle = "เอกสารที่รออนุมัติ";
  const subtitle = "(Approvals / Pending)";
  const badgeText = loading ? "กำลังโหลด..." : `รวมทั้งหมด ${filteredDocs.length} รายการ`;

  return (
    <div className="relative min-h-screen w-full px-4 sm:px-8 py-6 sm:py-10 outline-none overflow-hidden print:bg-white print:p-0">
      {/* ✅ Background เต็มจอ (ใช้ token ผ่าน .page-bg ใน globals.css) */}
      <div className="page-bg fixed inset-0 -z-10 pointer-events-none" />

      <main className="relative z-10 mx-auto flex w-full max-w-[1700px] flex-col gap-10">
        <div
          className={["ap-main-card w-full", "warp-in"].join(" ")}
          style={delay(0)}
        >
          {/* HEADER */}
          <header
            className={["ap-header idoc-header-gradient", "px-6 py-5 sm:py-6", "warp-in"].join(" ")}
            style={delay(80)}
          >
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3 group">
                <div
                  className={[
                    "ap-header-icon",
                    "h-10 w-10 rounded-2xl",
                    "flex items-center justify-center",
                    "transition-transform duration-200 transform-gpu",
                    "group-hover:scale-[1.06]",
                  ].join(" ")}
                >
                  <span className="text-xl sm:text-2xl">⏳</span>
                </div>

                <div className="transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                    {pageTitle}{" "}
                    <span className="ap-header-subtitle block sm:inline text-xs sm:text-[13px] font-semibold sm:ml-2">
                      {subtitle}
                    </span>
                  </h1>
                  <p className="ap-header-subtitle text-xs sm:text-[13px] font-semibold">
                    ต้องกดดาวน์โหลดก่อน ถึงจะกด Approve / Reject ได้
                  </p>
                </div>
              </div>

              <span className="ap-header-badge inline-flex items-center rounded-full px-4 py-2 text-xs sm:text-[13px] font-semibold shadow-sm">
                {badgeText}
              </span>
            </div>

            <div className="mt-5 ap-header-divider-line" />
          </header>

          {/* CONTENT */}
          <section className="ap-content p-6 sm:p-10 space-y-6">
            {/* =========================================================
               ✅ FILTER — Mobile แยกการ์ด / Desktop ก้อนเดียว
            ========================================================= */}
            <section className="space-y-4 warp-in" style={delay(160)}>
              {/* ✅ MOBILE */}
              <div className="sm:hidden space-y-3">
                {/* Card 1: search + total */}
                <div className="ap-panel ap-panel--radius-md">
                  <div className="ap-accent-strip" />
                  <div className="ap-panel-glow" />

                  <div className="p-3 space-y-2">
                    <input
                      type="text"
                      placeholder="ค้นหาตามชื่อเอกสาร..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="ap-input ap-input--md"
                    />

                    <div className="flex justify-between items-center gap-2">
                      <span className="text-[11px] font-extrabold opacity-80" style={{ color: "var(--ap-text-muted)" }}>
                        * Download ก่อนถึงปลดล็อก
                      </span>

                      <div className="px-4 py-2 rounded-full font-semibold text-[13px] ap-tiny-pill">
                        รวม: <b>{loading ? "..." : filteredDocs.length}</b>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card 2: dropdowns */}
                <div className="ap-panel ap-panel--radius-md">
                  <div className="ap-accent-strip" />
                  <div className="ap-panel-glow" />

                  <div className="p-3 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        className="ap-select ap-select--sm"
                        value={filterDept}
                        onChange={(e) => setFilterDept(e.target.value)}
                      >
                        <option value="ทั้งหมด">แผนก: ทั้งหมด</option>
                        {departmentOptions.map((d) => (
                          <option key={d} value={d}>
                            แผนก: {d}
                          </option>
                        ))}
                      </select>

                      <select
                        className="ap-select ap-select--sm"
                        value={filterFileType}
                        onChange={(e) => setFilterFileType(e.target.value)}
                      >
                        <option value="ทั้งหมด">ประเภท: ทั้งหมด</option>
                        {fileTypeOptions.map((t) => (
                          <option key={t} value={t}>
                            ประเภท: {String(t).toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </div>

                    <select
                      className="ap-select ap-select--sm"
                      value={filterOwner}
                      onChange={(e) => setFilterOwner(e.target.value)}
                    >
                      <option value="ทั้งหมด">ผู้ส่ง: ทั้งหมด</option>
                      {ownerOptions.map((o) => (
                        <option key={o} value={o}>
                          ผู้ส่ง: {o}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Card 3: date range */}
                <div className="ap-panel ap-panel--radius-md">
                  <div className="ap-accent-strip" />
                  <div className="ap-panel-glow" />

                  <div className="p-3 space-y-2">
                    <div className="text-[12px] font-extrabold opacity-75" style={{ color: "var(--ap-text-muted)" }}>
                      ช่วงวันที่
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="ap-date-chip rounded-xl px-3 py-2">
                        <input
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="w-full bg-transparent outline-none text-[12px] font-semibold"
                        />
                      </div>

                      <div className="ap-date-chip rounded-xl px-3 py-2">
                        <input
                          type="date"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          className="w-full bg-transparent outline-none text-[12px] font-semibold"
                        />
                      </div>
                    </div>

                    {(startDate || endDate) && (
                      <button
                        type="button"
                        onClick={() => {
                          setStartDate("");
                          setEndDate("");
                        }}
                        className="ap-btn w-full px-4 py-2 rounded-full text-[12px]"
                      >
                        ล้างช่วงวันที่
                      </button>
                    )}

                    <div className="text-[10px] opacity-65 font-semibold" style={{ color: "var(--ap-text-muted)" }}>
                      * ตัวกรองจะรีเซ็ตหน้าเป็นหน้าแรกอัตโนมัติ
                    </div>
                  </div>
                </div>
              </div>

              {/* ✅ DESKTOP */}
              <div className="hidden sm:block">
                <section className="ap-panel ap-panel--radius-lg p-4 group relative">
                  <div className="ap-accent-strip" />
                  <div className="ap-panel-glow" />

                  <div className="space-y-3">
                    <div className="grid grid-cols-12 gap-3 items-center">
                      <div className="col-span-12 lg:col-span-4">
                        <input
                          type="text"
                          placeholder="ค้นหาตามชื่อเอกสาร..."
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          className="ap-input ap-input--lg"
                        />
                      </div>

                      <div className="col-span-6 lg:col-span-2">
                        <select
                          className="ap-select ap-select--lg"
                          value={filterDept}
                          onChange={(e) => setFilterDept(e.target.value)}
                        >
                          <option value="ทั้งหมด">แผนก: ทั้งหมด</option>
                          {departmentOptions.map((d) => (
                            <option key={d} value={d}>
                              แผนก: {d}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-span-6 lg:col-span-2">
                        <select
                          className="ap-select ap-select--lg"
                          value={filterFileType}
                          onChange={(e) => setFilterFileType(e.target.value)}
                        >
                          <option value="ทั้งหมด">ประเภท: ทั้งหมด</option>
                          {fileTypeOptions.map((t) => (
                            <option key={t} value={t}>
                              ประเภท: {String(t).toUpperCase()}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-span-12 lg:col-span-2">
                        <select
                          className="ap-select ap-select--lg"
                          value={filterOwner}
                          onChange={(e) => setFilterOwner(e.target.value)}
                        >
                          <option value="ทั้งหมด">ผู้ส่ง: ทั้งหมด</option>
                          {ownerOptions.map((o) => (
                            <option key={o} value={o}>
                              ผู้ส่ง: {o}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-span-12 lg:col-span-2 flex justify-end">
                        <div className="px-4 py-2 rounded-full ap-tiny-pill text-[13px]">
                          รวม: <b>{loading ? "..." : filteredDocs.length}</b> รายการ
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-sm" style={{ color: "var(--ap-text-muted)" }}>
                      <span className="opacity-80 font-semibold">ช่วงวันที่:</span>

                      <div className="flex items-center gap-2">
                        <div className="ap-date-chip">
                          <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="bg-transparent outline-none text-sm font-semibold"
                          />
                        </div>

                        <span className="font-semibold opacity-80">ถึง</span>

                        <div className="ap-date-chip">
                          <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="bg-transparent outline-none text-sm font-semibold"
                          />
                        </div>
                      </div>

                      {(startDate || endDate) && (
                        <button
                          type="button"
                          onClick={() => {
                            setStartDate("");
                            setEndDate("");
                          }}
                          className="ap-btn ml-auto px-4 py-2 rounded-full text-[14px]"
                        >
                          ล้างช่วงวันที่
                        </button>
                      )}
                    </div>
                  </div>
                </section>
              </div>
            </section>

            {/* =========================================================
               ✅ TABLE — Desktop table + Mobile cards
            ========================================================= */}
            <section className="ap-panel ap-panel--radius-lg group relative warp-in" style={delay(240)}>
              <div className="ap-accent-strip" />
              <div className="ap-panel-glow" />

              <div className="p-5 sm:p-6 border-b" style={{ borderColor: "var(--ap-panel-border)" }}>
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <h2 className="text-base sm:text-lg font-extrabold" style={{ color: "var(--ap-text-strong)" }}>
                    รายการเอกสารที่รอการอนุมัติ
                  </h2>

                  <div className="text-xs sm:text-[13px] font-semibold" style={{ color: "var(--ap-text-muted)" }}>
                    {total === 0 ? "0 รายการ" : `${startIndex}–${endIndex} of ${total}`}
                  </div>
                </div>
              </div>

              {/* ✅ Desktop: table */}
              <div className="hidden sm:block">
                <div className="table-scroll overflow-x-auto touch-pan-x">
                  <table className="min-w-[1200px] w-full text-sm">
                    <thead className="ap-thead">
                      <tr>
                        <th className="py-3 px-4 text-left font-extrabold">ชื่อเอกสาร</th>
                        <th className="py-3 px-4 text-left font-extrabold">ประเภทไฟล์</th>
                        <th className="py-3 px-4 text-left font-extrabold">แผนก</th>
                        <th className="py-3 px-4 text-left font-extrabold">ผู้ส่ง</th>
                        <th className="py-3 px-4 text-left font-extrabold">วันที่</th>
                        <th className="py-3 px-4 text-left font-extrabold">สถานะ</th>
                        <th className="py-3 px-4 text-right font-extrabold">การจัดการ</th>
                      </tr>
                    </thead>

                    <tbody>
                      {visibleDocs.map((doc, idx) => {
                        const unlocked = downloadedIds.has(doc.id);

                        return (
                          <tr
                            key={doc.id}
                            className={[
                              "ap-row",
                              idx % 2 === 1 ? "ap-row--zebra" : "",
                            ].join(" ")}
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-[16px]">📄</span>
                                <span className="font-semibold truncate" style={{ color: "var(--ap-text-strong)" }}>
                                  {doc.name}
                                </span>

                                {unlocked ? (
                                  <span className="ap-chip ap-chip--ok ml-2">✓ downloaded</span>
                                ) : (
                                  <span className="ap-chip ap-chip--lock ml-2">🔒 download first</span>
                                )}
                              </div>

                              {doc.description && doc.description !== "-" ? (
                                <div className="text-xs opacity-80 mt-1 truncate" style={{ color: "var(--ap-text-muted)" }}>
                                  {doc.description}
                                </div>
                              ) : null}
                            </td>

                            <td className="py-3 px-4 uppercase font-semibold" style={{ color: "var(--ap-text-muted)" }}>
                              {doc.type}
                            </td>

                            <td className="py-3 px-4">
                              <DepartmentBadge deptName={doc.department || "-"} />
                            </td>

                            <td className="py-3 px-4 font-semibold" style={{ color: "var(--ap-text-muted)" }}>
                              {doc.ownerName}
                            </td>

                            <td className="py-3 px-4 font-semibold whitespace-nowrap" style={{ color: "var(--ap-text-muted)" }}>
                              {doc.date || "-"}
                            </td>

                            <td className="py-3 px-4">
                              <span className="ap-status-pill">
                                <span className="ap-dot" />
                                Pending
                              </span>
                            </td>

                            <td className="py-3 px-4 text-right">
                              <div className="flex justify-end items-center gap-2 flex-wrap">
                                <button
                                  onClick={() => handleDownload(doc)}
                                  className="ap-btn ap-btn--download px-3 py-2 text-xs sm:text-[13px]"
                                  title="ดาวน์โหลดเอกสาร (ต้องดาวน์โหลดก่อนจึงจะอนุมัติ/ปฏิเสธได้)"
                                  type="button"
                                >
                                  ดาวน์โหลด
                                </button>

                                <button
                                  onClick={() => updateStatus(doc, "Approved")}
                                  disabled={!unlocked}
                                  className={[
                                    "ap-btn ap-btn--approve px-3 py-2 text-xs sm:text-[13px]",
                                    !unlocked ? "ap-btn--disabled" : "",
                                  ].join(" ")}
                                  title={unlocked ? "อนุมัติ" : "ต้องดาวน์โหลดก่อน"}
                                  type="button"
                                >
                                  Approve
                                </button>

                                <button
                                  onClick={() => updateStatus(doc, "Rejected")}
                                  disabled={!unlocked}
                                  className={[
                                    "ap-btn ap-btn--reject px-3 py-2 text-xs sm:text-[13px]",
                                    !unlocked ? "ap-btn--disabled" : "",
                                  ].join(" ")}
                                  title={unlocked ? "ปฏิเสธ" : "ต้องดาวน์โหลดก่อน"}
                                  type="button"
                                >
                                  Reject
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}

                      {visibleDocs.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-10 text-center" style={{ color: "var(--ap-text-muted)" }}>
                            {loading ? "กำลังโหลด..." : "ไม่พบเอกสารที่ตรงกับเงื่อนไข"}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* ✅ Mobile: compact cards */}
              <div className="sm:hidden p-3 space-y-2">
                {!loading && visibleDocs.length === 0 && (
                  <div className="py-10 text-center text-sm" style={{ color: "var(--ap-text-muted)" }}>
                    ไม่พบเอกสารที่ตรงกับเงื่อนไข
                  </div>
                )}

                {loading && (
                  <div className="py-10 text-center text-sm" style={{ color: "var(--ap-text-muted)" }}>
                    กำลังโหลดข้อมูล...
                  </div>
                )}

                {!loading &&
                  visibleDocs.map((doc) => {
                    const unlocked = downloadedIds.has(doc.id);
                    const dateOnly = doc.createdAt
                      ? new Date(doc.createdAt).toLocaleDateString("th-TH")
                      : doc.date || "-";

                    return (
                      <div key={doc.id} className="ap-panel ap-panel--radius-md">
                        <div className="ap-accent-strip" />
                        <div className="p-3">
                          <div className="flex items-start gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="font-extrabold text-[13px] truncate" style={{ color: "var(--ap-text-strong)" }}>
                                {doc.name || "-"}
                              </div>

                              {doc.description && doc.description !== "-" ? (
                                <div className="mt-1 text-[11px] opacity-80 truncate" style={{ color: "var(--ap-text-muted)" }}>
                                  {doc.description}
                                </div>
                              ) : null}

                              <div className="mt-2 flex items-center gap-2 min-w-0">
                                <div className="text-[12px] font-bold truncate min-w-0" style={{ color: "var(--ap-text-strong)" }}>
                                  {doc.ownerName || "-"}
                                </div>

                                <div className="ml-auto flex items-center gap-1 shrink-0">
                                  {!!doc.department && doc.department !== "-" && (
                                    <span className={TINY_PILL_CLASS}>{doc.department}</span>
                                  )}
                                  <span className={TINY_PILL_CLASS}>
                                    {String(doc.type || "-").toUpperCase()}
                                  </span>
                                </div>
                              </div>

                              <div className="mt-2 flex items-center justify-between gap-2">
                                <span className="ap-status-pill text-[11px] px-3 py-1">
                                  <span className="ap-dot" />
                                  Pending
                                </span>

                                <div className="text-[11px] font-semibold whitespace-nowrap" style={{ color: "var(--ap-text-muted)" }}>
                                  {dateOnly}
                                </div>
                              </div>

                              <div className="mt-2">
                                {unlocked ? (
                                  <div className="ap-chip ap-chip--ok">✓ downloaded (ปลดล็อกแล้ว)</div>
                                ) : (
                                  <div className="ap-chip ap-chip--lock">🔒 ต้องดาวน์โหลดก่อน</div>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 grid grid-cols-3 gap-2">
                            <button
                              onClick={() => handleDownload(doc)}
                              className="ap-btn ap-btn--download px-3 py-2 text-[12px]"
                              type="button"
                            >
                              Download
                            </button>

                            <button
                              onClick={() => updateStatus(doc, "Approved")}
                              disabled={!unlocked}
                              className={[
                                "ap-btn ap-btn--approve px-3 py-2 text-[12px]",
                                !unlocked ? "ap-btn--disabled" : "",
                              ].join(" ")}
                              type="button"
                              title={unlocked ? "อนุมัติ" : "ต้องดาวน์โหลดก่อน"}
                            >
                              Approve
                            </button>

                            <button
                              onClick={() => updateStatus(doc, "Rejected")}
                              disabled={!unlocked}
                              className={[
                                "ap-btn ap-btn--reject px-3 py-2 text-[12px]",
                                !unlocked ? "ap-btn--disabled" : "",
                              ].join(" ")}
                              type="button"
                              title={unlocked ? "ปฏิเสธ" : "ต้องดาวน์โหลดก่อน"}
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>

              {/* PAGINATION */}
              <div className="ap-pagination flex items-center justify-end gap-4 px-5 py-4 text-xs sm:text-[13px]">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">Rows per page:</span>
                  <select
                    className="ap-page-size-select"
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

                <div className="flex items-center gap-2">
                  <button
                    className="ap-nav-btn disabled:opacity-40"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={safePage <= 1}
                    title="ก่อนหน้า"
                    type="button"
                  >
                    {"<"}
                  </button>
                  <button
                    className="ap-nav-btn disabled:opacity-40"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safePage >= totalPages}
                    title="ถัดไป"
                    type="button"
                  >
                    {">"}
                  </button>
                </div>
              </div>
            </section>

            {/* Footer */}
            <footer className="text-center pt-2 opacity-80 warp-in" style={delay(520)}>
              <p className="ap-footer-text text-xs font-bold uppercase tracking-[0.22em]">
                GEMs Integrate Solutions Co., Ltd.
              </p>
            </footer>
          </section>
        </div>
      </main>
    </div>
  );
}
