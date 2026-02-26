// src/app/approvals/rejected/page.tsx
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

const TARGET_STATUS = "Rejected";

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

/** dd/mm/yyyy -> Date */
function parseThaiDate(d: string): Date {
  const [day, month, year] = d.split("/").map(Number);
  return new Date(year, month - 1, day);
}

/** yyyy-mm-dd -> Date (หรือ null) */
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

export default function RejectedApprovalsPage() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(false);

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
  const [pageSize, setPageSize] = useState(5);

  // ✅ ฟีลเหมือนหน้าอื่น ๆ
  useEffect(() => {
    try {
      window.scrollTo(0, 0);
    } catch {
      // ignore
    }
  }, []);

  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  // โหลดเอกสารจาก API แล้วกรอง Rejected
  useEffect(() => {
    const fetchRejectedDocs = async () => {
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
          .filter((d) => normalizeStatus(d.status) === TARGET_STATUS);

        setDocs(rows);
        setPage(1);
      } catch (e) {
        console.error("❌ fetchRejectedDocs error:", e);
        await Swal.fire("ผิดพลาด", "เกิดข้อผิดพลาดระหว่างโหลดเอกสาร", "error");
        setDocs([]);
      } finally {
        setLoading(false);
      }
    };

    fetchRejectedDocs();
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

  // apply filter + ช่วงวันที่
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

  // pagination จาก filteredDocs
  const total = filteredDocs.length;
  const totalPages = Math.max(1, Math.ceil((total || 1) / pageSize));
  const safePage = Math.min(page, totalPages);

  const startIndex = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = total === 0 ? 0 : Math.min(total, safePage * pageSize);

  const visibleDocs = filteredDocs.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleDownload = (doc: Doc) => {
    const url = getFileUrl(doc.filePath);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const pageTitle = "เอกสารที่ถูกปฏิเสธ";
  const subtitle = "(Approvals / Rejected)";
  const badgeText = loading ? "กำลังโหลด..." : `รวมทั้งหมด ${filteredDocs.length} รายการ`;

  return (
    <div className="ap-rejected-scope relative min-h-screen w-full px-4 sm:px-8 py-6 sm:py-10 outline-none overflow-hidden print:bg-white print:p-0">
      {/* ✅ Background เต็มจอ (token-based + Dark-ready) */}
      <div className="page-bg fixed inset-0 -z-10 pointer-events-none" />

      <main className="relative z-10 mx-auto flex w-full max-w-[1700px] flex-col gap-10">
        <div className="main-card ap-main-card warp-in" style={delay(0)}>
          {/* HEADER */}
          <header
            className="ap-header idoc-header-gradient px-6 py-5 sm:py-6 warp-in"
            style={delay(80)}
          >
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3 group">
                <div
                  className={[
                    "ap-header-icon h-10 w-10 rounded-2xl",
                    "flex items-center justify-center",
                    "transition-transform duration-200 transform-gpu group-hover:scale-[1.06]",
                  ].join(" ")}
                >
                  <span className="text-xl sm:text-2xl">⛔</span>
                </div>

                <div className="transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                    {pageTitle}{" "}
                    <span className="block sm:inline text-xs sm:text-[13px] font-semibold ap-header-subtitle sm:ml-2">
                      {subtitle}
                    </span>
                  </h1>
                  <p className="text-xs sm:text-[13px] ap-header-subtitle font-semibold">
                    รายการ Rejected (ดาวน์โหลดได้ / ไม่ให้แก้ไข-ลบ)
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
               ✅ FILTER BAR
            ========================================================= */}
            <section className="space-y-4" style={delay(160) as any}>
              {/* ✅ MOBILE */}
              <div className="sm:hidden space-y-3 warp-in">
                {/* Card 1: search + total */}
                <div className="ap-panel ap-panel--radius-md warp-in">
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
                    <div className="flex justify-end">
                      <div className="ap-total-chip text-[13px]">
                        รวม: <b>{loading ? "..." : filteredDocs.length}</b> รายการ
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card 2: dropdowns */}
                <div className="ap-panel ap-panel--radius-md warp-in">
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
                <div className="ap-panel ap-panel--radius-md warp-in">
                  <div className="ap-accent-strip" />
                  <div className="ap-panel-glow" />
                  <div className="p-3 space-y-2">
                    <div className="text-[12px] font-extrabold text-[color:var(--idoc-text-2)] opacity-80">
                      ช่วงวันที่
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="ap-date-chip">
                        <input
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="w-full bg-transparent outline-none text-[12px] font-semibold text-[color:var(--idoc-text)]"
                        />
                      </div>

                      <div className="ap-date-chip">
                        <input
                          type="date"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          className="w-full bg-transparent outline-none text-[12px] font-semibold text-[color:var(--idoc-text)]"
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
                        className="ap-btn ap-btn--download w-full px-4 py-2"
                      >
                        ล้างช่วงวันที่
                      </button>
                    )}

                    <div className="text-[10px] text-[color:var(--idoc-muted)] font-semibold">
                      * ตัวกรองจะรีเซ็ตหน้าเป็นหน้าแรกอัตโนมัติ
                    </div>
                  </div>
                </div>
              </div>

              {/* ✅ DESKTOP */}
              <div className="hidden sm:block warp-in">
                <section className="ap-panel ap-panel--radius-lg p-4">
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
                        <div className="ap-total-chip text-[13px]">
                          รวม: <b>{loading ? "..." : filteredDocs.length}</b> รายการ
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-sm text-[color:var(--idoc-text-2)]">
                      <span className="opacity-80 font-semibold">ช่วงวันที่:</span>

                      <div className="flex items-center gap-2">
                        <div className="ap-date-chip">
                          <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="bg-transparent outline-none text-sm font-semibold text-[color:var(--idoc-text)]"
                          />
                        </div>

                        <span className="font-semibold opacity-80">ถึง</span>

                        <div className="ap-date-chip">
                          <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="bg-transparent outline-none text-sm font-semibold text-[color:var(--idoc-text)]"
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
                          className="ap-btn ap-btn--download ml-auto px-4 py-2"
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
            <section className="ap-panel ap-panel--radius-lg warp-in" style={delay(240)}>
              <div className="ap-accent-strip" />
              <div className="ap-panel-glow" />

              <div className="p-5 sm:p-6 border-b border-[color:var(--ap-panel-border)] bg-[color:var(--ap-panel-bg)]">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <h2 className="text-base sm:text-lg font-extrabold text-[color:var(--idoc-text)]">
                    รายการเอกสารที่ถูกปฏิเสธ
                  </h2>

                  <div className="text-xs sm:text-[13px] text-[color:var(--idoc-text-2)] font-semibold">
                    {total === 0 ? "0 รายการ" : `${startIndex}–${endIndex} of ${total}`}
                  </div>
                </div>
              </div>

              {/* ✅ Desktop: table */}
              <div className="hidden sm:block">
                <div className="table-scroll overflow-x-auto touch-pan-x">
                  <table className="min-w-[1100px] w-full text-sm">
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
                      {visibleDocs.map((doc, idx) => (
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
                              <span className="font-semibold text-[color:var(--idoc-text)] truncate">
                                {doc.name}
                              </span>
                            </div>
                            {doc.description && doc.description !== "-" ? (
                              <div className="text-xs text-[color:var(--idoc-muted)] mt-1 truncate">
                                {doc.description}
                              </div>
                            ) : null}
                          </td>

                          <td className="py-3 px-4 uppercase font-semibold text-[color:var(--idoc-text-2)]">
                            {doc.type}
                          </td>

                          <td className="py-3 px-4">
                            <DepartmentBadge deptName={doc.department || "-"} />
                          </td>

                          <td className="py-3 px-4 text-[color:var(--idoc-text-2)] font-semibold">
                            {doc.ownerName}
                          </td>

                          <td className="py-3 px-4 text-[color:var(--idoc-text-2)] font-semibold whitespace-nowrap">
                            {doc.date || "-"}
                          </td>

                          <td className="py-3 px-4">
                            <span className="ap-status-pill">
                              <span className="ap-dot" />
                              {normalizeStatus(doc.status)}
                            </span>
                          </td>

                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => handleDownload(doc)}
                              className="ap-btn ap-btn--download px-3 py-2 text-xs sm:text-[13px]"
                              title="ดาวน์โหลดเอกสาร"
                              type="button"
                            >
                              ดาวน์โหลด
                            </button>
                          </td>
                        </tr>
                      ))}

                      {visibleDocs.length === 0 && (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-10 text-center text-[color:var(--idoc-muted)]"
                          >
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
                  <div className="py-10 text-center text-[color:var(--idoc-muted)] text-sm">
                    ไม่พบเอกสารที่ตรงกับเงื่อนไข
                  </div>
                )}

                {loading && (
                  <div className="py-10 text-center text-[color:var(--idoc-muted)] text-sm">
                    กำลังโหลดข้อมูล...
                  </div>
                )}

                {!loading &&
                  visibleDocs.map((doc) => {
                    const dateOnly = doc.createdAt
                      ? new Date(doc.createdAt).toLocaleDateString("th-TH")
                      : doc.date || "-";

                    return (
                      <div key={doc.id} className="idoc-card rounded-2xl p-3">
                        <div className="font-extrabold text-[13px] text-[color:var(--idoc-text)] truncate">
                          {doc.name || "-"}
                        </div>

                        <div className="mt-1 flex items-center gap-2 min-w-0">
                          <div className="text-[12px] font-bold text-[color:var(--idoc-text)] truncate min-w-0">
                            {doc.ownerName || "-"}
                          </div>

                          <div className="ml-auto flex items-center gap-1 shrink-0">
                            {!!doc.department && doc.department !== "-" && (
                              <span className="ap-tiny-pill">{doc.department}</span>
                            )}
                            <span className="ap-tiny-pill">
                              {String(doc.type || "-").toUpperCase()}
                            </span>
                          </div>
                        </div>

                        {doc.description && doc.description !== "-" ? (
                          <div className="mt-1 text-[11px] text-[color:var(--idoc-muted)] truncate">
                            {doc.description}
                          </div>
                        ) : null}

                        <div className="mt-2 flex items-center justify-between gap-3">
                          <span className="ap-status-pill text-[11px]">
                            <span className="ap-dot" />
                            Rejected
                          </span>

                          <div className="text-[11px] font-semibold text-[color:var(--idoc-text-2)] whitespace-nowrap">
                            {dateOnly}
                          </div>
                        </div>

                        <button
                          onClick={() => handleDownload(doc)}
                          className="ap-btn ap-btn--download mt-2 w-full px-4 py-2 text-[12px]"
                          type="button"
                        >
                          ดาวน์โหลด
                        </button>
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
