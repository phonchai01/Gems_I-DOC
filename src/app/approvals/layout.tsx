// app/documents/layout.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

import Topbar from "@/app/components/layout/Topbar";
import Sidebar from "@/app/components/layout/Sidebar";

export default function DocumentsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [openSection, setOpenSection] = useState<string | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  /* ============================
     Check token (Auth Guard)
  ============================= */
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/login");
      return;
    }
    setIsCheckingAuth(false);
  }, [router]);

  /* ============================
     Loading While Checking Auth
  ============================= */
  if (isCheckingAuth) {
    return (
      <div className="text-[20px] w-full h-screen flex items-center justify-center text-[#5C4632] text-lg">
        กำลังตรวจสอบสิทธิ์...
      </div>
    );
  }

  const rootClass =
    "min-h-screen w-full bg-[#ffff] bg-cover bg-center relative";

  // ✅ เดิม pt-28 เพราะมี Topbar+Subbar
  // ตอนนี้เหลือ Topbar อย่างเดียว ปรับให้เหมาะ (อยากมาก/น้อยค่อยปรับได้)
  const mainClass =
    "relative z-[1] w-full max-w-[1800px] mx-auto pt-20 pb-20 px-6 sm:px-10";

  return (
    <div className={rootClass}>
      {/* TOPBAR (รวมปุ่ม ☰ แล้ว) */}
      <Topbar
        onToggleSidebar={() => setSidebarOpen((v) => !v)} // click = toggle
        onHoverSidebar={() => setSidebarOpen(true)} // hover = open
      />

      {/* SIDEBAR */}
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        openSection={openSection}
        toggleSection={(id) => setOpenSection(openSection === id ? null : id)}
      />

      {/* ❌ ลบ overlay ตรงนี้ เพราะ Sidebar ของคุณมี overlay อยู่แล้ว (z สูงกว่า) */}

      {/* MAIN CONTENT */}
      <main className={mainClass}>{children}</main>
    </div>
  );
}
