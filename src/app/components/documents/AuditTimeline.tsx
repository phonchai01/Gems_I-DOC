"use client";

import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import type { AuditLogDto } from "@/app/components/services/types/auditLog";
import { getAuditLogsByDocument } from "@/app/components/services/auditLogsApi";

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("th-TH");
}

export default function AuditTimeline({ documentId }: { documentId: number }) {
  const [logs, setLogs] = useState<AuditLogDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        setLoading(true);
        const data = await getAuditLogsByDocument(documentId, 200);
        if (alive) setLogs(data);
      } catch (e) {
        await Swal.fire({
          icon: "error",
          title: "โหลดประวัติไม่สำเร็จ",
          text: e instanceof Error ? e.message : "Unknown error",
        });
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [documentId]);

  if (loading) return <div className="text-sm opacity-70">Loading logs...</div>;
  if (logs.length === 0)
    return <div className="text-sm opacity-70">ยังไม่มีประวัติ</div>;

  return (
    <div className="space-y-2">
      {logs.map((x) => (
        <div
          key={x.logId}
          className="rounded-xl border border-white/10 bg-white/5 p-3 backdrop-blur"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="font-medium">{x.actionType}</div>
            <div className="text-xs opacity-70">{formatDate(x.timestamp)}</div>
          </div>
          <div className="text-sm opacity-80">
            โดย: {x.username ?? `UserId=${x.userId ?? "-"}`}
          </div>
          {x.details && (
            <div className="mt-1 text-sm opacity-90">{x.details}</div>
          )}
        </div>
      ))}
    </div>
  );
}
