// src/app/manual/page.tsx
"use client";

import React, { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBook,
  faFilePdf,
  faInfoCircle,
  faCheckCircle,
  faProjectDiagram,
  faCloudUploadAlt,
  faLock,
} from "@fortawesome/free-solid-svg-icons";
import { ChevronDown } from "lucide-react";

export default function ManualPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // ✅ มือถือ: พับ/ขยาย เพื่อลดการเลื่อน (ไม่ลบอนิเมชั่น)
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const apply = () => setIsMobile(mq.matches);
    apply();
    mq.addEventListener?.("change", apply);
    return () => mq.removeEventListener?.("change", apply);
  }, []);

  // ✅ Print: บังคับเปิด details ทุกอันเวลาพิมพ์
  const [isPrinting, setIsPrinting] = useState(false);
  useEffect(() => {
    const before = () => setIsPrinting(true);
    const after = () => setIsPrinting(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  /* ============================================================
    ✅ ตัวช่วย “จัดข้อความให้สวย + ทำหัวข้อเป็นกล่องกดได้”
  ============================================================ */
  const renderInlineBold = (text: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      const m = part.match(/^\*\*([^*]+)\*\*$/);
      if (m) {
        return (
          <strong
            key={i}
            className="font-extrabold text-[color:var(--hc-text-strong)]"
          >
            {m[1]}
          </strong>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };

  const renderBlock = (block: string, key: string | number) => {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const isOrdered =
      lines.length > 1 && lines.every((l) => /^\d+\.\s+/.test(l));
    const isBulleted =
      lines.length > 1 && lines.every((l) => /^(-|•)\s+/.test(l));

    if (isOrdered) {
      return (
        <ol key={key} className="list-decimal pl-6 space-y-1.5 text-sm sm:text-base">
          {lines.map((l, i) => (
            <li key={i} className="leading-relaxed text-[color:var(--hc-text-body)]">
              {renderInlineBold(l.replace(/^\d+\.\s+/, ""))}
            </li>
          ))}
        </ol>
      );
    }

    if (isBulleted) {
      return (
        <ul key={key} className="list-disc pl-6 space-y-1.5 text-sm sm:text-base">
          {lines.map((l, i) => (
            <li key={i} className="leading-relaxed text-[color:var(--hc-text-body)]">
              {renderInlineBold(l.replace(/^(-|•)\s+/, ""))}
            </li>
          ))}
        </ul>
      );
    }

    const paragraph = lines.join(" ");
    return (
      <p key={key} className="leading-relaxed text-sm sm:text-base text-[color:var(--hc-text-body)]">
        {renderInlineBold(paragraph)}
      </p>
    );
  };

  const renderRichText = (text: string, isMobile: boolean) => {
    const rawBlocks = (text || "")
      .trim()
      .split(/\n{2,}/g)
      .map((b) => b.trim())
      .filter(Boolean);

    const isHeadingBlock = (b: string) => /^\*\*[^*]+\*\*$/.test(b.trim());
    const stripBold = (b: string) =>
      b.trim().replace(/^\*\*/, "").replace(/\*\*$/, "");

    const sections: { title: string; blocks: string[] }[] = [];
    const preBlocks: string[] = [];
    let current: { title: string; blocks: string[] } | null = null;

    for (const b of rawBlocks) {
      if (isHeadingBlock(b)) {
        if (current) sections.push(current);
        current = { title: stripBold(b), blocks: [] };
      } else {
        if (current) current.blocks.push(b);
        else preBlocks.push(b);
      }
    }
    if (current) sections.push(current);

    if (sections.length === 0) {
      return <div className="space-y-3">{rawBlocks.map((b, i) => renderBlock(b, i))}</div>;
    }

    return (
      <div className="space-y-3">
        {preBlocks.length > 0 && (
          <div className="space-y-3">{preBlocks.map((b, i) => renderBlock(b, `pre-${i}`))}</div>
        )}

        <div className="space-y-3">
          {sections.map((sec, si) => (
            <details
              key={si}
              className="group"
              open={isPrinting || !isMobile}
            >
              <summary className="list-none cursor-pointer select-none">
                <div
                  className={[
                    "rounded-2xl border border-[color:var(--hc-card-border)] bg-[color:var(--hc-card-bg)] backdrop-blur-sm",
                    "shadow-[0_8px_22px_rgba(20,10,0,0.06)]",
                    "px-3 py-2 sm:px-5 sm:py-4",
                    "flex items-center justify-between gap-3",
                    "transition-all duration-200 transform-gpu",
                    "hover:-translate-y-[1px]",
                    "hover:shadow-[0_14px_34px_rgba(20,10,0,0.10)]",
                    "hover:ring-4 hover:ring-[color:var(--hc-soft-ring)]",
                  ].join(" ")}
                >
                  <div className="min-w-0">
                    <div className="text-[13px] leading-snug sm:text-[15px] font-extrabold text-[color:var(--hc-text-strong)]">
                      {sec.title}
                    </div>
                    <div className="text-[10px] mt-0.5 sm:text-xs sm:mt-1 text-[color:var(--hc-text-muted)] font-medium">
                      แตะเพื่อดูรายละเอียด
                    </div>
                  </div>

                  <ChevronDown className="h-4 w-4 sm:h-5 sm:w-5 text-[color:var(--hc-text-muted)] opacity-70 transition-transform duration-200 group-open:rotate-180" />
                </div>
              </summary>

              <div className="mt-3 sm:mt-4 px-1 sm:px-2">
                <div className="rounded-2xl border border-[color:var(--hc-box-border)] bg-[color:var(--hc-box-bg)] p-4 sm:p-5 space-y-3">
                  {sec.blocks.map((b, i) => renderBlock(b, `sec-${si}-${i}`))}
                </div>
              </div>
            </details>
          ))}
        </div>
      </div>
    );
  };

  const ITEMS = [
    {
      title: "I-DOC คืออะไร?",
      desc: `
🗂️ **I-DOC คืออะไร?**  
I-DOC (Integrated Document Control System) คือ  
ระบบจัดการเอกสารอิเล็กทรอนิกส์ส่วนกลาง  
ที่ช่วยให้องค์กรจัดเก็บ ควบคุม และบริหารเอกสารได้อย่างเป็นระบบ

────────────────────

✨ **ประโยชน์ที่ได้รับ**
- ลดการใช้กระดาษ
- ลดความซ้ำซ้อนของไฟล์
- ลดความเสี่ยงข้อมูลสูญหาย
- ตรวจสอบย้อนหลังได้ง่าย

────────────────────

⭐ **จุดเด่นของ I-DOC**
- 📁 จัดเก็บเอกสารตามโฟลเดอร์และแผนก
- 🔐 ควบคุมสิทธิ์ตามบทบาทผู้ใช้งาน
- 🤝 แชร์เอกสารและทำงานร่วมกันได้
- 📝 มีสถานะเอกสารควบคุมก่อนเผยแพร่

────────────────────

📂 **โครงสร้างเอกสาร**
- 👤 **เอกสารส่วนตัว**  
  เห็นเฉพาะผู้สร้าง เหมาะกับไฟล์ส่วนบุคคล

- 🏢 **เอกสารระดับแผนก**  
  สมาชิกในแผนกเห็นตามสิทธิ์ที่ได้รับ

- 🌐 **เอกสารส่วนกลาง**  
  ทุกคนในองค์กรเข้าถึงได้  
  เหมาะกับนโยบาย / คู่มือ / ประกาศ

────────────────────

🔑 **แนวคิดสำคัญ**
> “เห็นเท่าที่ควรเห็น”  
ผู้ใช้งานจะเข้าถึงเอกสารได้เฉพาะสิทธิ์ที่ได้รับ  
เพื่อความปลอดภัยและการทำงานที่เป็นระบบ
`,
      icon: faInfoCircle,
      iconWrap:
        "bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:border-blue-500/20",
      accentBar: "bg-blue-500",
      badge: "พื้นฐาน",
      badgeCls:
        "bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:border-blue-500/20",
      hoverRing: "hover:ring-blue-200/70 dark:hover:ring-blue-500/20",
    },
    {
      title: "ขั้นตอนการอัปโหลดไฟล์",
      desc: `
☁️ **ภาพรวมการอัปโหลด**
การอัปโหลดไฟล์ใน I-DOC  
ควรเริ่มจากการจัดโครงสร้างโฟลเดอร์ให้เหมาะสม  
เพื่อให้ค้นหาและใช้งานได้ง่ายในระยะยาว

────────────────────

🅰️ **A) การสร้างโฟลเดอร์**
1. กดปุ่ม **สร้างโฟลเดอร์**
2. กรอกข้อมูลและกดยืนยัน

**กำหนดประเภทโฟลเดอร์**
- 🏢 แผนกของฉัน → สมาชิกแผนกเห็นตามสิทธิ์
- 👤 ส่วนตัว → เห็นเฉพาะผู้สร้าง
- 🌐 ส่วนกลาง → ทุกคนเข้าถึงได้

────────────────────

🅱️ **B) การอัปโหลดไฟล์**
1. เลือกโฟลเดอร์ปลายทาง
2. กดอัปโหลดและเลือกไฟล์
3. ใส่ชื่อและคำอธิบาย
4. กดยืนยัน

────────────────────

📍 **ตำแหน่งจัดเก็บ**
- ค่าเริ่มต้น: อยู่ใน “ไม่มีโฟลเดอร์ครอบ”
- ไฟล์ของเรา → จัดการได้ตามสิทธิ์
- ไฟล์ผู้อื่น → ใช้ได้ตามสิทธิ์ที่ได้รับ

────────────────────

💡 **Tip**
อย่าปล่อยไฟล์ไว้โดยไม่จัดโฟลเดอร์นานเกินไป  
ควรย้ายเข้าโฟลเดอร์ที่เหมาะสมเมื่อพร้อม
`,
      icon: faCloudUploadAlt,
      iconWrap:
        "bg-amber-50 text-amber-800 border-amber-100 dark:bg-amber-500/10 dark:text-amber-200 dark:border-amber-500/20",
      accentBar: "bg-amber-500",
      badge: "Upload",
      badgeCls:
        "bg-amber-50 text-amber-800 border-amber-100 dark:bg-amber-500/10 dark:text-amber-200 dark:border-amber-500/20",
      hoverRing: "hover:ring-amber-200/70 dark:hover:ring-amber-500/20",
    },
    {
      title: "ระบบอนุมัติเอกสาร",
      desc: `
✅ **ระบบอนุมัติเอกสาร**
I-DOC ใช้สถานะเอกสาร (Document Status)  
เพื่อควบคุมคุณภาพก่อนเผยแพร่ใช้งานจริง

────────────────────

📌 **สถานะเอกสาร**
- 📝 **Draft** → ร่าง / แก้ไขได้
- ⏳ **Pending** → รอตรวจสอบ
- ❌ **Rejected** → ต้องแก้ไขก่อนส่งใหม่
- ✔️ **Approved** → พร้อมใช้งาน

────────────────────

🔄 **ขั้นตอนการทำงาน**
1. อัปโหลดเอกสาร
2. ส่งอนุมัติ (Draft → Pending)
3. ผู้อนุมัติพิจารณา
4. เผยแพร่ใช้งาน

────────────────────

🔁 **กรณีถูก Rejected**
1. อ่านเหตุผล
2. แก้ไขเอกสาร
3. ส่งใหม่อีกครั้ง

────────────────────

💡 **Tip**
ตรวจชื่อ คำอธิบาย และโฟลเดอร์ให้ถูกต้อง  
จะช่วยให้อนุมัติได้รวดเร็วขึ้น
`,
      icon: faCheckCircle,
      iconWrap:
        "bg-emerald-50 text-emerald-800 border-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-200 dark:border-emerald-500/20",
      accentBar: "bg-emerald-500",
      badge: "Workflow",
      badgeCls:
        "bg-emerald-50 text-emerald-800 border-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-200 dark:border-emerald-500/20",
      hoverRing: "hover:ring-emerald-200/70 dark:hover:ring-emerald-500/20",
    },
    {
      title: "ความปลอดภัยของข้อมูล",
      desc: `
🔐 **ความปลอดภัยของข้อมูล**
I-DOC ออกแบบมาเพื่อให้ข้อมูล  
เข้าถึงอย่างเหมาะสมและปลอดภัย

────────────────────

🛡️ **ระดับสิทธิ์**
- 👁️ View → ดู / ดาวน์โหลด
- ✏️ Edit → แก้ไขเอกสาร
- 🤝 Share → แชร์และกำหนดสิทธิ์ต่อ

────────────────────

📤 **การแชร์เอกสาร**
- เจ้าของเอกสารกำหนดสิทธิ์ได้
- ควรแชร์ตามความจำเป็น (Need-to-know)

────────────────────

✅ **แนวทางใช้งานให้ปลอดภัย**
- ตั้งชื่อโฟลเดอร์ให้ชัด
- ตรวจสิทธิ์ก่อนแชร์ทุกครั้ง
- เอกสารส่วนตัวเก็บในโฟลเดอร์ส่วนตัว
- พบความผิดปกติแจ้ง Admin ทันที

────────────────────

ℹ️ **หมายเหตุ**
- ผู้ใช้แก้ข้อมูลพื้นฐานได้บางส่วน
- เปลี่ยนบทบาท/แผนก ต้องติดต่อ Admin
- มีศูนย์ช่วยเหลือและคู่มือให้ใช้งาน
`,
      icon: faLock,
      iconWrap:
        "bg-rose-50 text-rose-800 border-rose-100 dark:bg-rose-500/10 dark:text-rose-200 dark:border-rose-500/20",
      accentBar: "bg-rose-500",
      badge: "Security",
      badgeCls:
        "bg-rose-50 text-rose-800 border-rose-100 dark:bg-rose-500/10 dark:text-rose-200 dark:border-rose-500/20",
      hoverRing: "hover:ring-rose-200/70 dark:hover:ring-rose-500/20",
    },
  ] as const;

  return (
    <div className="relative min-h-screen w-full px-4 sm:px-8 pt-5 sm:py-10 pb-28 sm:pb-10 outline-none overflow-hidden">
      {/* ✅ Background เต็มจอ */}
      <div className="page-bg fixed inset-0 -z-10 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--hc-bg-from)] via-[var(--hc-bg-via)] to-[var(--hc-bg-to)]" />
        <div className="absolute inset-0 opacity-[var(--hc-grid-opacity)] bg-[radial-gradient(circle_at_1px_1px,var(--hc-grid-dot)_1px,transparent_0)] bg-[size:18px_18px]" />
        <div className="absolute -top-24 -right-24 h-[520px] w-[520px] rounded-full bg-[color:var(--hc-blob-1)] blur-[120px]" />
        <div className="absolute -bottom-28 -left-28 h-[520px] w-[520px] rounded-full bg-[color:var(--hc-blob-2)] blur-[130px]" />
        <div className="absolute top-[30%] left-[55%] h-[420px] w-[420px] rounded-full bg-[color:var(--hc-blob-3)] blur-[140px]" />
        <div className="absolute inset-0 opacity-[var(--hc-vignette-opacity)] bg-[radial-gradient(ellipse_at_center,transparent_45%,var(--hc-vignette)_120%)]" />
      </div>

      {/* ✅ Container 1700 */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1700px] flex-col gap-6 sm:gap-10 px-0 py-0 lg:py-0">
        <div
          className={[
            "main-card w-full overflow-hidden rounded-[2.25rem] sm:rounded-[2.5rem] border border-[color:var(--hc-card-border)]",
            "bg-[color:var(--hc-card-bg)] backdrop-blur-md",
            "shadow-[var(--hc-card-shadow)]",
            "transition-all duration-300 transform-gpu",
            "hover:shadow-[var(--hc-card-shadow-hover)] hover:-translate-y-[2px]",
            "warp-in",
          ].join(" ")}
          style={delay(0)}
        >
          {/* Header */}
          <header
            className={[
              "no-print border-b border-[color:var(--hc-header-border)]",
              "bg-gradient-to-r from-[var(--hc-header-from)] via-[var(--hc-header-via)] to-[var(--hc-header-to)]",
              "text-[color:var(--hc-header-text)]",
              "px-5 sm:px-6 py-4 sm:py-6",
              "transition-all duration-300 warp-in",
            ].join(" ")}
            style={delay(80)}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3 group">
                <div
                  className={[
                    "h-10 w-10 rounded-2xl border shadow-sm",
                    "bg-[color:var(--hc-header-icon-bg)] border-[color:var(--hc-header-icon-border)]",
                    "flex items-center justify-center",
                    "transition-transform duration-200 transform-gpu",
                    "group-hover:scale-[1.06]",
                  ].join(" ")}
                >
                  <FontAwesomeIcon icon={faBook} className="text-xl sm:text-2xl" />
                </div>

                <div className="transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[color:var(--hc-header-title)]">
                    User Manual
                  </h1>
                  <p className="text-xs sm:text-[13px] font-semibold text-[color:var(--hc-header-subtitle)]">
                    คู่มือการใช้งานระบบ I-DOC
                  </p>
                </div>
              </div>

              {/* ✅ Desktop เท่านั้น */}
              <a
                href="/Manual_I_DOC.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className={[
                  "hidden sm:inline-flex px-5 sm:px-6 py-2 rounded-full font-bold shadow-md",
                  "bg-[color:var(--hc-header-cta-bg)] text-[color:var(--hc-header-cta-text)] border border-[color:var(--hc-header-cta-border)]",
                  "hover:bg-[color:var(--hc-header-cta-bg-hover)] transition-all duration-200",
                ].join(" ")}
              >
                <span className="flex items-center gap-2 text-sm">
                  <FontAwesomeIcon icon={faFilePdf} />
                  ดาวน์โหลดคู่มือ
                </span>
              </a>
            </div>

            <div className="mt-4 sm:mt-5 h-[1px] w-full bg-[color:var(--hc-header-divider)]" />
          </header>

          {/* Content */}
          <section className="p-4 sm:p-10 space-y-4 sm:space-y-6 bg-[color:var(--hc-section-bg)]">
            {/* Manual items */}
            {ITEMS.map((item, idx) => (
              <div
                key={idx}
                className={[
                  "manual-section group relative overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] border border-[color:var(--hc-panel-border)]",
                  "bg-[color:var(--hc-panel-bg)]",
                  "shadow-sm",
                  "transition-all duration-250 transform-gpu",
                  "hover:-translate-y-[2px] hover:shadow-[0_18px_44px_rgba(20,10,0,0.12)]",
                  "hover:ring-4 hover:ring-[color:var(--hc-soft-ring)]",
                  item.hoverRing,
                  "warp-in",
                ].join(" ")}
                style={delay(220 + idx * 90)}
              >
                <div
                  className={[
                    "accent-bar absolute left-0 top-0 h-full w-1.5",
                    item.accentBar,
                    "transition-all duration-250 group-hover:w-2",
                  ].join(" ")}
                />
                <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(ellipse_at_top,rgba(209,139,52,0.14),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.10),transparent_60%)]" />

                <details open={isPrinting || !isMobile} className="relative">
                  <summary className="cursor-pointer select-none">
                    <div className="flex items-start sm:items-center justify-between gap-3 p-4 sm:p-8 pl-5 sm:pl-7">
                      <div className="flex gap-4 min-w-0">
                        <div
                          className={[
                            "preview-icon w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border shadow-sm flex items-center justify-center shrink-0",
                            item.iconWrap,
                            "transition-all duration-200 transform-gpu",
                            "group-hover:scale-[1.08] group-hover:-rotate-1",
                          ].join(" ")}
                        >
                          <FontAwesomeIcon icon={item.icon} className="text-xl sm:text-2xl" />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="manual-title text-lg sm:text-xl font-extrabold text-[color:var(--hc-text-strong)] transition-colors duration-200">
                              <span className="hidden print-index">{idx + 1}. </span>
                              {item.title}
                            </h3>

                            <span
                              className={[
                                "badge-pill inline-flex items-center rounded-full border px-3 py-1 text-[10px] sm:text-[11px] font-bold tracking-wide",
                                item.badgeCls,
                                "transition-all duration-200 transform-gpu group-hover:scale-[1.03]",
                              ].join(" ")}
                            >
                              {item.badge}
                            </span>
                          </div>

                          <p className="text-[11px] sm:hidden text-[color:var(--hc-text-muted)] font-medium mt-1">
                            แตะเพื่อดูรายละเอียด
                          </p>
                        </div>
                      </div>

                      <ChevronDown className="h-5 w-5 text-[color:var(--hc-text-muted)] opacity-70 transition-transform duration-200 group-open:rotate-180 mt-1 sm:mt-0" />
                    </div>
                  </summary>

                  <div className="px-5 sm:px-8 pb-5 sm:pb-8 pl-5 sm:pl-7">
                    <div className="manual-content text-sm sm:text-base text-[color:var(--hc-text-body)] leading-relaxed transition-colors duration-200 group-hover:text-[color:var(--hc-text-body-hover)] whitespace-pre-wrap">
                      {renderRichText(item.desc, isMobile)}
                    </div>
                  </div>
                </details>
              </div>
            ))}

            {/* Workflow */}
            <div
              className={[
                "manual-section group overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] border border-[color:var(--hc-panel-border)]",
                "bg-gradient-to-br from-[var(--hc-panel-bg)] to-[var(--hc-panel-bg-2)]",
                "shadow-sm transition-all duration-250 transform-gpu",
                "hover:-translate-y-[2px] hover:shadow-[0_18px_44px_rgba(20,10,0,0.12)]",
                "hover:ring-4 hover:ring-[color:var(--hc-soft-ring)]",
                "warp-in",
              ].join(" ")}
              style={delay(220 + ITEMS.length * 90 + 70)}
            >
              <details open={isPrinting || !isMobile} className="relative group">
                <summary className="cursor-pointer select-none">
                  <div className="flex items-center justify-between gap-3 p-4 sm:p-8">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={[
                          "no-print inline-flex h-10 w-10 items-center justify-center rounded-2xl",
                          "border border-[color:var(--hc-tip-border)] bg-white shadow-sm",
                          "transition-all duration-200 transform-gpu group-hover:scale-[1.06]",
                        ].join(" ")}
                      >
                        <FontAwesomeIcon icon={faProjectDiagram} className="text-[color:var(--hc-accent-bar)]" />
                      </span>

                      <div className="min-w-0">
                        <h3 className="manual-title text-lg sm:text-xl font-extrabold text-[color:var(--hc-text-strong)] transition-colors duration-200">
                          ลำดับการทำงาน (Workflow)
                        </h3>
                        <p className="text-[11px] sm:text-xs text-[color:var(--hc-text-muted)] font-medium">
                          แตะเพื่อดูขั้นตอนแบบสรุป
                        </p>
                      </div>
                    </div>

                    <ChevronDown className="h-5 w-5 text-[color:var(--hc-text-muted)] opacity-70 transition-transform duration-200 group-open:rotate-180" />
                  </div>
                </summary>

                <div className="px-4 sm:px-8 pb-5 sm:pb-8">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { title: "อัปโหลดเอกสาร", sub: "เลือกไฟล์ + ใส่รายละเอียด + เลือกโฟลเดอร์" },
                      { title: "ส่งอนุมัติ", sub: "ตรวจทาน แล้วส่ง (Draft → Pending)" },
                      { title: "พิจารณาอนุมัติ", sub: "ผู้อนุมัติพิจารณา (Approve / Reject)" },
                      { title: "เผยแพร่/ใช้งาน", sub: "เผยแพร่ให้ผู้มีสิทธิ์เห็นและใช้งาน" },
                    ].map((s, i) => (
                      <div
                        key={i}
                        className={[
                          "group/step flex items-center gap-3 p-4 rounded-2xl border border-[color:var(--hc-box-border)]",
                          "bg-[color:var(--hc-box-bg-strong)]",
                          "shadow-[0_6px_16px_rgba(20,10,0,0.06)]",
                          "transition-all duration-200 transform-gpu",
                          "hover:scale-[1.01] hover:-translate-y-[1px]",
                          "hover:shadow-[0_14px_30px_rgba(20,10,0,0.10)]",
                          "hover:ring-4 hover:ring-[color:var(--hc-soft-ring)]",
                        ].join(" ")}
                      >
                        <div
                          className="w-7 h-7 rounded-full text-white flex items-center justify-center font-extrabold text-xs transition-transform duration-200 group-hover/step:scale-[1.08]"
                          style={{ background: "var(--hc-step-badge-bg)" }}
                        >
                          {i + 1}
                        </div>

                        <div className="min-w-0">
                          <div className="text-sm font-extrabold text-[color:var(--hc-text-strong)]">
                            {s.title}
                          </div>
                          <div className="text-xs text-[color:var(--hc-text-muted)]">{s.sub}</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div
                    className="mt-4 sm:mt-5 rounded-2xl border p-4 transition-all duration-200 transform-gpu"
                    style={{
                      borderColor: "var(--hc-tip-border)",
                      background: "var(--hc-tip-bg)",
                    }}
                  >
                    <div className="text-sm font-extrabold text-[color:var(--hc-text-strong)]">Tip</div>
                    <div className="mt-1 text-xs text-[color:var(--hc-text-muted)]">
                      ถ้าส่งแล้วหาไม่เจอ ให้เช็คสถานะ (Draft/Pending/Rejected) และใช้ตัวกรองช่วยค้นหา
                    </div>
                  </div>
                </div>
              </details>
            </div>

            {/* Footer */}
            <footer
              className="no-print text-center pt-5 sm:pt-6 opacity-80 warp-in"
              style={delay(220 + ITEMS.length * 90 + 180)}
            >
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-[color:var(--hc-footer)]">
                I-DOC SYSTEM MANUAL 2026
              </p>
            </footer>
          </section>
        </div>
      </main>

      {/* ✅ Mobile Export Bar */}
      <div className="no-print fixed inset-x-0 bottom-0 z-30 sm:hidden">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[var(--hc-mobilebar-from)] via-[var(--hc-mobilebar-via)] to-transparent" />

        <div className="relative px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))]">
          <div className="mx-auto w-full max-w-[1700px] warp-in" style={delay(520)}>
            <div
              className="rounded-2xl border bg-[color:var(--hc-card-bg)] backdrop-blur-md p-3"
              style={{
                borderColor: "var(--hc-card-border)",
                boxShadow: "var(--hc-mobilebar-shadow)",
              }}
            >
              <a
                href="/Manual_I_DOC.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className={[
                  "w-full flex items-center justify-center gap-2",
                  "px-6 py-3 rounded-full font-extrabold text-sm",
                  "transition-all duration-200 transform-gpu active:scale-95",
                  "focus-visible:outline-none focus-visible:ring-4",
                ].join(" ")}
                style={{
                  background: "var(--hc-primary-btn-bg)",
                  color: "var(--hc-primary-btn-text)",
                }}
                onMouseEnter={(e) =>
                  ((e.currentTarget.style.background = "var(--hc-primary-btn-bg-hover)"))
                }
                onMouseLeave={(e) =>
                  ((e.currentTarget.style.background = "var(--hc-primary-btn-bg)"))
                }
              >
                <FontAwesomeIcon icon={faFilePdf} />
                ดาวน์โหลดคู่มือ (PDF)
              </a>
              <div
                className="sr-only"
                style={{ outlineColor: "var(--hc-primary-btn-ring)" }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
