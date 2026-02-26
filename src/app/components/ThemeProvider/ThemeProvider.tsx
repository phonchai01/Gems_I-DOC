"use client";

import { useEffect } from "react";

const STORAGE_KEY = "app-theme";
type ThemeId = "light" | "dark";

function applyTheme(theme: ThemeId) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");

  // ช่วยให้ input/scrollbar/etc. ไปตามโหมด
  root.style.colorScheme = theme === "dark" ? "dark" : "light";
}

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // 1) apply จาก localStorage ตอนเปิดเว็บ
    const saved = (localStorage.getItem(STORAGE_KEY) as ThemeId) || "light";
    applyTheme(saved);

    // 2) รับ event จากหน้า theme (เปลี่ยนทันทีในแท็บเดียวกัน)
    const onThemeChange = (e: Event) => {
      const theme = (e as CustomEvent<ThemeId>).detail || "light";
      applyTheme(theme);
    };
    window.addEventListener("idoc-theme-change", onThemeChange as EventListener);

    // 3) เผื่อกรณีเปลี่ยนจากอีกแท็บ (storage event จะยิงเฉพาะข้ามแท็บ)
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      const theme = (e.newValue as ThemeId) || "light";
      applyTheme(theme);
    };
    window.addEventListener("storage", onStorage);

    return () => {
      window.removeEventListener("idoc-theme-change", onThemeChange as EventListener);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return <>{children}</>;
}
