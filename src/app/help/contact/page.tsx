// src/app/contact/page.tsx
"use client";

import React, { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faHeadset,
  faPhoneAlt,
  faEnvelope,
  faMapMarkerAlt,
  faShareAlt,
} from "@fortawesome/free-solid-svg-icons";
import { faFacebook } from "@fortawesome/free-brands-svg-icons";
import { ChevronDown } from "lucide-react";

export default function ContactPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // ✅ มือถือ: ให้ส่วนต่างๆพับได้เพื่อลดความยาวหน้า (ไม่ลบอนิเมชั่น)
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
        {/* ✅ Card หลัก */}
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
              "warp-in",
            ].join(" ")}
            style={delay(80)}
          >
            <div className="flex items-center gap-3 group">
              <div
                className={[
                  "h-10 w-10 rounded-2xl bg-white/70 border border-white/60 shadow-sm",
                  "dark:bg-white/10 dark:border-white/10", // ✅ สีเฉพาะกล่องไอคอน (คงเดิมได้)
                  "flex items-center justify-center",
                  "transition-transform duration-200 transform-gpu",
                  "group-hover:scale-[1.06]",
                ].join(" ")}
              >
                <FontAwesomeIcon icon={faHeadset} className="text-xl sm:text-2xl" />
              </div>

              <div className="transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[color:var(--contact-header-title)]">
                  Contact Us
                </h1>
                <p className="text-xs sm:text-[13px] font-semibold text-[color:var(--contact-header-subtext)]">
                  ช่องทางการติดต่อระบบ I-DOC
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
                    ช่องทางการติดต่อ
                  </h2>
                  <p className="text-[11px] sm:text-[13px] font-medium text-[color:var(--contact-text-muted)]">
                    (บนมือถือสามารถพับ/ขยายแต่ละส่วนได้ เพื่อลดความยาวหน้า)
                  </p>
                </div>
              </div>
            </div>

            {/* GRID */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {/* Social */}
              <div
                className={[
                  "group relative overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] border border-[color:var(--contact-panel-border)] bg-[var(--contact-panel-bg)]",
                  "shadow-[var(--contact-panel-shadow)]",
                  "transition-all duration-250 transform-gpu",
                  "hover:-translate-y-[2px] hover:shadow-[var(--contact-panel-shadow-hover)]",
                  "hover:ring-4 hover:ring-blue-200/40 dark:hover:ring-white/10", // ✅ สีเฉพาะการ์ดย่อย 
                  "warp-in",
                ].join(" ")}
                style={delay(220)}
              >
                <div className="absolute left-0 top-0 h-full w-1.5 bg-blue-500 transition-all duration-250 group-hover:w-2" />
                <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.16),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.10),transparent_60%)]" />

                {/* ✅ พับได้บนมือถือ */}
                <details open={!isMobile} className="relative">
                  <summary className="cursor-pointer select-none">
                    <div className="flex items-center justify-between gap-3 p-4 sm:p-8 pl-5 sm:pl-7">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border border-blue-100 bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-200 flex items-center justify-center shrink-0 shadow-sm transition-all duration-200 transform-gpu group-hover:scale-[1.08] group-hover:-rotate-1">
                          <FontAwesomeIcon icon={faFacebook} className="text-xl sm:text-2xl" />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg sm:text-xl font-extrabold text-[color:var(--contact-text-strong)] truncate">
                              Social Network
                            </h3>
                            <span className="inline-flex items-center rounded-full border border-blue-100 bg-blue-50 dark:border-blue-500/20 dark:bg-blue-500/10 px-3 py-1 text-[10px] sm:text-[11px] font-bold tracking-wide text-blue-700 dark:text-blue-200 transition-all duration-200 transform-gpu group-hover:scale-[1.03]">
                              Facebook
                            </span>
                          </div>
                          <p className="text-[11px] sm:text-xs font-medium mt-1 text-[color:var(--contact-text-muted)]">
                            ลิงก์เพจบริษัทและ HR
                          </p>
                        </div>
                      </div>

                      <ChevronDown className="h-5 w-5 text-blue-600/70 dark:text-slate-300/70 transition-transform duration-200 group-open:rotate-180" />
                    </div>
                  </summary>

                  <div className="px-5 sm:px-8 pb-5 sm:pb-8 pl-5 sm:pl-7">
                    <div className="space-y-2 sm:space-y-3">
                      <a
                        href="https://www.facebook.com/people/GEMs-Integrate-Solutions-Co-Ltd/100076506601648/"
                        target="_blank"
                        rel="noreferrer"
                        className={[
                          "inline-flex items-center gap-2 text-sm font-semibold text-[color:var(--contact-link)]",
                          "transition-all duration-200",
                          "hover:text-[color:var(--contact-link-hover)] hover:underline underline-offset-4",
                          "focus:outline-none focus:ring-4 focus:ring-blue-200/40 dark:focus:ring-white/10 rounded-xl px-2 py-1 -ml-2",
                        ].join(" ")}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                        Facebook (GEMs)
                      </a>

                      <a
                        href="https://www.facebook.com/p/HR-GEMs-Integrate-Solutions-Co-Ltd-100076253054417/"
                        target="_blank"
                        rel="noreferrer"
                        className={[
                          "inline-flex items-center gap-2 text-sm font-semibold text-[color:var(--contact-link)]",
                          "transition-all duration-200",
                          "hover:text-[color:var(--contact-link-hover)] hover:underline underline-offset-4",
                          "focus:outline-none focus:ring-4 focus:ring-blue-200/40 dark:focus:ring-white/10 rounded-xl px-2 py-1 -ml-2",
                        ].join(" ")}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                        Facebook (HR)
                      </a>
                    </div>
                  </div>
                </details>
              </div>

              {/* Phone & Email */}
              <div
                className={[
                  "group relative overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] border border-[color:var(--contact-panel-border)] bg-[var(--contact-panel-bg)]",
                  "shadow-[var(--contact-panel-shadow)]",
                  "transition-all duration-250 transform-gpu",
                  "hover:-translate-y-[2px] hover:shadow-[var(--contact-panel-shadow-hover)]",
                  "hover:ring-4 hover:ring-violet-200/40 dark:hover:ring-white/10", // ✅ สีเฉพาะการ์ดย่อย
                  "warp-in",
                ].join(" ")}
                style={delay(310)}
              >
                <div className="absolute left-0 top-0 h-full w-1.5 bg-violet-500 transition-all duration-250 group-hover:w-2" />
                <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(ellipse_at_top,rgba(139,92,246,0.16),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.10),transparent_60%)]" />

                <details open={!isMobile} className="relative">
                  <summary className="cursor-pointer select-none">
                    <div className="flex items-center justify-between gap-3 p-4 sm:p-8 pl-5 sm:pl-7">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border border-violet-100 bg-violet-50 text-violet-700 dark:border-violet-500/20 dark:bg-violet-500/10 dark:text-violet-200 flex items-center justify-center shrink-0 shadow-sm transition-all duration-200 transform-gpu group-hover:scale-[1.08] group-hover:-rotate-1">
                          <FontAwesomeIcon icon={faShareAlt} className="text-xl sm:text-2xl" />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg sm:text-xl font-extrabold text-[color:var(--contact-text-strong)] truncate">
                              ติดต่อสอบถาม
                            </h3>
                            <span className="inline-flex items-center rounded-full border border-violet-100 bg-violet-50 dark:border-violet-500/20 dark:bg-violet-500/10 px-3 py-1 text-[10px] sm:text-[11px] font-bold tracking-wide text-violet-700 dark:text-violet-200 transition-all duration-200 transform-gpu group-hover:scale-[1.03]">
                              Support
                            </span>
                          </div>
                          <p className="text-[11px] sm:text-xs font-medium mt-1 text-[color:var(--contact-text-muted)]">
                            โทร / อีเมลทีม HR
                          </p>
                        </div>
                      </div>

                      <ChevronDown className="h-5 w-5 text-violet-600/70 dark:text-slate-300/70 transition-transform duration-200 group-open:rotate-180" />
                    </div>
                  </summary>

                  <div className="px-5 sm:px-8 pb-5 sm:pb-8 pl-5 sm:pl-7">
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-[color:var(--contact-text-body)]">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[color:var(--contact-chip-border)] bg-[var(--contact-chip-bg)]">
                          <FontAwesomeIcon
                            icon={faPhoneAlt}
                            className="text-[12px] text-[color:var(--contact-icon-accent)]"
                          />
                        </span>
                        <span className="text-sm font-semibold">
                          +66 (0)83-974-9495
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-[color:var(--contact-text-body)]">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[color:var(--contact-chip-border)] bg-[var(--contact-chip-bg)]">
                          <FontAwesomeIcon
                            icon={faEnvelope}
                            className="text-[12px] text-[color:var(--contact-icon-accent)]"
                          />
                        </span>
                        <span className="text-sm font-semibold break-all">
                          gems.hr@gems-its.com
                        </span>
                      </div>

                      <p className="text-[11px] sm:text-xs font-medium text-[color:var(--contact-text-muted)]">
                        (หากต้องการแก้สิทธิ์/แผนก โปรดติดต่อผู้ดูแลระบบ)
                      </p>
                    </div>
                  </div>
                </details>
              </div>

              {/* Address */}
              <div
                className={[
                  "group relative overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] border border-[color:var(--contact-panel-border)]",
                  "bg-gradient-to-br from-[var(--contact-address-from)] to-[var(--contact-address-to)]",
                  "shadow-sm transition-all duration-250 transform-gpu",
                  "hover:-translate-y-[2px] hover:shadow-[0_18px_44px_rgba(20,10,0,0.12)] dark:hover:shadow-[0_18px_44px_rgba(0,0,0,0.40)]", // ✅ เฉพาะใบนี้ยังคงเดิมได้
                  "hover:ring-4 hover:ring-amber-200/35 dark:hover:ring-white/10",
                  "md:col-span-2",
                  "warp-in",
                ].join(" ")}
                style={delay(400)}
              >
                <div className="absolute left-0 top-0 h-full w-1.5 bg-amber-500 transition-all duration-250 group-hover:w-2" />
                <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.16),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.10),transparent_60%)]" />

                <details open={!isMobile} className="relative">
                  <summary className="cursor-pointer select-none">
                    <div className="flex items-center justify-between gap-3 p-4 sm:p-8 pl-5 sm:pl-7">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border border-amber-100 bg-amber-50 text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200 flex items-center justify-center shrink-0 shadow-sm transition-all duration-200 transform-gpu group-hover:scale-[1.08] group-hover:-rotate-1">
                          <FontAwesomeIcon icon={faMapMarkerAlt} className="text-xl sm:text-2xl" />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg sm:text-xl font-extrabold text-[color:var(--contact-text-strong)] truncate">
                              ที่อยู่บริษัท
                            </h3>
                            <span className="inline-flex items-center rounded-full border border-amber-100 bg-amber-50 dark:border-amber-500/20 dark:bg-amber-500/10 px-3 py-1 text-[10px] sm:text-[11px] font-bold tracking-wide text-amber-800 dark:text-amber-200 transition-all duration-200 transform-gpu group-hover:scale-[1.03]">
                              Location
                            </span>
                          </div>
                          <p className="text-[11px] sm:text-xs font-medium mt-1 text-[color:var(--contact-text-muted)]">
                            สำนักงานใหญ่ / สำนักงานรัชดา
                          </p>
                        </div>
                      </div>

                      <ChevronDown className="h-5 w-5 text-amber-700/70 dark:text-slate-300/70 transition-transform duration-200 group-open:rotate-180" />
                    </div>
                  </summary>

                  <div className="px-5 sm:px-8 pb-5 sm:pb-8 pl-5 sm:pl-7">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                      <div className="rounded-2xl border border-[color:var(--contact-box-border)] bg-[var(--contact-box-bg)] p-4 sm:p-5 transition-all duration-200 transform-gpu hover:scale-[1.01] hover:shadow-[0_12px_28px_rgba(20,10,0,0.10)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.35)]">
                        <p className="text-[11px] font-extrabold text-[color:var(--contact-link)] mb-2 uppercase tracking-[0.18em]">
                          สำนักงานใหญ่
                        </p>
                        <p className="text-sm text-[color:var(--contact-text-body)] leading-relaxed font-medium">
                          63/13 หมู่ที่ 12 ถนนประชาอุทิศ ตำบลบางแม่นาง อำเภอบางใหญ่
                          จังหวัดนนทบุรี 11140
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[color:var(--contact-box-border)] bg-[var(--contact-box-bg)] p-4 sm:p-5 transition-all duration-200 transform-gpu hover:scale-[1.01] hover:shadow-[0_12px_28px_rgba(20,10,0,0.10)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.35)]">
                        <p className="text-[11px] font-extrabold text-[color:var(--contact-link)] mb-2 uppercase tracking-[0.18em]">
                          สำนักงานรัชดา
                        </p>
                        <p className="text-sm text-[color:var(--contact-text-body)] leading-relaxed font-medium">
                          อาคารอมรพันธ์ุ 205 ทาวเวอร์ 2 เลขที่ 135/28 ซอย รัชดาภิเษก 7
                          แขวงดินแดง เขตดินแดง กรุงเทพมหานคร 10400
                        </p>
                      </div>
                    </div>

                    <p className="text-[11px] sm:text-xs font-medium mt-4 text-[color:var(--contact-text-muted)]">
                      * หากต้องการแผนที่/พิกัด เดี๋ยวผมเพิ่มปุ่ม “Open Map” ให้ได้
                    </p>
                  </div>
                </details>
              </div>
            </div>

            {/* Footer */}
            <footer className="text-center pt-5 sm:pt-8 opacity-80 warp-in" style={delay(520)}>
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em] text-[color:var(--contact-footer)]">
                GEMs Integrate Solutions Co., Ltd.
              </p>
            </footer>
          </section>
        </div>
      </main>
    </div>
  );
}
