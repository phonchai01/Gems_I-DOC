import React, { useMemo } from "react";

// 1) ชุดสี (เหมือนเดิม)
const COLOR_PALETTE = [
  { bg: "#DBEAFE", text: "#1E40AF", border: "#3B82F6" },
  { bg: "#FEE2E2", text: "#991B1B", border: "#EF4444" },
  { bg: "#FEF9C3", text: "#854D0E", border: "#EAB308" },

  { bg: "#D1FAE5", text: "#065F46", border: "#10B981" },
  { bg: "#CFFAFE", text: "#155E75", border: "#06B6D4" },
  { bg: "#E0E7FF", text: "#3730A3", border: "#6366F1" },
  { bg: "#F5F3FF", text: "#5B21B6", border: "#8B5CF6" },

  { bg: "#FFEDD5", text: "#9A3412", border: "#F97316" },
  { bg: "#FCE7F3", text: "#9D174D", border: "#EC4899" },
  { bg: "#FFE4E6", text: "#9F1239", border: "#FB7185" },

  { bg: "#ECFCCB", text: "#365314", border: "#84CC16" },
  { bg: "#CCFBF1", text: "#134E4A", border: "#14B8A6" },
  { bg: "#FEF3C7", text: "#78350F", border: "#F59E0B" },
  { bg: "#F0FDF4", text: "#166534", border: "#22C55E" },

  { bg: "#F1F5F9", text: "#1E293B", border: "#64748B" },
  { bg: "#FAF7ED", text: "#451A03", border: "#78350F" },
];

interface Props {
  roleName: string;

  /** จำกัดความกว้าง เช่น "max-w-[120px]" */
  maxWidthClassName?: string;

  className?: string;

  /** true = ขึ้นบรรทัดได้, false = ตัด … */
  wrap?: boolean;

  /** ถ้ามี line-clamp plugin: 1-3 บรรทัด */
  clampLines?: 1 | 2 | 3;
}

export const RoleBadge: React.FC<Props> = ({
  roleName,
  maxWidthClassName,
  className,
  wrap = false,
  clampLines,
}) => {
  const safeName = useMemo(
    () => (roleName ?? "").trim() || "ไม่มีสิทธิ์",
    [roleName],
  );

  const theme = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < safeName.length; i++) {
      hash = safeName.charCodeAt(i) + ((hash << 5) - hash);
    }
    const idx = Math.abs(hash) % COLOR_PALETTE.length;
    return COLOR_PALETTE[idx];
  }, [safeName]);

  const wrapClasses = wrap
    ? [
        "whitespace-normal break-words leading-snug text-center",
        clampLines ? `line-clamp-${clampLines}` : "",
      ].join(" ")
    : "truncate whitespace-nowrap leading-none";

  return (
    <span
      title={safeName}
      aria-label={safeName}
      style={{
        backgroundColor: theme.bg,
        color: theme.text,
        borderColor: theme.border,
      }}
      className={[
        // ✅ เอาอยู่ทุก layout: flex/grid/column แคบ ๆ ก็หดได้
        "inline-flex items-center",
        "shrink min-w-0 max-w-full overflow-hidden",

        maxWidthClassName ?? "",

        // ✅ responsive แบบไหลตามจอ (ลดปัญหาตัวอักษรเบียด)
        "font-bold border shadow-sm transition-all rounded-full",
        "px-[clamp(0.4rem,0.9vw,0.95rem)]",
        "py-[clamp(0.12rem,0.35vw,0.45rem)]",
        "text-[clamp(10px,1.0vw,14px)]",

        wrapClasses,
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {safeName}
    </span>
  );
};
