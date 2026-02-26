// app/layout.tsx
import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

import ThemeProvider from "./components/ThemeProvider/ThemeProvider";

export const metadata: Metadata = {
  title: "GEMs I-DOC",
  description: "Document Management System",
};

/* =====================
   FONT: Google Sans (หลัก)
===================== */
const googleSans = localFont({
  src: [
    { path: "./font/GoogleSans-Regular.ttf", weight: "400", style: "normal" },
    { path: "./font/GoogleSans-Italic.ttf", weight: "400", style: "italic" },
    { path: "./font/GoogleSans-Medium.ttf", weight: "500", style: "normal" },
    { path: "./font/GoogleSans-SemiBold.ttf", weight: "600", style: "normal" },
    { path: "./font/GoogleSans-Bold.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-google-sans",
  display: "swap",
});

/* =====================
   FONT: Noto Sans Thai (สำรองสำหรับภาษาไทย)
===================== */
const notoSansThai = localFont({
  src: [
    { path: "./font/NotoSansThai-Regular.ttf", weight: "400", style: "normal" },
    { path: "./font/NotoSansThai-Medium.ttf", weight: "500", style: "normal" },
    { path: "./font/NotoSansThai-SemiBold.ttf", weight: "600", style: "normal" },
  ],
  variable: "--font-noto-thai",
  display: "swap",
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="th"
      suppressHydrationWarning
      // ✅ เพิ่ม googleSans.variable เข้าไปใน className
      className={[
        "h-full",
        googleSans.variable,
        notoSansThai.variable,
      ].join(" ")}
    >
      <body 
        className={[
          "min-h-screen", 
          "antialiased",
          // ✅ บังคับใช้ Google Sans เป็นฟอนต์หลักที่ body
          "font-[family-name:var(--font-google-sans)]" 
        ].join(" ")}
      >
        <ThemeProvider>
          <div className="page-bg fixed inset-0 -z-10 pointer-events-none" />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}