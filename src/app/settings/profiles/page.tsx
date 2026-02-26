"use client";

import React, { useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import { API_CONFIG } from "@/api_config";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faUserCircle,
  faSave,
  faEdit,
  faIdCard,
  faEnvelope,
  faXmark,
  faBuilding,
  faUserShield,
} from "@fortawesome/free-solid-svg-icons";

interface ProfileForm {
  userId: number;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  role: string;
}

export default function ProfilePage() {
  const [form, setForm] = useState<ProfileForm | null>(null);
  const [originalForm, setOriginalForm] = useState<ProfileForm | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [loading, setLoading] = useState(true);

  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const apply = () => setIsMobile(mq.matches);
    apply();
    mq.addEventListener?.("change", apply);
    return () => mq.removeEventListener?.("change", apply);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);

    const loadProfile = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);

        const res = await fetch(`${API_CONFIG.BASE_URL.replace(/\/$/, "")}/Users/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const data = await res.json();

          const mapped: ProfileForm = {
            userId: Number(data.userId ?? 0),
            username: String(data.username ?? ""),
            firstName: String(data.firstName ?? ""),
            lastName: String(data.lastName ?? ""),
            email: String(data.email ?? ""),
            department: String(data.departmentName ?? "-"),
            role: String(data.roleName ?? "-"),
          };

          setForm(mapped);
          setOriginalForm(mapped);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [token]);

  const isDirty = useMemo(() => {
    if (!form || !originalForm) return false;
    return (
      form.username.trim() !== originalForm.username.trim() ||
      form.firstName.trim() !== originalForm.firstName.trim() ||
      form.lastName.trim() !== originalForm.lastName.trim()
    );
  }, [form, originalForm]);

  /* =========================
     SweetAlert Helpers (ใช้ global.css: idoc-swal-*)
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
      title: "บันทึกข้อมูลเรียบร้อย",
    });
  };

  const alertInfo = (title: string, text?: string) =>
    Swal.fire({
      icon: "info",
      title,
      text,
      customClass: {
        popup: "idoc-swal-popup",
        title: "idoc-swal-title",
        htmlContainer: "idoc-swal-html",
        confirmButton: "idoc-swal-confirm",
      },
      buttonsStyling: false,
    });

  const alertError = (title: string, text?: string) =>
    Swal.fire({
      icon: "error",
      title,
      text,
      customClass: {
        popup: "idoc-swal-popup",
        title: "idoc-swal-title",
        htmlContainer: "idoc-swal-html",
        confirmButton: "idoc-swal-confirm",
      },
      buttonsStyling: false,
    });

  const handleSave = async () => {
    if (!form || !token) return;

    if (!isDirty) {
      return alertInfo("ยังไม่มีการเปลี่ยนแปลง", "แก้ไขข้อมูลก่อน แล้วค่อยกดบันทึก");
    }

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

      const res = await fetch(`${API_CONFIG.BASE_URL.replace(/\/$/, "")}/Users/update-profile`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username: form.username.trim(),
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
        }),
      });

      Swal.close();

      if (res.ok) {
        setOriginalForm(form);
        setIsEditing(false);
        showSuccessToast();
      } else {
        alertError("ผิดพลาด", "บันทึกไม่สำเร็จ");
      }
    } catch (e) {
      console.error(e);
      Swal.close();
      alertError("ข้อผิดพลาด", "การเชื่อมต่อล้มเหลว");
    }
  };

  const onCancelEdit = () => {
    setIsEditing(false);
    setForm(originalForm);
  };

  const onStartEdit = () => {
    setIsEditing(true);
    setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 50);
  };

  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  return (
    <div
      className={[
        "relative min-h-screen w-full px-4 sm:px-8 py-5 sm:py-10 outline-none overflow-hidden",
        " text-[color:var(--idoc-text)]",
      ].join(" ")}
    >
      {/* ✅ Background: ใช้ของ global.css */}
      <div className="page-bg fixed inset-0 -z-10 pointer-events-none" />

      <main className="relative z-10 mx-auto flex w-full max-w-[1700px] flex-col gap-10 px-0 py-0 lg:py-0">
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
          {/* HEADER */}
          <header
            className={[
              "border-b px-5 sm:px-6 py-4 sm:py-6",
              "border-[color:var(--idoc-border)]",
              "idoc-header-gradient",
              "warp-in",
            ].join(" ")}
            style={delay(80)}
          >
            <div className="flex items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3 group min-w-0">
                <div
                  className={[
                    "h-10 w-10 rounded-2xl border shadow-sm flex items-center justify-center shrink-0",
                    "bg-[color:var(--idoc-surface)] border-[color:var(--idoc-border)]",
                    "transition-transform duration-200 transform-gpu group-hover:scale-[1.06]",
                  ].join(" ")}
                >
                  <FontAwesomeIcon icon={faUserCircle} className="text-xl sm:text-2xl" />
                </div>

                <div className="min-w-0 transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight truncate">
                    โปรไฟล์
                  </h1>
                  <p className="text-[11px] sm:text-[13px] font-semibold truncate text-[color:var(--idoc-muted)]">
                    จัดการข้อมูลส่วนตัวของคุณ
                  </p>
                </div>
              </div>

              {/* Desktop actions */}
              <div className="hidden sm:flex items-center gap-3">
                {isEditing && (
                  <button
                    onClick={onCancelEdit}
                    className={[
                      "px-5 py-2 rounded-full border",
                      "border-[color:var(--idoc-border)] bg-[color:var(--idoc-surface)] text-[color:var(--idoc-text)] font-extrabold",
                      "shadow-sm transition-all duration-200 transform-gpu",
                      "hover:-translate-y-[1px] hover:shadow-md active:scale-95",
                      "focus:outline-none focus:ring-4 focus:ring-[color:var(--idoc-ring-soft)]",
                      "flex items-center gap-2",
                    ].join(" ")}
                  >
                    <FontAwesomeIcon icon={faXmark} className="text-sm opacity-70" />
                    ยกเลิก
                  </button>
                )}

                <button
                  onClick={isEditing ? handleSave : onStartEdit}
                  disabled={isEditing && !isDirty}
                  className={[
                    "px-6 py-2 rounded-full text-[color:var(--idoc-on-brand)] font-extrabold",
                    "shadow-[0_14px_34px_rgba(0,0,0,0.18)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.35)]",
                    "transition-all duration-200 transform-gpu",
                    "hover:-translate-y-[1px] hover:shadow-[0_18px_44px_rgba(0,0,0,0.22)]",
                    "active:scale-95 focus:outline-none focus:ring-4 focus:ring-[color:var(--idoc-ring-soft)]",
                    "flex items-center gap-2",
                    isEditing && !isDirty
                      ? "bg-[color:var(--idoc-brand-soft)] cursor-not-allowed opacity-80"
                      : "bg-[color:var(--idoc-brand)] hover:bg-[color:var(--idoc-brand-hover)]",
                  ].join(" ")}
                >
                  <FontAwesomeIcon icon={isEditing ? faSave : faEdit} className="text-sm" />
                  {isEditing ? "บันทึก" : "แก้ไข"}
                </button>
              </div>
            </div>

            <div className="mt-4 sm:mt-5 h-[1px] w-full bg-[color:var(--idoc-divider)]" />
          </header>

          {/* CONTENT */}
          <section
            className="sticky-safe p-4 sm:p-10 bg-transparent"
            onKeyDown={(e) => e.key === "Enter" && isEditing && handleSave()}
            tabIndex={0}
          >
            {/* Summary */}
            <div
              className={[
                "warp-in mb-4 sm:mb-8 mx-auto w-full max-w-[1100px]",
                "rounded-[2rem] border",
                "border-[color:var(--idoc-border)] bg-[color:var(--idoc-surface)]/90 backdrop-blur-sm",
                "shadow-[0_10px_34px_rgba(0,0,0,0.08)]",
                "px-4 sm:px-6 py-4",
              ].join(" ")}
              style={delay(140)}
            >
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl border flex items-center justify-center shrink-0 bg-[color:var(--idoc-surface-2)] border-[color:var(--idoc-border)]">
                  <FontAwesomeIcon icon={faIdCard} className="text-[color:var(--idoc-brand)]" />
                </div>

                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-extrabold truncate">
                    {loading ? "กำลังโหลด..." : form?.username || "-"}
                  </div>
                  <div className="text-[11px] sm:text-[13px] font-semibold truncate text-[color:var(--idoc-muted)]">
                    {loading ? " " : form?.email || "-"}
                  </div>
                </div>

                <div className="ml-auto hidden sm:flex items-center gap-2">
                  <span className="inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-extrabold border-[color:var(--idoc-border)] bg-[color:var(--idoc-surface)]/70 text-[color:var(--idoc-muted)]">
                    {isEditing ? "EDIT MODE" : "VIEW MODE"}
                  </span>

                  {isEditing && (
                    <span
                      className={[
                        "inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-extrabold",
                        isDirty
                          ? "border-[color:var(--idoc-brand-soft)] bg-[color:var(--idoc-brand-soft)] text-[color:var(--idoc-text)]"
                          : "border-[color:var(--idoc-border)] bg-[color:var(--idoc-surface)]/70 text-[color:var(--idoc-muted)]",
                      ].join(" ")}
                    >
                      {isDirty ? "CHANGED" : "NO CHANGES"}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Cards */}
            <div className="warp-in" style={delay(180)}>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-8">
                <InfoCard title="ข้อมูลบัญชี" icon={faIdCard} delayMs={260} isEditing={isEditing}>
                  <FormGroup
                    label="Username"
                    value={form?.username || ""}
                    disabled={!isEditing || loading}
                    onChange={(e) =>
                      setForm((prev) => (prev ? { ...prev, username: e.target.value } : prev))
                    }
                    hint={isEditing ? "แก้ไขได้" : "กดแก้ไขเพื่อเปลี่ยนข้อมูล"}
                    loading={loading}
                  />

                  <ReadOnlyRow icon={faBuilding} label="แผนก" value={form?.department || "-"} loading={loading} />
                  <ReadOnlyRow icon={faUserShield} label="บทบาท" value={form?.role || "-"} loading={loading} />
                </InfoCard>

                <InfoCard title="ข้อมูลส่วนบุคคล" icon={faUserCircle} delayMs={320} isEditing={isEditing}>
                  <FormGroup
                    label="ชื่อ"
                    value={form?.firstName || ""}
                    disabled={!isEditing || loading}
                    onChange={(e) =>
                      setForm((prev) => (prev ? { ...prev, firstName: e.target.value } : prev))
                    }
                    hint={isEditing ? "แก้ไขได้" : "กดแก้ไขเพื่อเปลี่ยนข้อมูล"}
                    loading={loading}
                  />

                  <FormGroup
                    label="นามสกุล"
                    value={form?.lastName || ""}
                    disabled={!isEditing || loading}
                    onChange={(e) =>
                      setForm((prev) => (prev ? { ...prev, lastName: e.target.value } : prev))
                    }
                    hint={isEditing ? "แก้ไขได้" : "กดแก้ไขเพื่อเปลี่ยนข้อมูล"}
                    loading={loading}
                  />

                  <ReadOnlyRow
                    icon={faEnvelope}
                    label="อีเมล"
                    value={form?.email || "-"}
                    hint="แก้ไขอีเมลต้องติดต่อผู้ดูแลระบบ"
                    loading={loading}
                  />
                </InfoCard>
              </div>
            </div>
          </section>

          {/* FOOTER */}
          <footer className="px-5 sm:px-10 py-4 border-t flex justify-center bg-[color:var(--idoc-surface)]/70 border-[color:var(--idoc-border)]">
            <p className="text-[12px] font-semibold tracking-tight text-center text-[color:var(--idoc-muted)]">
              หากต้องการแก้ไข แผนก หรือ อีเมล โปรดติดต่อผู้ดูแลระบบ
            </p>
          </footer>
        </div>
      </main>

      {/* Mobile Sticky Actions */}
      {isMobile && (
        <div className="fixed inset-x-0 bottom-0 z-50 px-4 pb-4">
          <div
            className={[
              "warp-in mx-auto max-w-[1700px]",
              "rounded-2xl border backdrop-blur-md p-3",
              "border-[color:var(--idoc-border)] bg-[color:var(--idoc-surface)]/92",
              "shadow-[var(--idoc-shadow)] dark:shadow-[var(--idoc-shadow-dark)]",
            ].join(" ")}
            style={delay(360)}
          >
            {!isEditing ? (
              <button
                onClick={onStartEdit}
                className={[
                  "w-full px-8 py-3 rounded-full",
                  "bg-[color:var(--idoc-brand)] hover:bg-[color:var(--idoc-brand-hover)]",
                  "text-[color:var(--idoc-on-brand)] font-extrabold text-[16px]",
                  "shadow-[0_14px_34px_rgba(0,0,0,0.16)]",
                  "transition-all duration-200 transform-gpu active:scale-95",
                  "focus:outline-none focus:ring-4 focus:ring-[color:var(--idoc-ring-soft)]",
                  "flex items-center justify-center gap-2",
                ].join(" ")}
              >
                <FontAwesomeIcon icon={faEdit} />
                แก้ไขข้อมูล
              </button>
            ) : (
              <div className="flex gap-3">
                <button
                  onClick={onCancelEdit}
                  className={[
                    "w-1/3 px-4 py-3 rounded-full border",
                    "border-[color:var(--idoc-border)] bg-[color:var(--idoc-surface)] text-[color:var(--idoc-text)] font-extrabold text-[14px]",
                    "shadow-sm transition-all duration-200 transform-gpu active:scale-95",
                    "focus:outline-none focus:ring-4 focus:ring-[color:var(--idoc-ring-soft)]",
                    "flex items-center justify-center gap-2",
                  ].join(" ")}
                >
                  <FontAwesomeIcon icon={faXmark} />
                  ยกเลิก
                </button>

                <button
                  onClick={handleSave}
                  disabled={!isDirty || loading}
                  className={[
                    "flex-1 px-6 py-3 rounded-full font-extrabold text-[16px]",
                    "shadow-[0_14px_34px_rgba(0,0,0,0.16)]",
                    "transition-all duration-200 transform-gpu active:scale-95",
                    "focus:outline-none focus:ring-4 focus:ring-[color:var(--idoc-ring-soft)]",
                    "flex items-center justify-center gap-2",
                    !isDirty || loading
                      ? "bg-[color:var(--idoc-brand-soft)] cursor-not-allowed opacity-80 text-[color:var(--idoc-text)]"
                      : "bg-[color:var(--idoc-brand)] hover:bg-[color:var(--idoc-brand-hover)] text-[color:var(--idoc-on-brand)]",
                  ].join(" ")}
                >
                  <FontAwesomeIcon icon={faSave} />
                  บันทึก
                </button>
              </div>
            )}

            <div className="mt-2 text-center">
              <p className="text-[11px] font-semibold opacity-90 text-[color:var(--idoc-muted)]">
                {isEditing ? (isDirty ? "มีการแก้ไขแล้ว" : "ยังไม่เปลี่ยนแปลง") : " "}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================
   UI Components
========================= */
function InfoCard({
  title,
  icon,
  children,
  delayMs,
  isEditing,
}: {
  title: string;
  icon: any;
  children: React.ReactNode;
  delayMs: number;
  isEditing: boolean;
}) {
  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  return (
    <div
      className={[
        "warp-in group relative overflow-hidden",
        "rounded-[2rem] sm:rounded-[2.5rem] border",
        "border-[color:var(--idoc-border)] bg-[color:var(--idoc-surface)]/90 backdrop-blur-sm",
        "p-5 sm:p-7",
        "shadow-[0_14px_44px_rgba(0,0,0,0.08)] dark:shadow-[0_14px_44px_rgba(0,0,0,0.35)]",
        "transition-all duration-250 transform-gpu",
        "hover:-translate-y-[2px] hover:shadow-[0_18px_60px_rgba(0,0,0,0.12)] dark:hover:shadow-[0_18px_60px_rgba(0,0,0,0.55)]",
        "hover:ring-4 hover:ring-[color:var(--idoc-ring-soft)]",
      ].join(" ")}
      style={delay(delayMs)}
    >
      {/* glow (ใช้ token เป็นหลัก ไม่ต้อง hardcode สีจัด) */}
      <div className="pointer-events-none absolute -top-24 -right-24 h-[240px] w-[240px] rounded-full blur-[70px] bg-[color:var(--idoc-brand-soft)]/60" />
      <div className="pointer-events-none absolute -bottom-28 -left-28 h-[260px] w-[260px] rounded-full blur-[80px] bg-[color:var(--idoc-brand-soft)]/35" />

      <div className="flex items-center justify-between gap-3 border-b pb-3 border-[color:var(--idoc-divider)]">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={[
              "h-11 w-11 rounded-2xl border shadow-sm shrink-0 flex items-center justify-center",
              "border-[color:var(--idoc-border)] bg-[color:var(--idoc-surface)]",
              "transition-transform duration-200 transform-gpu group-hover:scale-[1.06]",
            ].join(" ")}
          >
            <FontAwesomeIcon icon={icon} className="text-xl text-[color:var(--idoc-brand)]" />
          </div>

          <div className="min-w-0">
            <h2 className="text-[12px] sm:text-sm font-extrabold uppercase tracking-[0.16em] truncate text-[color:var(--idoc-text-2)]">
              {title}
            </h2>
            <p className="text-[11px] sm:text-xs font-semibold truncate text-[color:var(--idoc-muted)]">
              {isEditing ? "Editing enabled" : "Read only"}
            </p>
          </div>
        </div>

        <div
          className={[
            "h-8 px-3 rounded-full border text-xs font-extrabold shrink-0 flex items-center",
            isEditing
              ? "border-[color:var(--idoc-brand-soft)] bg-[color:var(--idoc-brand-soft)] text-[color:var(--idoc-text)]"
              : "border-[color:var(--idoc-border)] bg-[color:var(--idoc-surface)]/70 text-[color:var(--idoc-muted)]",
          ].join(" ")}
        >
          {isEditing ? "EDIT" : "VIEW"}
        </div>
      </div>

      <div className="mt-5 space-y-5">{children}</div>
    </div>
  );
}

function FormGroup({
  label,
  value,
  onChange,
  disabled,
  hint,
  loading,
}: {
  label: string;
  value: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  disabled: boolean;
  hint?: string;
  loading?: boolean;
}) {
  const showSkeleton = loading && !value;

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[13px] sm:text-[14px] font-extrabold ml-1 text-[color:var(--idoc-text-2)]">
        {label}
      </label>

      {showSkeleton ? (
        <div className="h-11 sm:h-12 rounded-2xl border border-[color:var(--idoc-border)] bg-[color:var(--idoc-surface-2)] animate-pulse" />
      ) : (
        <input
          value={value}
          onChange={onChange}
          disabled={disabled}
          className={[
            "w-full h-11 sm:h-12 px-4 sm:px-5 rounded-2xl border text-[15px] sm:text-[16px] outline-none",
            "transition-all duration-200 transform-gpu",
            disabled
              ? "bg-[color:var(--idoc-surface-2)] text-[color:var(--idoc-muted)] border-[color:var(--idoc-border)] cursor-not-allowed font-semibold"
              : "bg-[color:var(--idoc-surface)] border-[color:var(--idoc-border-2)] text-[color:var(--idoc-text)] font-extrabold shadow-sm",
            !disabled
              ? "hover:-translate-y-[1px] hover:shadow-md hover:border-[color:var(--idoc-border)] focus:border-[color:var(--idoc-brand)] focus:ring-4 focus:ring-[color:var(--idoc-brand-soft)]"
              : "",
          ].join(" ")}
        />
      )}

      {hint ? (
        <p className="text-[11px] sm:text-[12px] font-semibold ml-1 opacity-90 text-[color:var(--idoc-muted)]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function ReadOnlyRow({
  icon,
  label,
  value,
  hint,
  loading,
}: {
  icon: any;
  label: string;
  value: string;
  hint?: string;
  loading?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between ml-1">
        <div className="flex items-center gap-2">
          <span className="text-[13px] sm:text-[14px] font-extrabold text-[color:var(--idoc-text-2)]">
            {label}
          </span>
          <FontAwesomeIcon icon={icon} className="text-[12px] text-[color:var(--idoc-muted)]" />
        </div>
      </div>

      {loading ? (
        <div className="h-11 sm:h-12 rounded-2xl border border-[color:var(--idoc-border)] bg-[color:var(--idoc-surface-2)] animate-pulse" />
      ) : (
        <div
          className={[
            "w-full h-11 sm:h-12 px-4 sm:px-5 rounded-2xl border flex items-center",
            "bg-[color:var(--idoc-surface-2)] border-[color:var(--idoc-border)]",
            "text-[14px] sm:text-[15px] font-extrabold text-[color:var(--idoc-muted)]",
          ].join(" ")}
        >
          {value || "-"}
        </div>
      )}

      {hint ? (
        <p className="text-[11px] sm:text-[12px] font-semibold ml-1 opacity-90 text-[color:var(--idoc-muted)]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
