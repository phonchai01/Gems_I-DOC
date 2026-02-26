// src/app/documents/createForm/page.tsx
"use client";

import { useEffect } from "react";

export default function CreateDocumentFormPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  return (
    <div className="relative min-h-screen w-full px-4 sm:px-8 py-6 sm:py-10 outline-none overflow-hidden print:bg-white print:p-0">
      {/* ✅ Background เต็มจอ (ย้ายสีไป globals.css แล้ว) */}
      <div className="page-bg fixed inset-0 -z-10 pointer-events-none">
        <div className="absolute inset-0 cdf-bg-gradient" />
        <div className="absolute inset-0 cdf-bg-dotgrid" />
        <div className="absolute -top-24 -right-24 h-[520px] w-[520px] rounded-full blur-[120px] cdf-blob-1" />
        <div className="absolute -bottom-28 -left-28 h-[520px] w-[520px] rounded-full blur-[130px] cdf-blob-2" />
        <div className="absolute top-[30%] left-[55%] h-[420px] w-[420px] rounded-full blur-[140px] cdf-blob-3" />
        <div className="absolute inset-0 cdf-vignette" />
      </div>

      <style jsx global>{`
        @keyframes warpIn {
          0% {
            opacity: 0;
            transform: translateY(18px) scale(0.985);
            filter: blur(10px);
          }
          60% {
            opacity: 1;
            transform: translateY(-2px) scale(1.002);
            filter: blur(0px);
          }
          100% {
            opacity: 1;
            transform: translateY(0px) scale(1);
            filter: blur(0px);
          }
        }
        .warp-in {
          animation: warpIn 720ms cubic-bezier(0.2, 0.9, 0.2, 1) both;
          animation-delay: var(--d, 0ms);
          will-change: transform, filter, opacity;
        }

        @media print {
          nav,
          button,
          .page-bg {
            display: none !important;
          }
          .warp-in {
            animation: none !important;
            filter: none !important;
            transform: none !important;
            opacity: 1 !important;
          }
          .main-card {
            border: none !important;
            box-shadow: none !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
          }
        }
      `}</style>

      {/* ✅ Container 1700 */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1700px] flex-col gap-8 sm:gap-10 px-0 py-0">
        {/* ✅ Card หลัก */}
        <div
          className={[
            "main-card w-full overflow-hidden",
            "rounded-[1.75rem] sm:rounded-[2.5rem] border border-[color:var(--cdf-card-border)]",
            "bg-[color:var(--cdf-card-bg)] backdrop-blur-md",
            "shadow-[var(--cdf-card-shadow)]",
            "transition-all duration-300 transform-gpu",
            "hover:shadow-[var(--cdf-card-shadow-hover)] hover:-translate-y-[2px]",
            "warp-in",
          ].join(" ")}
          style={delay(0)}
        >
          {/* HEADER */}
          <header
            className={[
              "border-b border-[color:var(--cdf-card-border)]",
              "cdf-header-bg",
              "text-[color:var(--cdf-header-text)] px-5 sm:px-6 py-4 sm:py-6",
              "warp-in",
            ].join(" ")}
            style={delay(80)}
          >
            <div className="flex items-start sm:items-center gap-3 group min-w-0">
              <div
                className={[
                  "h-10 w-10 rounded-2xl",
                  "bg-[color:var(--cdf-icon-bg)] border border-[color:var(--cdf-icon-border)] shadow-sm",
                  "flex items-center justify-center",
                  "transition-transform duration-200 transform-gpu",
                  "group-hover:scale-[1.06]",
                  "shrink-0",
                ].join(" ")}
              >
                <span className="text-xl sm:text-2xl">📝</span>
              </div>

              <div className="min-w-0 transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight break-words">
                  Create Document Form
                </h1>
                <p className="text-xs sm:text-[13px] text-[color:var(--cdf-header-subtext)] font-semibold break-words">
                  สร้างแบบฟอร์มเอกสาร (Coming Soon)
                </p>
              </div>
            </div>

            <div className="mt-4 sm:mt-5 h-[1px] w-full bg-[color:var(--cdf-header-sep)]" />
          </header>

          {/* CONTENT */}
          <section className="p-4 sm:p-10 space-y-5 sm:space-y-6 bg-[color:var(--cdf-section-bg)]">
            {/* Title block */}
            <div
              className={[
                "group rounded-3xl border border-transparent",
                "hover:border-[color:var(--cdf-hover-border)] hover:bg-[color:var(--cdf-hover-bg)]",
                "transition-all duration-200 px-1 sm:px-2 py-1 sm:py-2",
                "warp-in",
              ].join(" ")}
              style={delay(140)}
            >
              <div className="flex items-start sm:items-center gap-3 mb-1">
                <div
                  className={[
                    "w-1.5 h-7 rounded-full transition-all duration-200",
                    "bg-[color:var(--cdf-accent)] group-hover:h-8 group-hover:bg-[color:var(--cdf-accent-hover)]",
                  ].join(" ")}
                />
                <div className="min-w-0 transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                  <h2 className="text-base sm:text-xl font-extrabold text-[color:var(--cdf-title)] break-words">
                    📝 สร้างแบบฟอร์มเอกสาร Coming Soon!
                  </h2>
                  <p className="text-xs sm:text-[13px] text-[color:var(--cdf-muted)] font-medium break-words">
                    หน้านี้ยังอยู่ระหว่างพัฒนา เดี๋ยวจะเพิ่มฟอร์ม + การแนบไฟล์ + เลือกโฟลเดอร์
                  </p>
                </div>
              </div>
            </div>

            {/* Content card */}
            <div
              className={[
                "group relative overflow-hidden rounded-[1.75rem] sm:rounded-[2rem]",
                "border border-[color:var(--cdf-surface-border)] bg-[color:var(--cdf-surface-bg)]",
                "shadow-sm transition-all duration-250 transform-gpu",
                "hover:-translate-y-[2px] hover:shadow-[var(--cdf-surface-shadow-hover)]",
                "hover:ring-4 hover:ring-[color:var(--cdf-ring)]",
                "warp-in",
              ].join(" ")}
              style={delay(220)}
            >
              <div
                className={[
                  "absolute left-0 top-0 h-full w-1.5",
                  "bg-[color:var(--cdf-leftbar)]",
                  "transition-all duration-250 group-hover:w-2",
                ].join(" ")}
              />
              <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 cdf-card-glow" />

              <div className="p-4 sm:p-8">
                <div className="flex flex-col gap-3">
                  <p className="text-sm sm:text-[15px] text-[color:var(--cdf-muted)] font-semibold">
                    Coming Soon!
                  </p>

                  <div className="rounded-2xl border border-[color:var(--cdf-panel-border)] bg-[color:var(--cdf-panel-bg)] p-4 sm:p-5">
                    <p className="text-[11px] sm:text-[12px] font-extrabold text-[color:var(--cdf-panel-title)] uppercase tracking-[0.18em]">
                      Planned Features
                    </p>

                    <ul className="mt-3 space-y-2 text-[13px] sm:text-sm text-[color:var(--cdf-text)] font-medium break-words">
                      <li>• กรอกข้อมูลเอกสาร (title / description / metadata)</li>
                      <li>• เลือกโฟลเดอร์ปลายทาง</li>
                      <li>• แนบไฟล์ + เวอร์ชันเอกสาร</li>
                      <li>• ส่งเข้ากระบวนการ Approvals</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <footer
              className="text-center pt-1 sm:pt-2 opacity-80 warp-in"
              style={delay(520)}
            >
              <p className="text-[10px] sm:text-xs font-bold uppercase tracking-[0.22em] text-[color:var(--cdf-footer)]">
                GEMs Integrate Solutions Co., Ltd.
              </p>
            </footer>
          </section>
        </div>
      </main>
    </div>
  );
}
