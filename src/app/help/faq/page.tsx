// src/app/faq/page.tsx
"use client";

import React, { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faQuestionCircle,
  faUserShield,
  faClock,
  faCheckDouble,
} from "@fortawesome/free-solid-svg-icons";
import { ChevronDown } from "lucide-react";

export default function FAQPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // ✅ มือถือ: ให้ FAQ พับ/ขยาย เพื่อลดความยาวหน้า (ไม่ลบอนิเมชั่น)
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const apply = () => setIsMobile(mq.matches);
    apply();
    mq.addEventListener?.("change", apply);
    return () => mq.removeEventListener?.("change", apply);
  }, []);

  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  return (
    <div className="relative min-h-screen w-full px-4 sm:px-8 py-5 sm:py-10 outline-none overflow-hidden print:bg-white print:p-0">
      {/* ✅ Background เต็มจอ */}
      <div className="page-bg fixed inset-0 -z-10 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--contact-bg-from)] via-[var(--contact-bg-via)] to-[var(--contact-bg-to)]" />
        <div
          className="absolute inset-0 bg-[var(--contact-dot-grid)] bg-[size:18px_18px]"
          style={{ opacity: "var(--contact-dot-opacity)" as any }}
        />
        <div className="absolute -top-24 -right-24 h-[520px] w-[520px] rounded-full bg-[var(--contact-blob-1)] blur-[120px]" />
        <div className="absolute -bottom-28 -left-28 h-[520px] w-[520px] rounded-full bg-[var(--contact-blob-2)] blur-[130px]" />
        <div className="absolute top-[30%] left-[55%] h-[420px] w-[420px] rounded-full bg-[var(--contact-blob-3)] blur-[140px]" />
        <div
          className="absolute inset-0 bg-[var(--contact-vignette)]"
          style={{ opacity: "var(--contact-vignette-opacity)" as any }}
        />
      </div>

      {/* ✅ Container 1700 แบบหน้า documents */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1700px] flex-col gap-6 sm:gap-10 px-0 py-0 lg:py-0">
        {/* ✅ Card หลัก: วาร์ปเข้ามา */}
        <div
          className={[
            "main-card w-full overflow-hidden rounded-[2.25rem] sm:rounded-[2.5rem] border border-[color:var(--contact-card-border)]",
            "bg-[var(--contact-card-bg)] backdrop-blur-md",
            "shadow-[var(--contact-card-shadow)]",
            "transition-all duration-300 transform-gpu",
            "hover:shadow-[var(--contact-card-shadow-hover)] hover:-translate-y-[2px]",
            "warp-in",
          ].join(" ")}
          style={delay(0)}
        >
          {/* HEADER */}
          <header
            className={[
              "border-b border-[color:var(--contact-card-border)]",
              "bg-gradient-to-r from-[var(--contact-header-grad-from)] via-[var(--contact-header-grad-via)] to-[var(--contact-header-grad-to)]",
              "text-[color:var(--contact-header-text)]",
              "px-5 sm:px-6 py-4 sm:py-6",
              "transition-all duration-300 warp-in",
            ].join(" ")}
            style={delay(80)}
          >
            <div className="flex items-center gap-3 group">
              <div
                className={[
                  "h-10 w-10 rounded-2xl bg-white/70 border border-white/60 shadow-sm",
                  "dark:bg-white/10 dark:border-white/10", // ✅ กล่องไอคอน (ปล่อย hardcode ได้)
                  "flex items-center justify-center",
                  "transition-transform duration-200 transform-gpu",
                  "group-hover:scale-[1.06]",
                ].join(" ")}
              >
                <FontAwesomeIcon icon={faQuestionCircle} className="text-xl sm:text-2xl" />
              </div>

              <div className="transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[color:var(--contact-header-title)]">
                  FAQ – คำถามที่พบบ่อย
                </h1>
                <p className="text-xs sm:text-[13px] font-semibold text-[color:var(--contact-header-subtext)]">
                  I-DOC System Help Center
                </p>
              </div>
            </div>

            <div className="mt-4 sm:mt-5 h-[1px] w-full bg-[color:var(--contact-header-divider)]" />
          </header>

          {/* CONTENT */}
          <section className="p-4 sm:p-10 space-y-4 sm:space-y-6 bg-[var(--contact-section-bg)]">
            {/* Title block */}
            <div
              className="group rounded-3xl border border-transparent hover:border-[color:var(--contact-title-hover-border)] hover:bg-[var(--contact-title-hover-bg)] transition-all duration-200 px-2 py-2 warp-in"
              style={delay(140)}
            >
              <div className="flex items-start sm:items-center gap-3 mb-1">
                <div className="w-1.5 h-7 bg-[var(--contact-accent-bar)] rounded-full transition-all duration-200 group-hover:h-8 group-hover:bg-[var(--contact-accent-bar-hover)]" />
                <div className="transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                  <h2 className="text-base sm:text-xl font-extrabold text-[color:var(--contact-text-title)]">
                    รวมคำถามที่เจอบ่อยในระบบ I-DOC
                  </h2>
                  <p className="text-[11px] sm:text-[13px] font-medium text-[color:var(--contact-text-muted)]">
                    (บนมือถือสามารถพับ/ขยายคำถามได้ เพื่อลดการเลื่อนยาว)
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4 sm:space-y-6">
              {/* QUESTION 1 */}
              <div
                className={[
                  "group relative overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] border border-[color:var(--contact-panel-border)] bg-[var(--contact-panel-bg)]",
                  "shadow-[var(--contact-panel-shadow)]",
                  "transition-all duration-250 transform-gpu",
                  "hover:-translate-y-[2px] hover:shadow-[var(--contact-panel-shadow-hover)]",
                  "hover:ring-4 hover:ring-blue-200/40 dark:hover:ring-white/10",
                  "warp-in",
                ].join(" ")}
                style={delay(220)}
              >
                <div className="absolute left-0 top-0 h-full w-1.5 bg-blue-500 transition-all duration-250 group-hover:w-2" />
                <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.16),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.10),transparent_60%)]" />

                <details open={!isMobile} className="relative">
                  <summary className="cursor-pointer select-none">
                    <div className="flex items-start sm:items-center justify-between gap-3 p-4 sm:p-8 pl-5 sm:pl-7">
                      <div className="flex gap-4 min-w-0">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border border-blue-100 bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-200 flex items-center justify-center shrink-0 shadow-sm transition-all duration-200 transform-gpu group-hover:scale-[1.08] group-hover:-rotate-1">
                          <FontAwesomeIcon icon={faQuestionCircle} className="text-xl sm:text-2xl" />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg sm:text-xl font-extrabold text-[color:var(--contact-text-strong)] group-hover:text-[color:var(--contact-text-strong-hover)] transition-colors">
                              ระบบ I-DOC คืออะไร?
                            </h3>
                            <span className="inline-flex items-center rounded-full border border-blue-100 bg-blue-50 dark:border-blue-500/20 dark:bg-blue-500/10 px-3 py-1 text-[10px] sm:text-[11px] font-bold tracking-wide text-blue-700 dark:text-blue-200 transition-all duration-200 transform-gpu group-hover:scale-[1.03]">
                              Overview
                            </span>
                          </div>
                          <p className="text-[11px] sm:text-xs font-medium mt-1 text-[color:var(--contact-text-muted)]">
                            ภาพรวมของระบบ + workflow
                          </p>
                        </div>
                      </div>

                      <ChevronDown className="h-5 w-5 text-blue-600/70 dark:text-slate-300/70 transition-transform duration-200 group-open:rotate-180 mt-1 sm:mt-0" />
                    </div>
                  </summary>

                  <div className="px-5 sm:px-8 pb-5 sm:pb-8 pl-5 sm:pl-7">
                    <p className="text-sm sm:text-base text-[color:var(--contact-text-body)] leading-relaxed group-hover:text-[color:var(--contact-text-body-hover)] transition-colors">
                      I-DOC เป็นระบบจัดเก็บเอกสารภายในบริษัทที่ออกแบบมาเพื่อความปลอดภัย
                      คล้ายกับ Cloud Storage แต่เพิ่มขั้นตอนการอนุมัติ (Approval Workflow)
                      เพื่อให้มั่นใจว่าข้อมูลทุกอย่างถูกต้องก่อนเผยแพร่
                    </p>
                  </div>
                </details>
              </div>

              {/* QUESTION 2 */}
              <div
                className={[
                  "group relative overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] border border-[color:var(--contact-panel-border)] bg-[var(--contact-panel-bg)]",
                  "shadow-[var(--contact-panel-shadow)]",
                  "transition-all duration-250 transform-gpu",
                  "hover:-translate-y-[2px] hover:shadow-[var(--contact-panel-shadow-hover)]",
                  "hover:ring-4 hover:ring-amber-200/40 dark:hover:ring-white/10",
                  "warp-in",
                ].join(" ")}
                style={delay(310)}
              >
                <div className="absolute left-0 top-0 h-full w-1.5 bg-amber-500 transition-all duration-250 group-hover:w-2" />
                <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.18),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.10),transparent_60%)]" />

                <details open={!isMobile} className="relative">
                  <summary className="cursor-pointer select-none">
                    <div className="flex items-start sm:items-center justify-between gap-3 p-4 sm:p-8 pl-5 sm:pl-7">
                      <div className="flex gap-4 min-w-0">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border border-amber-100 bg-amber-50 text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200 flex items-center justify-center shrink-0 shadow-sm transition-all duration-200 transform-gpu group-hover:scale-[1.08] group-hover:-rotate-1">
                          <FontAwesomeIcon icon={faUserShield} className="text-xl sm:text-2xl" />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg sm:text-xl font-extrabold text-[color:var(--contact-text-strong)] group-hover:text-[color:var(--contact-text-strong-hover)] transition-colors">
                              ใครสามารถอัปโหลดเอกสารได้บ้าง?
                            </h3>
                            <span className="inline-flex items-center rounded-full border border-amber-100 bg-amber-50 dark:border-amber-500/20 dark:bg-amber-500/10 px-3 py-1 text-[10px] sm:text-[11px] font-bold tracking-wide text-amber-800 dark:text-amber-200 transition-all duration-200 transform-gpu group-hover:scale-[1.03]">
                              Permission
                            </span>
                          </div>
                          <p className="text-[11px] sm:text-xs font-medium mt-1 text-[color:var(--contact-text-muted)]">
                            สิทธิ์พื้นฐานของผู้ใช้งาน
                          </p>
                        </div>
                      </div>

                      <ChevronDown className="h-5 w-5 text-amber-700/70 dark:text-slate-300/70 transition-transform duration-200 group-open:rotate-180 mt-1 sm:mt-0" />
                    </div>
                  </summary>

                  <div className="px-5 sm:px-8 pb-5 sm:pb-8 pl-5 sm:pl-7">
                    <p className="text-sm sm:text-base text-[color:var(--contact-text-body)] leading-relaxed group-hover:text-[color:var(--contact-text-body-hover)] transition-colors">
                      พนักงานทุกคนที่มีบัญชีผู้ใช้ในระบบสามารถอัปโหลดเอกสารได้
                      แต่การมองเห็นเอกสารจะขึ้นอยู่กับสิทธิ์ (Permission) ของแต่ละฝ่ายที่ได้รับมอบหมาย
                    </p>
                  </div>
                </details>
              </div>

              {/* QUESTION 3 */}
              <div
                className={[
                  "group relative overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] border border-[color:var(--contact-panel-border)] bg-[var(--contact-panel-bg)]",
                  "shadow-[var(--contact-panel-shadow)]",
                  "transition-all duration-250 transform-gpu",
                  "hover:-translate-y-[2px] hover:shadow-[var(--contact-panel-shadow-hover)]",
                  "hover:ring-4 hover:ring-rose-200/40 dark:hover:ring-white/10",
                  "warp-in",
                ].join(" ")}
                style={delay(400)}
              >
                <div className="absolute left-0 top-0 h-full w-1.5 bg-rose-500 transition-all duration-250 group-hover:w-2" />
                <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(ellipse_at_top,rgba(244,63,94,0.16),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.10),transparent_60%)]" />

                <details open={!isMobile} className="relative">
                  <summary className="cursor-pointer select-none">
                    <div className="flex items-start sm:items-center justify-between gap-3 p-4 sm:p-8 pl-5 sm:pl-7">
                      <div className="flex gap-4 min-w-0">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border border-rose-100 bg-rose-50 text-rose-800 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200 flex items-center justify-center shrink-0 shadow-sm transition-all duration-200 transform-gpu group-hover:scale-[1.08] group-hover:-rotate-1">
                          <FontAwesomeIcon icon={faClock} className="text-xl sm:text-2xl" />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg sm:text-xl font-extrabold text-[color:var(--contact-text-strong)] group-hover:text-[color:var(--contact-text-strong-hover)] transition-colors">
                              ทำไมอัปโหลดแล้วเอกสารไม่แสดงทันที?
                            </h3>
                            <span className="inline-flex items-center rounded-full border border-rose-100 bg-rose-50 dark:border-rose-500/20 dark:bg-rose-500/10 px-3 py-1 text-[10px] sm:text-[11px] font-bold tracking-wide text-rose-800 dark:text-rose-200 transition-all duration-200 transform-gpu group-hover:scale-[1.03]">
                              Pending
                            </span>
                          </div>
                          <p className="text-[11px] sm:text-xs font-medium mt-1 text-[color:var(--contact-text-muted)]">
                            เอกสารจะรออนุมัติก่อน
                          </p>
                        </div>
                      </div>

                      <ChevronDown className="h-5 w-5 text-rose-600/70 dark:text-slate-300/70 transition-transform duration-200 group-open:rotate-180 mt-1 sm:mt-0" />
                    </div>
                  </summary>

                  <div className="px-5 sm:px-8 pb-5 sm:pb-8 pl-5 sm:pl-7">
                    <p className="text-sm sm:text-base text-[color:var(--contact-text-body)] leading-relaxed group-hover:text-[color:var(--contact-text-body-hover)] transition-colors">
                      เนื่องจากระบบใช้มาตรฐานการตรวจสอบ เอกสารที่อัปโหลดจะอยู่ในสถานะ{" "}
                      <span className="mx-1 font-extrabold text-[color:var(--contact-link)]">
                        “รออนุมัติ (Pending)”
                      </span>
                      ซึ่งต้องรอให้ผู้อนุมัติตรวจสอบและกดยืนยันก่อน ข้อมูลจึงจะปรากฏสู่ส่วนกลาง
                    </p>
                  </div>
                </details>
              </div>

              {/* QUESTION 4 */}
              <div
                className={[
                  "group relative overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] border border-[color:var(--contact-panel-border)]",
                  "bg-gradient-to-br from-[var(--contact-address-from)] to-[var(--contact-address-to)]",
                  "shadow-sm transition-all duration-250 transform-gpu",
                  "hover:-translate-y-[2px] hover:shadow-[0_18px_44px_rgba(20,10,0,0.12)] dark:hover:shadow-[0_18px_44px_rgba(0,0,0,0.40)]",
                  "hover:ring-4 hover:ring-emerald-200/35 dark:hover:ring-white/10",
                  "warp-in",
                ].join(" ")}
                style={delay(490)}
              >
                <div className="absolute left-0 top-0 h-full w-1.5 bg-emerald-500 transition-all duration-250 group-hover:w-2" />
                <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.14),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.10),transparent_60%)]" />

                <details open={!isMobile} className="group relative">
                  <summary className="cursor-pointer select-none">
                    <div className="flex items-center justify-between gap-3 p-4 sm:p-8 pl-5 sm:pl-7">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border border-emerald-100 bg-emerald-50 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200 flex items-center justify-center shrink-0 shadow-sm transition-all duration-200 transform-gpu group-hover:scale-[1.08] group-hover:-rotate-1">
                          <FontAwesomeIcon icon={faCheckDouble} className="text-xl sm:text-2xl" />
                        </div>

                        <div className="min-w-0">
                          <h3 className="text-lg sm:text-xl font-extrabold text-[color:var(--contact-text-strong)] group-hover:text-[color:var(--contact-text-strong-hover)] transition-colors">
                            สถานะเอกสารและการอนุมัติ
                          </h3>
                          <p className="text-[11px] sm:text-xs font-medium text-[color:var(--contact-text-muted)]">
                            ดูความหมายของแต่ละสถานะ
                          </p>
                        </div>
                      </div>

                      <ChevronDown className="h-5 w-5 text-emerald-700/70 dark:text-slate-300/70 transition-transform duration-200 group-open:rotate-180" />
                    </div>
                  </summary>

                  <div className="px-5 sm:px-8 pb-5 sm:pb-8 pl-5 sm:pl-7">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                      {[
                        {
                          label: "Approved",
                          desc: "อนุมัติและเผยแพร่แล้ว",
                          dot: "bg-emerald-500",
                          ring: "hover:ring-emerald-200/45",
                          darkRing: "dark:hover:ring-white/10",
                        },
                        {
                          label: "Rejected",
                          desc: "ตีกลับพร้อมเหตุผลแก้ไข",
                          dot: "bg-rose-500",
                          ring: "hover:ring-rose-200/45",
                          darkRing: "dark:hover:ring-white/10",
                        },
                        {
                          label: "Pending",
                          desc: "อยู่ระหว่างการพิจารณา",
                          dot: "bg-amber-500",
                          ring: "hover:ring-amber-200/45",
                          darkRing: "dark:hover:ring-white/10",
                        },
                        {
                          label: "Draft",
                          desc: "บันทึกไว้ ยังไม่ได้ส่งอนุมัติ",
                          dot: "bg-gray-400",
                          ring: "hover:ring-gray-200/60",
                          darkRing: "dark:hover:ring-white/10",
                        },
                      ].map((status, i) => (
                        <div
                          key={i}
                          className={[
                            "group/box flex items-center gap-3 p-3 sm:p-4 rounded-2xl border border-[color:var(--contact-box-border)] bg-[var(--contact-panel-bg)]",
                            "shadow-[0_6px_16px_rgba(20,10,0,0.06)] dark:shadow-[0_10px_20px_rgba(0,0,0,0.25)]",
                            "transition-all duration-200 transform-gpu",
                            "hover:scale-[1.01] hover:-translate-y-[1px]",
                            "hover:shadow-[0_14px_30px_rgba(20,10,0,0.10)] dark:hover:shadow-[0_14px_30px_rgba(0,0,0,0.35)]",
                            "hover:ring-4 hover:ring-[color:var(--contact-ring-soft)]",
                            status.ring,
                            status.darkRing,
                          ].join(" ")}
                        >
                          <div
                            className={[
                              "w-2.5 h-2.5 rounded-full",
                              status.dot,
                              "transition-transform duration-200 group-hover/box:scale-[1.15]",
                            ].join(" ")}
                          />
                          <div className="min-w-0">
                            <span className="block text-sm font-extrabold text-[color:var(--contact-text-strong)]">
                              {status.label}
                            </span>
                            <span className="text-xs text-[color:var(--contact-text-muted)]">
                              {status.desc}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </details>
              </div>
            </div>

            {/* Footer */}
            <footer className="text-center pt-5 sm:pt-8 opacity-80 warp-in" style={delay(620)}>
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em] text-[color:var(--contact-footer)]">
                I-DOC Knowledge Base 2026
              </p>
            </footer>
          </section>
        </div>
      </main>
    </div>
  );
}
