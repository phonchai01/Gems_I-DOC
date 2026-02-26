/*===== bกล่อง Layout สำเร็จรูป เอาไว้จัดหน้าให้เป็นส่วน ๆ มีหัวข้อและปุ่มด้านขวา ======*/ 
"use client";

import { ReactNode } from "react";

interface SectionCardProps {
  title?: string;            // ชื่อหัวข้อด้านบน (ไม่บังคับ)
  children: ReactNode;       // เนื้อหาด้านใน
  className?: string;        // ใช้เพิ่มคลาสเฉพาะหน้า
  rightContent?: ReactNode;  // ปุ่มด้านขวา เช่น Add / Filter
}

export default function SectionCard({
  title,
  children,
  className = "",
  rightContent,
}: SectionCardProps) {
  return (
    <section
      className={`bg-white p-5 rounded-xl border border-[#EBE5DD] shadow-sm ${className}`}
    >

      {/* Header ของ Card */}
      {(title || rightContent) && (
        <div className="flex items-center justify-between mb-4">
          {title && <h2 className="text-xl font-bold text-[#5C4632]">{title}</h2>}
          {rightContent && <div>{rightContent}</div>}
        </div>
      )}

      {/*====================
             CONTENT
      ======================*/}
      <div className="text-[#5C4632]">{children}</div>
    </section>
  );
}
