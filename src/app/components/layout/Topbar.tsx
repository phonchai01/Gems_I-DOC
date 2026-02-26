"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LogOut, Loader2, Menu } from "lucide-react";

type TopbarProps = {
  onLogout?: () => void;
  onToggleSidebar?: () => void;
  onHoverSidebar?: () => void;
};

export default function Topbar({
  onLogout,
  onToggleSidebar,
  onHoverSidebar,
}: TopbarProps) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [isFirstLogin, setIsFirstLogin] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const hasPlayed = sessionStorage.getItem("topbar_played_final");
    if (!hasPlayed) {
      setIsFirstLogin(true);
      sessionStorage.setItem("topbar_played_final", "true");
    }
    setMounted(true);
  }, []);

  const handleLogout = (e: React.MouseEvent) => {
    e.preventDefault();
    if (loggingOut) return;

    setLoggingOut(true);
    sessionStorage.removeItem("topbar_played_final");

    setTimeout(() => {
      localStorage.removeItem("token");
      onLogout?.();
      router.push("/login");
    }, 300);
  };

  // ✅ กัน hydration flash
  if (!mounted) {
    return (
      <div
        className={[
          "h-[56px] sm:h-[70px] w-full",
          "bg-[color:var(--idoc-topbar-bg)] border-b border-[color:var(--idoc-topbar-border)]",
        ].join(" ")}
      />
    );
  }

  const isCoarsePointer =
    typeof window !== "undefined" &&
    window.matchMedia?.("(pointer: coarse)")?.matches;

  return (
      <header
        className={[
          "sticky top-0 z-[2000]",
          "w-full left-0 right-0", // ใช้แบบนี้แทน w-screen
          "h-[56px] sm:h-[70px]",
          "flex items-center justify-between",
          "px-3 sm:px-6",
          "border-b",
          "bg-[color:var(--idoc-topbar-bg)] border-[color:var(--idoc-topbar-border)]",
          "backdrop-blur-md",
          isFirstLogin ? "animate-header" : "",
        ].join(" ")}
      >

      <div className="flex items-center justify-between w-full">
        {/* LEFT */}
        <div className="flex items-center gap-3 sm:gap-6">
          {/* Menu button */}
          <button
            onClick={() => {
              onToggleSidebar?.();
              if (isCoarsePointer) onHoverSidebar?.();
            }}
            onMouseEnter={() => {
              if (!isCoarsePointer) onHoverSidebar?.();
            }}
            className={[
              "p-2 sm:p-3 rounded-xl border",
              "bg-[color:var(--idoc-topbar-btn-bg)] border-[color:var(--idoc-topbar-btn-border)]",
              "text-[color:var(--idoc-topbar-text)]",
              "hover:bg-white/70 dark:hover:bg-white/15",
              "transition-all active:scale-95 touch-manipulation",
              isFirstLogin ? "animate-menu-react" : "",
            ].join(" ")}
            aria-label="Toggle sidebar"
            type="button"
          >
            <Menu className="w-6 h-6 sm:w-7 sm:h-7" />
          </button>

          {/* Logo */}
          <div className={isFirstLogin ? "animate-logo" : ""}>
            <Link href="/documents" className="flex items-center gap-2 sm:gap-4">
              <div
                className={[
                  "w-9 h-9 sm:w-10 sm:h-10 rounded-xl",
                  "flex items-center justify-center",
                  "font-black text-xl sm:text-2xl",
                  "bg-[color:var(--idoc-topbar-logo-bg)] text-[color:var(--idoc-topbar-logo-text)]",
                ].join(" ")}
              >
                I
              </div>

              <span
                className={[
                  "text-[18px] sm:text-2xl font-black tracking-tighter leading-none",
                  "text-[color:var(--idoc-topbar-text)]",
                ].join(" ")}
              >
                DOC{" "}
                <span className="font-light opacity-60 dark:opacity-70">
                  SYSTEM
                </span>
              </span>
            </Link>
          </div>
        </div>

        {/* RIGHT */}
        <div className={isFirstLogin ? "animate-logout" : ""}>
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className={[
              "h-[40px] sm:h-[48px] px-3 sm:px-6 rounded-xl border",
              "bg-[color:var(--idoc-topbar-btn-bg)] border-[color:var(--idoc-topbar-btn-border)]",
              "text-[color:var(--idoc-topbar-text)] font-black",
              "text-[13px] sm:text-base",
              "transition-colors flex items-center gap-2 sm:gap-3",
              "active:scale-95 shadow-sm",
              "hover:bg-red-50 hover:text-red-700",
              "dark:hover:bg-red-500/15 dark:hover:text-red-200",
            ].join(" ")}
            aria-label="Logout"
            type="button"
          >
            {loggingOut ? (
              <Loader2 className="w-4.5 h-4.5 sm:w-5 sm:h-5 animate-spin" />
            ) : (
              <>
                <span className="hidden sm:inline">ออกจากระบบ</span>
                <LogOut className="w-5 h-5 sm:w-6 sm:h-6 opacity-80" />
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
