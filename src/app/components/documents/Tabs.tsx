// src/app/components/documents/Tabs.tsx
"use client";

interface TabItem {
  id: string; // "latest" | "all" | "fix"
  label: string; // ข้อความบนปุ่ม
}

interface TabsProps {
  tabs: TabItem[];
  value: string; // activeTab
  counts: Record<string, number>;
  onChange: (id: string) => void;
}

export default function Tabs({ tabs, value, counts, onChange }: TabsProps) {
  return (
    <div className="flex items-center gap-3 bg-white/90 rounded-full px-3 py-2 shadow-[0_10px_30px_rgba(140,93,46,0.15)] backdrop-blur-sm">
      {tabs.map((tab) => {
        const isActive = value === tab.id;

        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`
              relative px-6 py-2.5 rounded-full text-sm font-semibold
              transition-all duration-200
              flex items-center gap-2
              ${
                isActive
                  ? "bg-[#d7a24f] text-white shadow-md"
                  : "text-[#5C4632] hover:bg-[#f4ead8]"
              }
            `}
          >
            {/* Label */}
            {tab.label}

            {/* Count Bubble */}
            <span
              className={`
                inline-flex items-center justify-center text-[11px] font-semibold
                px-2 py-0.5 rounded-full min-w-[26px]
                ${
                  isActive
                    ? "bg-white/30 text-white"
                    : "bg-[#ece2d5] text-[#5C4632]"
                }
              `}
            >
              {counts[tab.id] ?? 0}
            </span>

            {isActive && (
              <span
                className="
                  pointer-events-none
                  absolute
                  left-5 right-5
                  -bottom-1
                  h-[3px]
                  rounded-full
                  bg-white/70
                "
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
