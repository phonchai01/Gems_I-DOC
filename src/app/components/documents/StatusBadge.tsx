"use client";
import { CheckCircle2, Clock, XCircle, Upload, Pencil } from "lucide-react";

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const getStatusConfig = () => {
    switch (status.toLowerCase()) {
      case "approved":
        return {
          label: "อนุมัติแล้ว",
          icon: CheckCircle2,
          className: "text-[20px] bg-status-success-bg text-status-success border-status-success/20",
        };
      case "rejected":
        return {
          label: "ถูกปฏิเสธ",
          icon: XCircle,
          className: "text-[20px] bg-status-error-bg text-status-error border-status-error/20",
        };
      case "pending":
        return {
          label: "รอดำเนินการ",
          icon: Clock,
          className: "text-[20px] bg-status-warning-bg text-status-warning border-status-warning/20",
        };
            // ✅ เพิ่ม Draft
      case "draft":
        return {
          label: "ฉบับร่าง",
          icon: Pencil,
          className:
            "text-[20px] bg-slate-100 text-slate-700 border-slate-400/20",
          // หรือถ้าคุณมี token สีเอง: bg-status-draft-bg text-status-draft ...
        };
      case "uploaded":
      default:
        return {
          label: "อัปโหลดแล้ว",
          icon: Upload,
          className: "text-[20px] bg-amber-glow text-amber-warm border-amber-warm/20",
        };
    }
  };

  const { label, icon: Icon, className } = getStatusConfig();

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all duration-200 hover:scale-105 ${className}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}
