// src/app/components/documents/Header.tsx

"use client";

export default function Header() {
  return (
    <div className="text-[20px] text-center space-y-6 pt-6">
      {/* หัวข้อ */}
      <h1 className="text-4xl md:text-5xl font-bold text-[#4A3320] tracking-wide">
        จัดการเอกสารทั้งหมด
      </h1>

      {/* ปุ่มอัปโหลด */}
      <label
        htmlFor="upload-input"
        className="
          inline-block px-10 py-3 rounded-full
          bg-[#D7A24F] hover:bg-[#C88F3F]
          text-white font-semibold text-lg shadow-md
          cursor-pointer transition-all active:scale-95
        "
      >
        อัปโหลดไฟล์
      </label>

      <input id="upload-input" type="file" multiple className="hidden" />
    </div>
  );
}
