"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

/* =========================
   Icons (SVG Components)
   ปรับให้รับ Class สีจาก Parent ได้ดีขึ้น
========================= */
const SearchIcon = ({
  className = "text-[var(--f-text-placeholder)]",
}: {
  className?: string;
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </svg>
);

const CalendarIcon = ({
  className = "text-[var(--f-text-placeholder)]",
}: {
  className?: string;
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
    <line x1="16" x2="16" y1="2" y2="6" />
    <line x1="8" x2="8" y1="2" y2="6" />
    <line x1="3" x2="21" y1="10" y2="10" />
  </svg>
);

const ChevronDown = ({ className = "" }: { className?: string }) => (
  <svg className={`h-4 w-4 ${className}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
  </svg>
);

const ChevronLeft = ({ className = "" }: { className?: string }) => (
  <svg className={`h-4 w-4 ${className}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
  </svg>
);

const ChevronRight = ({ className = "" }: { className?: string }) => (
  <svg className={`h-4 w-4 ${className}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
  </svg>
);

/* =========================
   Props & Helpers
========================= */
interface FilterBarProps {
  quick: string;
  setQuick: (value: string) => void;
  start: string;
  setStart: (value: string) => void;
  end: string;
  setEnd: (value: string) => void;
  search: string;
  setSearch: (value: string) => void;
  department: string;
  setDepartment: (value: string) => void;
  status: string;
  setStatus: (value: string) => void;
  departments: string[];
}

const toInputDate = (d: Date) => {
  const yyyy = d.getFullYear().toString();
  const mm = (d.getMonth() + 1).toString().padStart(2, "0");
  const dd = d.getDate().toString().padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

function parseInputDate(s: string): Date | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const dt = new Date(y, mo, d);
  dt.setHours(0, 0, 0, 0);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
  return dt;
}

function formatDisplayDate(input: string): string {
  const d = parseInputDate(input);
  if (!d) return input || "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function startOfMonth(d: Date) {
  const x = new Date(d.getFullYear(), d.getMonth(), 1);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfMonth(d: Date) {
  const x = new Date(d.getFullYear(), d.getMonth() + 1, 0); // วันสุดท้ายของเดือน
  x.setHours(0, 0, 0, 0);
  return x;
}

function startOfYear(d: Date) {
  const x = new Date(d.getFullYear(), 0, 1);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfYear(d: Date) {
  const x = new Date(d.getFullYear(), 11, 31);
  x.setHours(0, 0, 0, 0);
  return x;
}

function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  x.setHours(0, 0, 0, 0);
  return x;
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function monthTitle(d: Date) {
  const monthsTh = [
    "มกราคม",
    "กุมภาพันธ์",
    "มีนาคม",
    "เมษายน",
    "พฤษภาคม",
    "มิถุนายน",
    "กรกฎาคม",
    "สิงหาคม",
    "กันยายน",
    "ตุลาคม",
    "พฤศจิกายน",
    "ธันวาคม",
  ];
  return `${monthsTh[d.getMonth()]} ${d.getFullYear()}`;
}

/* =========================
   DatePickerField
   Updated to use CSS Variables for Dark Mode
========================= */
function DatePickerField({
  label,
  value,
  onChange,
  placeholder = "เลือกวันที่",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  const selected = useMemo(() => parseInputDate(value), [value]);
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const init = selected ?? new Date();
    init.setHours(0, 0, 0, 0);
    return startOfMonth(init);
  });

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const base = selected ?? new Date();
    base.setHours(0, 0, 0, 0);
    setViewMonth(startOfMonth(base));
  }, [value, selected]);

  const today = useMemo(() => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return t;
  }, []);

  const weekLabels = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];
  const buildGrid = useMemo(() => {
    const first = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
    first.setHours(0, 0, 0, 0);
    const dow = first.getDay();
    const mondayIndex = (dow + 6) % 7;
    const gridStart = addDays(first, -mondayIndex);
    const days: Date[] = [];
    for (let i = 0; i < 42; i++) days.push(addDays(gridStart, i));
    return days;
  }, [viewMonth]);

  const updatePos = () => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const POP_W = 320;
    const POP_H = 420;
    const pad = 8;
    let left = r.left;
    if (left + POP_W > window.innerWidth - pad) left = Math.max(pad, window.innerWidth - POP_W - pad);
    if (left < pad) left = pad;
    let top = r.bottom + 8;
    if (top + POP_H > window.innerHeight - pad) top = Math.max(pad, r.top - 8 - POP_H);
    setPos({ top, left });
  };

  useEffect(() => {
    if (!open) return;
    updatePos();
    const onResize = () => updatePos();
    const onScroll = () => updatePos();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t)) return;
      if (popRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  const onPick = (d: Date) => {
    onChange(toInputDate(d));
    setOpen(false);
  };

  const Popover = (
    <div
      ref={popRef}
      style={{ top: pos.top, left: pos.left, width: 320 }}
      className={[
        "fixed z-[99999] rounded-2xl border p-3",
        "bg-[var(--f-bg-card)] border-[var(--f-border)]",
        "shadow-[var(--f-shadow)]",
        "animate-[fadeIn_140ms_ease-out]",
      ].join(" ")}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}
          className="h-9 w-9 rounded-xl border border-[var(--f-border)] bg-[var(--f-bg-subtle)] text-[var(--f-text-main)] hover:bg-[var(--f-bg-hover)] transition"
        >
          <ChevronLeft />
        </button>

        <div className="text-sm font-semibold text-[var(--f-text-main)]">{monthTitle(viewMonth)}</div>

        <button
          type="button"
          onClick={() => setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}
          className="h-9 w-9 rounded-xl border border-[var(--f-border)] bg-[var(--f-bg-subtle)] text-[var(--f-text-main)] hover:bg-[var(--f-bg-hover)] transition"
        >
          <ChevronRight />
        </button>
      </div>

      {/* Week Header */}
      <div className="mt-3 grid grid-cols-7 gap-1 px-1">
        {weekLabels.map((w) => (
          <div key={w} className="text-center text-[11px] font-semibold text-[var(--f-text-muted)]">
            {w}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="mt-2 grid grid-cols-7 gap-1 px-1">
        {buildGrid.map((d) => {
          const inMonth = d.getMonth() === viewMonth.getMonth();
          const isToday = isSameDay(d, today);
          const isSelected = !!selected && isSameDay(d, selected);

          let colors = "";
          if (isSelected) {
            colors = "bg-[var(--f-accent)] text-[var(--f-accent-fg)] shadow-sm";
          } else if (isToday) {
            colors = "border border-[var(--f-accent)] text-[var(--f-text-main)] bg-[var(--f-bg-subtle)]";
          } else if (inMonth) {
            colors = "text-[var(--f-text-main)] hover:bg-[var(--f-bg-hover)]";
          } else {
            colors = "text-[var(--f-text-muted)] opacity-50 hover:bg-[var(--f-bg-hover)]";
          }

          return (
            <button
              key={d.toISOString()}
              type="button"
              onClick={() => onPick(d)}
              className={`h-9 w-9 rounded-xl text-sm flex items-center justify-center transition select-none ${colors}`}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>

      {/* Footer */}
      <div className="mt-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            onChange("");
            setOpen(false);
          }}
          className="flex-1 rounded-xl border border-[var(--f-border)] bg-[var(--f-bg-card)] px-3 py-2 text-xs font-semibold text-[var(--f-text-muted)] hover:bg-[var(--f-bg-hover)] hover:text-[var(--f-text-main)] transition"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={() => {
            const t = new Date();
            t.setHours(0, 0, 0, 0);
            onChange(toInputDate(t));
            setViewMonth(startOfMonth(t));
            setOpen(false);
          }}
          className="flex-1 rounded-xl bg-[var(--f-accent)] px-3 py-2 text-xs font-semibold text-[var(--f-accent-fg)] hover:brightness-110 transition"
        >
          Today
        </button>
      </div>
      <style jsx>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(-4px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );

  return (
    <div className="relative">
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={[
          "group w-full flex items-center gap-2 rounded-xl border px-3 py-2 transition-all",
          "bg-[var(--f-bg-card)] border-[var(--f-border)] hover:border-[var(--f-text-placeholder)]",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--f-accent)]/25 focus-visible:border-[var(--f-accent)]",
        ].join(" ")}
      >
        <span className="text-[var(--f-text-placeholder)]">
          <CalendarIcon />
        </span>
        <span className="flex-1 text-left">
          <span className="block text-[10px] font-medium leading-none text-[var(--f-text-muted)] mb-0.5">{label}</span>
          <span className="block text-xs text-[var(--f-text-main)]">
            {value ? (
              formatDisplayDate(value)
            ) : (
              <span className="text-[var(--f-text-placeholder)]">{placeholder}</span>
            )}
          </span>
        </span>
        <span className="text-[var(--f-accent)] opacity-80 group-hover:opacity-100 transition">
          <ChevronDown />
        </span>
      </button>
      {open && mounted ? createPortal(Popover, document.body) : null}
    </div>
  );
}

/* =========================
   Component: FilterBar
========================= */
export default function FilterBar({
  quick,
  setQuick,
  start,
  setStart,
  end,
  setEnd,
  search,
  setSearch,
  department,
  setDepartment,
  status,
  setStatus,
  departments,
}: FilterBarProps) {
  // ✅ ตัดสัปดาห์นี้ออก + เพิ่มปีนี้
  const QUICK_OPTIONS = ["ทั้งหมด", "วันนี้", "เดือนนี้", "ปีนี้"];

  // ให้ dropdown มี "ทั้งหมด" เสมอ และไม่ซ้ำ
  const deptOptions = useMemo(() => {
    const set = new Set<string>(["ทั้งหมด"]);
    for (const d of departments ?? []) if (d && d.trim()) set.add(d);
    return Array.from(set);
  }, [departments]);

  const statusOptions = useMemo(() => ["ทั้งหมด", "Draft", "Pending", "Approved", "Rejected"], []);

  // ✅ ถ้าค่าเริ่มต้นยังเป็น "" ให้โชว์เป็น "ทั้งหมด"
  useEffect(() => {
    if (!department) setDepartment("ทั้งหมด");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [department]);

  useEffect(() => {
    if (!status) setStatus("ทั้งหมด");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const handleQuickChange = (value: string) => {
    setQuick(value);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (value === "ทั้งหมด") {
      setStart("");
      setEnd("");
      return;
    }

    if (value === "วันนี้") {
      const iso = toInputDate(today);
      setStart(iso);
      setEnd(iso);
      return;
    }

    if (value === "เดือนนี้") {
      const firstDay = startOfMonth(today);
      const lastDay = endOfMonth(today); // ✅ วันสุดท้ายของเดือน (อนาคตได้)
      setStart(toInputDate(firstDay));
      setEnd(toInputDate(lastDay));
      return;
    }

    if (value === "ปีนี้") {
      const firstDay = startOfYear(today);
      const lastDay = endOfYear(today); // ✅ 31/12 ของปีนี้
      setStart(toInputDate(firstDay));
      setEnd(toInputDate(lastDay));
      return;
    }
  };

  return (
    <div className="w-full space-y-4 font-sans text-[var(--f-text-main)]">
      {/* Container Card */}
      <div className="rounded-2xl border border-[var(--f-border)] bg-[var(--f-bg-card)] p-5 shadow-sm transition-shadow hover:shadow-md">
        {/* Top Row */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          {/* Search Box */}
          <div className="relative w-full md:max-w-sm">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <SearchIcon />
            </div>
            <input
              type="text"
              placeholder="ค้นหาเอกสาร..."
              className="w-full rounded-xl border border-[var(--f-border)] bg-[var(--f-bg-subtle)] py-2.5 pl-10 pr-10 text-sm text-[var(--f-text-main)] placeholder-[var(--f-text-placeholder)] outline-none transition-all focus:border-[var(--f-accent)] focus:ring-1 focus:ring-[var(--f-accent)]"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search?.length ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute inset-y-0 right-2 my-auto h-8 w-8 rounded-lg text-[var(--f-text-placeholder)] hover:bg-[var(--f-bg-hover)] hover:text-[var(--f-text-main)] transition"
              >
                ✕
              </button>
            ) : null}
          </div>

          {/* Quick Filters */}
          <div className="flex items-center gap-2 flex-wrap md:flex-nowrap">
            <span className="text-xs font-semibold text-[var(--f-text-muted)] whitespace-nowrap">ช่วงเวลา:</span>
            {QUICK_OPTIONS.map((q) => {
              const active = quick === q;
              return (
                <button
                  key={q}
                  onClick={() => handleQuickChange(q)}
                  className={[
                    "whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-200",
                    active
                      ? "bg-[var(--f-accent)] text-[var(--f-accent-fg)] shadow-sm scale-[1.02]"
                      : "bg-[var(--f-bg-subtle)] text-[var(--f-text-muted)] hover:bg-[var(--f-bg-hover)] hover:-translate-y-[1px]",
                  ].join(" ")}
                >
                  {q}
                </button>
              );
            })}
          </div>
        </div>

        {/* Divider */}
        <hr className="my-4 border-[var(--f-border)] opacity-50" />

        {/* Bottom Row */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <DatePickerField
            label="วันที่เริ่ม"
            value={start}
            onChange={(v) => {
              setStart(v);
              if (v || end) setQuick("ทั้งหมด");
            }}
            placeholder="เลือกวันที่เริ่ม"
          />
          <DatePickerField
            label="ถึงวันที่"
            value={end}
            onChange={(v) => {
              setEnd(v);
              if (v || start) setQuick("ทั้งหมด");
            }}
            placeholder="เลือกวันที่สิ้นสุด"
          />

          {/* Department */}
          <div className="relative">
            <select
              className="w-full appearance-none rounded-xl border border-[var(--f-border)] bg-[var(--f-bg-card)] px-3 py-2.5 text-xs font-medium text-[var(--f-text-main)] outline-none transition-colors focus:border-[var(--f-accent)]"
              value={department || "ทั้งหมด"}
              onChange={(e) => setDepartment(e.target.value)}
            >
              {deptOptions.map((dept) => (
                <option key={dept} value={dept}>
                  {`แผนก : ${dept}`}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[var(--f-accent)]">
              <ChevronDown />
            </div>
          </div>

          {/* Status */}
          <div className="relative">
            <select
              className="w-full appearance-none rounded-xl border border-[var(--f-border)] bg-[var(--f-bg-card)] px-3 py-2.5 text-xs font-medium text-[var(--f-text-main)] outline-none transition-colors focus:border-[var(--f-accent)]"
              value={status || "ทั้งหมด"}
              onChange={(e) => setStatus(e.target.value)}
            >
              {statusOptions.map((st) => (
                <option key={st} value={st}>
                  {`สถานะ : ${st}`}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[var(--f-accent)]">
              <ChevronDown />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
