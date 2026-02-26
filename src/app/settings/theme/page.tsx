// src/app/theme/page.tsx
"use client";

import React, { useEffect, useState } from "react";
import Swal from "sweetalert2";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSun, faMoon, faPalette, faCheck } from "@fortawesome/free-solid-svg-icons";

const STORAGE_KEY = "app-theme";

type ThemeId = "light" | "dark";

const THEMES = [
  {
    id: "light" as const,
    name: "โหมดสว่าง",
    description: "สะอาดตา มองเห็นชัดเจน",
    icon: faSun,
    cardClass: "idoc-theme-card--light",
  },
  {
    id: "dark" as const,
    name: "โหมดมืด",
    description: "สบายตา ลดแสงสีฟ้า",
    icon: faMoon,
    cardClass: "idoc-theme-card--dark",
  },
] as const;

function applyTheme(theme: ThemeId) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme === "dark" ? "dark" : "light";

  // เผื่อโปรเจกต์คุณมี ThemeProvider ที่ฟัง event นี้อยู่
  window.dispatchEvent(new CustomEvent<ThemeId>("idoc-theme-change", { detail: theme }));
}

export default function ThemePage() {
  const [selectedTheme, setSelectedTheme] = useState<ThemeId>("light");
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const apply = () => setIsMobile(mq.matches);
    apply();
    mq.addEventListener?.("change", apply);
    return () => mq.removeEventListener?.("change", apply);
  }, []);

  useEffect(() => {
    const saved = (localStorage.getItem(STORAGE_KEY) as ThemeId) || "light";
    setSelectedTheme(saved);
    applyTheme(saved);
  }, []);

  const fireSavedToast = () => {
    const Toast = Swal.mixin({
      toast: true,
      position: "top-end",
      showConfirmButton: false,
      timer: 1500,
      timerProgressBar: true,
      customClass: {
        popup: "idoc-swal-popup",
        title: "idoc-swal-title",
        htmlContainer: "idoc-swal-html",
      },
    });

    Toast.fire({
      icon: "success",
      title: "เปลี่ยนธีมเรียบร้อย",
      iconColor: "var(--idoc-swal-confirm-bg)",
    });
  };

  const handleSaveTheme = () => {
    localStorage.setItem(STORAGE_KEY, selectedTheme);
    applyTheme(selectedTheme);
    fireSavedToast();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSaveTheme();
  };

  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  return (
    <div
       className={[
    "relative min-h-screen w-full px-4 sm:px-8 py-5 sm:py-10 outline-none overflow-hidden",
    "bg-transparent text-foreground",
  ].join(" ")}
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      {/* ✅ ใช้พื้นหลังจาก global.css (เปลี่ยนตามธีมจริง) */}
      <div className="page-bg fixed inset-0 -z-10 pointer-events-none" />

      <main className="relative z-10 mx-auto flex w-full max-w-[1700px] flex-col gap-6 sm:gap-10">
        <div
          className={[
            "w-full overflow-hidden rounded-[2.25rem] sm:rounded-[2.5rem] border",
            "border-[color:var(--idoc-border)]",

            "shadow-[var(--idoc-shadow)] dark:shadow-[var(--idoc-shadow-dark)]",
            "transition-all duration-300 transform-gpu",
            "hover:shadow-[var(--idoc-shadow-hover)] hover:-translate-y-[2px]",
            "dark:hover:shadow-[var(--idoc-shadow-dark-hover)]",
            "warp-in",
          ].join(" ")}
          style={delay(0) as any}
        >
          <header
            className={[
              "border-b border-[color:var(--idoc-border)]",
              "idoc-header-gradient",
              "px-5 sm:px-6 py-4 sm:py-6",
              "warp-in",
            ].join(" ")}
            style={delay(80) as any}
          >
            <div className="flex items-center gap-3 group">
              <div
                className={[
                  "h-10 w-10 rounded-2xl border shadow-sm",
                  "border-[color:var(--idoc-border)]",
                  "bg-[color:var(--idoc-surface)]",
                  "flex items-center justify-center",
                  "transition-transform duration-200 transform-gpu",
                  "group-hover:scale-[1.06]",
                ].join(" ")}
              >
                <FontAwesomeIcon icon={faPalette} className="text-xl sm:text-2xl" />
              </div>

              <div className="transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                  โหมดการแสดงผล
                </h1>
                <p className="text-[11px] sm:text-[13px] font-semibold text-[color:var(--idoc-muted)]">
                  เลือกธีม แล้วกด Enter เพื่อบันทึก
                </p>
              </div>
            </div>
            <div className="mt-4 sm:mt-5 h-[1px] w-full bg-[color:var(--idoc-divider)]" />
          </header>
          <section className="sticky-safe p-4 sm:p-12 bg-[color:var(--idoc-surface-2)]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              {THEMES.map((theme, idx) => {
                const isActive = selectedTheme === theme.id;

                return (
                  <button
                    key={theme.id}
                    onClick={() => {
                      setSelectedTheme(theme.id);
                      applyTheme(theme.id); // ✅ preview ทันที
                    }}
                    className={[
                      theme.cardClass,
                      "warp-in text-left",
                      "relative group overflow-hidden rounded-[2rem] sm:rounded-[2.5rem] border-2",
                      "p-4 sm:p-8",
                      "transition-all duration-250 transform-gpu",
                      "focus:outline-none focus:ring-4 focus:ring-[color:var(--idoc-ring-soft)]",
                      "hover:ring-4 hover:ring-[color:var(--theme-ring)]",
                      isActive
                        ? [
                            "border-[color:var(--idoc-brand-hover)]",
                            "bg-[color:var(--idoc-brand-soft)]",
                            "shadow-[var(--idoc-shadow)]",
                            "-translate-y-[1px]",
                          ].join(" ")
                        : [
                            "border-[color:var(--idoc-border)]",
                            "bg-[color:var(--idoc-surface)]",
                            "hover:border-[color:var(--idoc-border-2)]",
                            "hover:-translate-y-[2px]",
                            "hover:shadow-[var(--idoc-shadow)]",
                          ].join(" "),
                    ].join(" ")}
                    style={delay(180 + idx * 90) as any}
                  >
                    {/* glow hover (สีต่อการ์ดมาจาก globals.css) */}
                    <div
                      className={[
                        "pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300",
                        "bg-[radial-gradient(ellipse_at_top,var(--theme-accent),transparent_60%)]",
                      ].join(" ")}
                    />

                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={[
                            "h-11 w-11 rounded-2xl border shadow-sm flex items-center justify-center shrink-0",
                            "border-[color:var(--idoc-border)] bg-[color:var(--idoc-surface)]",
                            "transition-all duration-200 transform-gpu",
                            "group-hover:scale-[1.06] group-hover:-rotate-1",
                          ].join(" ")}
                        >
                          <FontAwesomeIcon
                            icon={theme.icon}
                            className="text-2xl"
                            style={{ color: "var(--theme-icon)" }}
                          />
                        </div>

                        <div className="min-w-0">
                          <h3 className="text-lg sm:text-xl font-extrabold text-[color:var(--idoc-text)] leading-tight">
                            {theme.name}
                          </h3>
                          <p className="text-xs sm:text-sm font-medium text-[color:var(--idoc-muted)]">
                            {theme.description}
                          </p>
                        </div>
                      </div>

                      <div
                        className={[
                          "mt-0.5 w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0",
                          "transition-all duration-200 transform-gpu",
                          isActive
                            ? "border-[color:var(--idoc-brand-hover)] bg-[color:var(--idoc-brand-hover)] scale-[1.02]"
                            : "border-[color:var(--idoc-border-2)] bg-[color:var(--idoc-surface)] group-hover:scale-[1.03]",
                        ].join(" ")}
                      >
                        {isActive ? <div className="w-3 h-3 rounded-full bg-[color:var(--idoc-on-brand)]" /> : null}
                      </div>
                    </div>

                    {/* preview (ใช้ vars ต่อการ์ด) */}
                    <div
                      className={[
                        "theme-preview relative mt-4 sm:mt-6 w-full max-w-[260px] sm:max-w-none",
                        "h-[70px] sm:h-[88px] rounded-xl border shadow-sm",
                        "flex flex-col gap-2 p-3",
                        "transition-all duration-200 transform-gpu",
                        "group-hover:scale-[1.02]",
                      ].join(" ")}
                    >
                      <div className="preview-line w-full h-2 rounded-full opacity-60" />
                      <div className="preview-line w-3/4 h-2 rounded-full opacity-60" />
                      <div className="preview-chip mt-auto w-10 h-3 rounded-full self-end opacity-90" />

                      {isActive && (
                        <div
                          className={[
                            "absolute -top-3 -left-3 h-9 w-9 rounded-2xl border shadow-md",
                            "border-[color:var(--idoc-border)] bg-[color:var(--idoc-surface)]",
                            "flex items-center justify-center",
                          ].join(" ")}
                        >
                          <FontAwesomeIcon icon={faCheck} className="text-[color:var(--idoc-brand-hover)]" />
                        </div>
                      )}
                    </div>

                    <div className="mt-4 sm:mt-6 flex items-center justify-between">
                      <div className="text-[10px] sm:text-xs font-bold tracking-[0.18em] uppercase text-[color:var(--idoc-muted)]">
                        {isActive ? "Selected" : "Select"}
                      </div>
                      <span className="text-[10px] sm:text-xs font-bold text-[color:var(--idoc-muted)]">
                        Tap to choose
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="hidden sm:flex mt-10 justify-center gap-4 warp-in" style={delay(420) as any}>
              <button
                onClick={handleSaveTheme}
                className={[
                  "w-72 px-10 py-3 rounded-full",
                  "bg-[color:var(--idoc-brand)] hover:bg-[color:var(--idoc-brand-hover)]",
                  "text-[color:var(--idoc-on-brand)] font-extrabold",
                  "shadow-[var(--idoc-shadow)]",
                  "transition-all duration-200 transform-gpu",
                  "hover:-translate-y-[1px] hover:shadow-[var(--idoc-shadow-hover)]",
                  "active:scale-95",
                  "focus:outline-none focus:ring-4 focus:ring-[color:var(--idoc-ring-soft)]",
                ].join(" ")}
              >
                บันทึก (กด Enter)
              </button>
            </div>
          </section>
        </div>
      </main>

      {isMobile && (
        <div className="fixed inset-x-0 bottom-0 z-50 px-4 pb-4">
          <div
            className={[
              "warp-in mx-auto max-w-[1700px]",
              "rounded-2xl border",
              "border-[color:var(--idoc-border)]",
              "bg-[color:var(--idoc-surface)] backdrop-blur-md",
              "shadow-[var(--idoc-shadow)] dark:shadow-[var(--idoc-shadow-dark)]",
              "p-3",
            ].join(" ")}
            style={delay(420) as any}
          >
            <button
              onClick={handleSaveTheme}
              className={[
                "w-full px-8 py-3 rounded-full",
                "bg-[color:var(--idoc-brand)] hover:bg-[color:var(--idoc-brand-hover)]",
                "text-[color:var(--idoc-on-brand)] font-extrabold",
                "shadow-[var(--idoc-shadow)]",
                "transition-all duration-200 transform-gpu",
                "active:scale-95",
                "focus:outline-none focus:ring-4 focus:ring-[color:var(--idoc-ring-soft)]",
              ].join(" ")}
            >
              บันทึกธีม
            </button>

            <div className="mt-2 text-center">
              <p className="text-[11px] font-semibold text-[color:var(--idoc-muted)] opacity-90">
                แตะเพื่อบันทึก (หรือกด Enter)
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
