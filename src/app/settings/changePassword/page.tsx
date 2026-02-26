"use client";

import type React from "react";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEye, faEyeSlash, faLock } from "@fortawesome/free-solid-svg-icons";
import { API_CONFIG } from "@/api_config";

export default function ChangePasswordPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [show, setShow] = useState({
    old: false,
    new: false,
    confirm: false,
  });

  // ✅ UI มือถือ (sticky action)
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const apply = () => setIsMobile(mq.matches);
    apply();
    mq.addEventListener?.("change", apply);
    return () => mq.removeEventListener?.("change", apply);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  /* =========================
     SweetAlert Helpers
     - ใช้ token + class จาก global.css (idoc-swal-*)
  ========================= */
  const showSuccessToast = () => {
    const Toast = Swal.mixin({
      toast: true,
      position: "top-end",
      showConfirmButton: false,
      timer: 1500,
      timerProgressBar: true,
      customClass: {
        popup: "idoc-swal-popup rounded-xl shadow-lg",
        title: "idoc-swal-title",
        htmlContainer: "idoc-swal-html",
      },
    });

    Toast.fire({
      icon: "success",
      title: "บันทึกการแก้ไขเรียบร้อย",
    });
  };

  const alertError = (msg: string) =>
    Swal.fire({
      icon: "error",
      title: "ผิดพลาด",
      text: msg,
      customClass: {
        popup: "idoc-swal-popup",
        title: "idoc-swal-title",
        htmlContainer: "idoc-swal-html",
        confirmButton: "idoc-swal-confirm",
      },
      buttonsStyling: false,
    });

  const handleChange =
    (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
    };

  /* =========================
      SUBMIT
  ========================= */
  const handleSubmit = async () => {
    if (!form.oldPassword || !form.newPassword || !form.confirmPassword) {
      return alertError("กรุณากรอกรหัสผ่านให้ครบทุกช่อง");
    }

    if (form.oldPassword === form.newPassword) {
      return alertError("รหัสผ่านใหม่ต้องไม่ตรงกับรหัสผ่านเดิม");
    }

    if (form.newPassword !== form.confirmPassword) {
      return alertError("รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน");
    }

    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) return alertError("กรุณาเข้าสู่ระบบใหม่");

    try {
      Swal.fire({
        title: "กำลังบันทึก...",
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading(),
        customClass: {
          popup: "idoc-swal-popup",
          title: "idoc-swal-title",
          htmlContainer: "idoc-swal-html",
        },
      });

      const url = `${API_CONFIG.BASE_URL.replace(/\/$/, "")}/Users/change-password`;

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          oldPassword: form.oldPassword,
          newPassword: form.newPassword,
        }),
      });

      if (!res.ok) {
        Swal.close();

        const errorText = await res.text().catch(() => "");
        let message = "เปลี่ยนรหัสผ่านไม่สำเร็จ";

        try {
          const errorData = JSON.parse(errorText);
          message = (errorData?.message as string) || errorText || message;
        } catch {
          message = errorText || message;
        }

        return alertError(message);
      }

      Swal.close();
      showSuccessToast();
      setTimeout(() => router.back(), 1600);
    } catch {
      Swal.close();
      alertError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSubmit();
  };

  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  return (
    <div
      className={[
        "relative min-h-screen w-full px-4 sm:px-8 py-5 sm:py-10 outline-none overflow-hidden",
      ].join(" ")}
    >
      {/* ✅ Background: จาก global.css */}
      <div className="page-bg fixed inset-0 -z-10 pointer-events-none" />

      <main className="relative z-10 mx-auto flex w-full max-w-[1700px] flex-col px-0 py-0 lg:py-0">
        <div
          className={[
            "w-full overflow-hidden rounded-[2.25rem] sm:rounded-[2.5rem] border",
            "border-[color:var(--idoc-border)] bg-[color:var(--idoc-surface)] backdrop-blur-md",
            "shadow-[var(--idoc-shadow)] dark:shadow-[var(--idoc-shadow-dark)]",
            "transition-all duration-300 transform-gpu",
            "hover:shadow-[var(--idoc-shadow-hover)] dark:hover:shadow-[var(--idoc-shadow-dark-hover)]",
            "hover:-translate-y-[2px]",
            "warp-in",
          ].join(" ")}
          style={delay(0)}
        >
          <header
            className={[
              "border-b px-5 sm:px-6 py-4 sm:py-6",
              "border-[color:var(--idoc-border)]",
              "idoc-header-gradient",
              "warp-in",
            ].join(" ")}
            style={delay(80)}
          >
            <div className="flex items-center gap-3 group">
              <div
                className={[
                  "h-10 w-10 rounded-2xl border shadow-sm flex items-center justify-center",
                  "bg-[color:var(--idoc-surface)] border-[color:var(--idoc-border)]",
                  "transition-transform duration-200 transform-gpu group-hover:scale-[1.06]",
                ].join(" ")}
              >
                <FontAwesomeIcon icon={faLock} className="text-xl" />
              </div>

              <div className="transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight">
                  เปลี่ยนรหัสผ่าน
                </h1>
                <p className="text-[11px] sm:text-[13px] font-semibold text-[color:var(--idoc-muted)]">
                  ตั้งรหัสผ่านใหม่เพื่อความปลอดภัย
                </p>
              </div>
            </div>

            <div className="mt-4 sm:mt-5 h-[1px] w-full bg-[color:var(--idoc-divider)]" />
          </header>

          <section className="sticky-safe p-4 sm:p-12">
            <div
              className={[
                "mx-auto w-full max-w-[860px] lg:max-w-[980px]",
                "rounded-[2rem] sm:rounded-[2.25rem] border",
                "border-[color:var(--idoc-border)] bg-[color:var(--idoc-surface)] backdrop-blur-sm",
                "shadow-[0_14px_44px_rgba(0,0,0,0.10)] dark:shadow-[0_14px_44px_rgba(0,0,0,0.35)]",
                "px-4 sm:px-10 py-6 sm:py-8",
                "transition-all duration-250 transform-gpu",
                "hover:-translate-y-[2px]",
                "hover:shadow-[0_18px_60px_rgba(0,0,0,0.14)] dark:hover:shadow-[0_18px_60px_rgba(0,0,0,0.55)]",
                "hover:ring-4 hover:ring-[color:var(--idoc-ring-soft)]",
                "warp-in",
              ].join(" ")}
              style={delay(160)}
            >
              <div className="space-y-4 sm:space-y-6 warp-in" style={delay(220)}>
                <PasswordInput
                  label="รหัสผ่านเดิม"
                  value={form.oldPassword}
                  show={show.old}
                  onToggle={() => setShow((s) => ({ ...s, old: !s.old }))}
                  onChange={handleChange("oldPassword")}
                  onKeyDown={handleKeyDown}
                  autoComplete="current-password"
                />

                <PasswordInput
                  label="รหัสผ่านใหม่"
                  value={form.newPassword}
                  show={show.new}
                  onToggle={() => setShow((s) => ({ ...s, new: !s.new }))}
                  onChange={handleChange("newPassword")}
                  onKeyDown={handleKeyDown}
                  autoComplete="new-password"
                />

                <PasswordInput
                  label="ยืนยันรหัสผ่านใหม่"
                  value={form.confirmPassword}
                  show={show.confirm}
                  onToggle={() => setShow((s) => ({ ...s, confirm: !s.confirm }))}
                  onChange={handleChange("confirmPassword")}
                  onKeyDown={handleKeyDown}
                  autoComplete="new-password"
                />
              </div>

              <div className="mt-8 hidden sm:flex justify-end gap-3 warp-in" style={delay(300)}>
                <button
                  type="button"
                  onClick={handleSubmit}
                  className={[
                    "px-10 py-3 rounded-full",
                    "bg-[color:var(--idoc-brand)] hover:bg-[color:var(--idoc-brand-hover)]",
                    "text-[color:var(--idoc-on-brand)] font-extrabold text-[18px] sm:text-[20px]",
                    "shadow-[0_14px_34px_rgba(0,0,0,0.18)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.35)]",
                    "transition-all duration-200 transform-gpu",
                    "hover:-translate-y-[1px] hover:shadow-[0_18px_44px_rgba(0,0,0,0.22)]",
                    "active:scale-95",
                    "focus:outline-none focus:ring-4 focus:ring-[color:var(--idoc-ring-soft)]",
                  ].join(" ")}
                >
                  บันทึก
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>

      {isMobile && (
        <div className="fixed inset-x-0 bottom-0 z-50 px-4 pb-4">
          <div
            className={[
              "warp-in mx-auto max-w-[1700px]",
              "rounded-2xl border backdrop-blur-md p-3",
              "border-[color:var(--idoc-border)] bg-[color:var(--idoc-surface)]",
              "shadow-[var(--idoc-shadow)] dark:shadow-[var(--idoc-shadow-dark)]",
            ].join(" ")}
            style={delay(320)}
          >
            <button
              type="button"
              onClick={handleSubmit}
              className={[
                "w-full px-8 py-3 rounded-full",
                "bg-[color:var(--idoc-brand)] hover:bg-[color:var(--idoc-brand-hover)]",
                "text-[color:var(--idoc-on-brand)] font-extrabold text-[16px]",
                "shadow-[0_14px_34px_rgba(0,0,0,0.16)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.35)]",
                "transition-all duration-200 transform-gpu",
                "active:scale-95",
                "focus:outline-none focus:ring-4 focus:ring-[color:var(--idoc-ring-soft)]",
              ].join(" ")}
            >
              บันทึกการเปลี่ยนรหัสผ่าน
            </button>

            <div className="mt-2 text-center">
              <p className="text-[11px] font-semibold text-[color:var(--idoc-muted)]">
                กด Enter ก็ได้
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PasswordInput({
  label,
  value,
  onChange,
  show,
  onToggle,
  onKeyDown,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  show: boolean;
  onToggle: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  autoComplete?: string;
}) {
  const isNew = label.includes("ใหม่");

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <label className="text-[13px] sm:text-[16px] font-extrabold ml-1 text-[color:var(--idoc-text-2)]">
        {label}
      </label>

      <div className="relative w-full group">
        <input
          type={show ? "text" : "password"}
          value={value}
          onChange={onChange}
          onKeyDown={onKeyDown}
          autoComplete={autoComplete}
          className={[
            "w-full h-11 sm:h-14 rounded-2xl border",
            "px-4 sm:px-5 pr-12 sm:pr-14",
            "text-[16px] sm:text-[22px] font-extrabold",
            "shadow-sm transition-all duration-200 transform-gpu outline-none",
            "bg-[color:var(--idoc-surface)] text-[color:var(--idoc-text)] border-[color:var(--idoc-border-2)]",
            "hover:-translate-y-[1px] hover:shadow-md hover:border-[color:var(--idoc-border)]",
            "focus:border-[color:var(--idoc-brand)] focus:ring-4 focus:ring-[color:var(--idoc-brand-soft)]",
          ].join(" ")}
        />

        <button
          type="button"
          onClick={onToggle}
          className={[
            "absolute right-3 sm:right-4 top-1/2 -translate-y-1/2",
            "w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center",
            "rounded-xl transition-all duration-200 transform-gpu",
            "active:scale-95 focus:outline-none focus:ring-4 z-10",
            "text-[color:var(--idoc-muted)] hover:text-[color:var(--idoc-brand-hover)]",
            "group-hover:scale-[1.06] group-hover:bg-[color:var(--idoc-surface-2)]",
            "focus:ring-[color:var(--idoc-ring-soft)]",
          ].join(" ")}
          aria-label={show ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
        >
          <FontAwesomeIcon icon={show ? faEyeSlash : faEye} className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>
      </div>

      <div className="ml-1 text-[11px] sm:text-[12px] font-semibold text-[color:var(--idoc-muted)]">
        {isNew ? "แนะนำ: อย่างน้อย 8 ตัวอักษร" : " "}
      </div>
    </div>
  );
}
