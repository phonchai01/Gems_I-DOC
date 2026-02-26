import type React from "react";
"use client";

import { useMemo, useState } from "react";

import { DataGrid, GridPaginationModel } from "@mui/x-data-grid";
import { useMediaQuery, TablePagination } from "@mui/material";

interface Props {
  rows: any[];
  columns: any[];
  pageSize: number;
  setPageSize: (n: number) => void;
}

export default function DocumentTable({
  rows,
  columns,
  pageSize,
  setPageSize,
}: Props) {
  const [page, setPage] = useState(0);

  const isMobile = useMediaQuery("(max-width:640px)");

  const handlePaginationModelChange = (m: GridPaginationModel) => {
    setPage(m.page);
    if (m.pageSize !== pageSize) {
      setPageSize(m.pageSize);
    }
  };

  // ✅ หา key/id ของ row 
  const getRowKey = (r: any, idx: number) =>
    r?.id ?? r?.documentId ?? r?.DocumentId ?? idx;

  // ✅ helper: หา field ที่น่าจะเป็นชื่อเอกสาร
  const fields = useMemo(
    () =>
      (Array.isArray(columns) ? columns : [])
        .map((c: any) => String(c?.field ?? ""))
        .filter(Boolean),
    [columns]
  );

  const pickField = (cands: string[]) => {
    const lower = new Set(fields.map((f) => f.toLowerCase()));
    for (const c of cands) {
      if (lower.has(c.toLowerCase())) {
        const real = fields.find((f) => f.toLowerCase() === c.toLowerCase());
        if (real) return real;
      }
    }
    return "";
  };

  const nameField = useMemo(() => {
    return (
      pickField(["title", "name", "documentName", "fileName"]) ||
      fields[0] ||
      ""
    );
  }, [fields]);

  const statusField = useMemo(
    () => pickField(["status", "Status"]),
    [fields]
  );
  const deptField = useMemo(
    () =>
      pickField([
        "departmentName",
        "department",
        "deptName",
        "DepartmentName",
      ]),
    [fields]
  );
  const accessField = useMemo(
    () => pickField(["accessLevel", "AccessLevel"]),
    [fields]
  );
  const createdField = useMemo(
    () => pickField(["createdAt", "CreatedAt", "uploadedAt", "UploadedAt"]),
    [fields]
  );

  // ✅ หา action column
  const actionCol = useMemo(() => {
    const cols = Array.isArray(columns) ? columns : [];
    const prefer = cols.find((c: any) =>
      String(c?.field ?? "").toLowerCase().includes("action")
    );
    if (prefer?.renderCell) return prefer;

    const prefer2 = cols.find((c: any) =>
      String(c?.field ?? "").toLowerCase().includes("menu")
    );
    if (prefer2?.renderCell) return prefer2;

    const last = [...cols]
      .reverse()
      .find((c: any) => typeof c?.renderCell === "function");
    return last?.renderCell ? last : null;
  }, [columns]);

  // ✅ แปลงค่า cell ให้เป็นข้อความ
  const getCellText = (col: any, row: any) => {
    try {
      const field = String(col?.field ?? "");
      const raw = row?.[field];

      // valueGetter
      if (typeof col?.valueGetter === "function") {
        const v = col.valueGetter({ row, field, value: raw } as any);
        return formatValue(v);
      }

      // valueFormatter
      if (typeof col?.valueFormatter === "function") {
        const v = col.valueFormatter({ value: raw, row, field } as any);
        return formatValue(v);
      }

      return formatValue(raw);
    } catch {
      return "";
    }
  };

  const formatValue = (v: any) => {
    if (v == null) return "";
    if (typeof v === "string") return v;
    if (typeof v === "number" || typeof v === "boolean") return String(v);
    if (typeof v === "object") {
      const s = String(v);
      return s === "[object Object]" ? "" : s;
    }
    return String(v);
  };

  // ✅ คอลัมน์ที่ใช้ “สรุปบนการ์ด”
  const mobileSummaryCols = useMemo(() => {
    if (!isMobile) return [];
    const cols = Array.isArray(columns) ? columns : [];

    const keepFields = new Set(
      [statusField, deptField, accessField, createdField].filter(Boolean)
    );

    const picked = cols.filter((c: any) => keepFields.has(String(c?.field ?? "")));

    if (picked.length === 0) {
      return cols
        .filter((c: any) => c !== actionCol)
        .slice(0, 3);
    }

    return picked.slice(0, 4);
  }, [isMobile, columns, statusField, deptField, accessField, createdField, actionCol]);

  // ✅ รายละเอียดทั้งหมด
  const mobileDetailCols = useMemo(() => {
    if (!isMobile) return [];
    const cols = Array.isArray(columns) ? columns : [];
    return cols.filter((c: any) => {
      const f = String(c?.field ?? "");
      if (!f) return false;
      if (f === nameField) return false;
      if (actionCol && c === actionCol) return false;
      return true;
    });
  }, [isMobile, columns, nameField, actionCol]);

  // ✅ paging สำหรับ card view
  const total = rows?.length ?? 0;
  const safePage = Math.max(0, Math.min(page, Math.floor(Math.max(0, total - 1) / Math.max(1, pageSize))));
  const startIdx = safePage * pageSize;
  const endIdx = startIdx + pageSize;
  const pageRows = (Array.isArray(rows) ? rows : []).slice(startIdx, endIdx);

  // ---------------------------------------------------------------------------
  // 📱 MOBILE VIEW (Themed)
  // ---------------------------------------------------------------------------
  if (isMobile) {
    return (
      <div className="w-full px-2 sm:px-4">
        {/* Main Card Container */}
        <div className="rounded-2xl border border-[var(--f-border)] bg-[var(--f-bg-card)] shadow-[var(--f-shadow)] overflow-hidden transition-colors">
          
          {/* Header */}
          <div className="px-4 py-3 border-b border-[var(--f-border)] bg-[var(--f-bg-subtle)]">
            <div className="flex items-center justify-between">
              <div className="text-xs font-extrabold tracking-widest text-[var(--f-text-muted)] uppercase">
                Documents
              </div>
              <div className="text-xs font-semibold text-[var(--f-text-main)]">
                {total.toLocaleString()} รายการ
              </div>
            </div>
          </div>

          {/* Body List */}
          <div className="p-3 space-y-3 bg-[var(--f-bg-subtle)]/30">
            {pageRows.map((r: any, idx: number) => {
              const key = getRowKey(r, startIdx + idx);

              const title =
                nameField ? (getCellText({ field: nameField }, r) || String(r?.[nameField] ?? "")) : "";

              // chip values
              const st = statusField ? getCellText({ field: statusField }, r) : "";
              const dp = deptField ? getCellText({ field: deptField }, r) : "";
              const ac = accessField ? getCellText({ field: accessField }, r) : "";

              // action node
              let actionNode: any = null;
              if (actionCol?.renderCell) {
                try {
                  const field = String(actionCol?.field ?? "actions");
                  const value = r?.[field];
                  actionNode = actionCol.renderCell({
                    id: key,
                    field,
                    value,
                    row: r,
                  } as any);
                } catch {
                  actionNode = null;
                }
              }

              return (
                <div
                  key={key}
                  className="rounded-2xl border border-[var(--f-border)] bg-[var(--f-bg-card)] shadow-sm overflow-hidden transition-colors"
                  draggable
                  onDragStart={(event: React.DragEvent<HTMLDivElement>) => {
                    const id = String(key);
                    event.dataTransfer.setData("application/my-app-doc-id", id);
                    event.dataTransfer.setData("text/plain", id);
                    event.dataTransfer.effectAllowed = "move";
                  }}
                >
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-[var(--f-text-main)] leading-snug">
                          <span className="line-clamp-2 break-words">{title || "—"}</span>
                        </div>

                        {/* Chips Area */}
                        <div className="mt-2 flex flex-wrap gap-2">
                          {st && (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border border-[var(--f-border)] bg-[var(--f-bg-subtle)] text-[var(--f-text-muted)]">
                              {st}
                            </span>
                          )}
                          {dp && (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border border-[var(--f-border)] bg-[var(--f-bg-card)] text-[var(--f-text-muted)]">
                              {dp}
                            </span>
                          )}
                          {ac && (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border border-[var(--f-border)] bg-[var(--f-bg-card)] text-[var(--f-text-muted)]">
                              {ac}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0">
                        {actionNode ? (
                          <div className="rounded-xl border border-[var(--f-border)] bg-[var(--f-bg-card)] shadow-sm p-1">
                            {actionNode}
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {/* Summary Columns */}
                    {mobileSummaryCols.length > 0 ? (
                      <div className="mt-3 space-y-1.5 border-t border-[var(--f-border)] pt-3 border-dashed">
                        {mobileSummaryCols
                          .filter((c: any) => String(c?.field ?? "") !== nameField)
                          .filter((c: any) => !(actionCol && c === actionCol))
                          .map((c: any) => {
                            const label = String(c?.headerName ?? c?.field ?? "").trim();
                            const value = getCellText(c, r);
                            if (!value) return null;

                            return (
                              <div
                                key={String(c?.field ?? label)}
                                className="flex items-start justify-between gap-3 text-xs"
                              >
                                <div className="text-[var(--f-text-muted)] font-medium min-w-[90px]">
                                  {label || "ข้อมูล"}
                                </div>
                                <div className="text-[var(--f-text-main)] font-semibold text-right break-words">
                                  {value}
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    ) : null}

                    {/* Collapsible Details */}
                    <details className="mt-2 group rounded-lg border border-[var(--f-border)] bg-[var(--f-bg-subtle)] overflow-hidden w-full max-w-sm">
                      <summary className="cursor-pointer select-none px-3 py-2 text-[11px] font-bold text-[var(--f-text-muted)] flex items-center justify-between outline-none group-open:bg-[var(--f-border)]/30 transition-colors">
                        <span>ดูรายละเอียด</span>
                        <span className="text-[var(--f-accent)] transition-transform group-open:rotate-180 text-base leading-none">⌄</span>
                      </summary>
                      
                      {/* ส่วนเนื้อหาที่ปรับให้แบนและชิดกันมากขึ้น */}
                      <div className="px-3 pb-2 pt-1 divide-y divide-[var(--f-border)]/50">
                        {mobileDetailCols
                          .filter((c: any) => !(actionCol && c === actionCol))
                          .map((c: any) => {
                            const label = String(c?.headerName ?? c?.field ?? "").trim();
                            const value = getCellText(c, r);

                            if (!label || !value) return null;

                            return (
                              <div
                                key={String(c?.field ?? label)}
                                className="flex justify-between items-baseline py-2 gap-4"
                              >
                                {/* Label: ตัวเล็ก ชิดซ้าย */}
                                <dt className="text-[10px] font-bold text-[var(--f-text-placeholder)] uppercase tracking-tight shrink-0">
                                  {label}
                                </dt>
                                
                                {/* Value: กระชับ ชิดขวา */}
                                <dd className="text-[11px] font-medium text-[var(--f-text-main)] text-right break-words line-clamp-2">
                                  {value}
                                </dd>
                              </div>
                            );
                          })}
                      </div>
                    </details>
                  </div>
                </div>
              );
            })}

            {total === 0 ? (
              <div className="py-12 text-center text-[var(--f-text-muted)]">
                ไม่มีข้อมูล
              </div>
            ) : null}
          </div>

          {/* Footer Pagination */}
          <div className="border-t border-[var(--f-border)] bg-[var(--f-bg-card)]">
            <TablePagination
              component="div"
              count={total}
              page={safePage}
              onPageChange={(_, p) => setPage(p)}
              rowsPerPage={pageSize}
              onRowsPerPageChange={(e) => {
                const n = Number(e.target.value || 10);
                setPage(0);
                setPageSize(n);
              }}
              rowsPerPageOptions={[5, 10, 20]}
              labelRowsPerPage="ต่อหน้า"
              sx={{
                color: "var(--f-text-muted)",
                "& .MuiTablePagination-toolbar": {
                  px: 1.5,
                },
                "& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows": {
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "var(--f-text-muted)",
                },
                "& .MuiSvgIcon-root": {
                  color: "var(--f-text-placeholder)",
                },
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 💻 DESKTOP VIEW (MUI DataGrid with CSS Variables)
  // ---------------------------------------------------------------------------
  return (
    <div className="w-full px-2 sm:px-4">
      <div className="rounded-xl overflow-hidden border border-[var(--f-border)] bg-[var(--f-bg-card)] shadow-sm">
        {/* Wrapper to fix layout issues */}
        <div style={{ height: 600, width: "100%" }}>
          <DataGrid
            rows={rows}
            columns={columns}
            pagination
            pageSizeOptions={[10, 20, 50, 100]}
            paginationModel={{ pageSize, page }}
            onPaginationModelChange={handlePaginationModelChange}
            disableColumnMenu
            disableRowSelectionOnClick
            slotProps={{
              row: {
                draggable: true,
                onDragStart: (event: React.DragEvent<HTMLDivElement>) => {
                  const id = event.currentTarget.getAttribute("data-id");
                  if (!id) return;
                  event.dataTransfer.setData("application/my-app-doc-id", id);
                  event.dataTransfer.setData("text/plain", id);
                  event.dataTransfer.effectAllowed = "move";
                },
              } as any,
            }}
            sx={{
              border: 0,
              "--DataGrid-rowHeight": "64px",
              fontFamily: "inherit",
              color: "var(--f-text-main)",

              // ✅ (เพิ่ม) ทาพื้นหลังให้ตัว DataGrid เองด้วย
              backgroundColor: "var(--f-bg-card)",

              // ✅ (เพิ่ม) กันพื้นหลังขาวใน element หลัก ๆ
              "& .MuiDataGrid-main": { backgroundColor: "var(--f-bg-card)" },
              "& .MuiDataGrid-virtualScroller": { backgroundColor: "var(--f-bg-card)" },
              "& .MuiDataGrid-virtualScrollerContent": { backgroundColor: "var(--f-bg-card)" }, // ✅ เพิ่ม
              "& .MuiDataGrid-virtualScrollerRenderZone": { backgroundColor: "var(--f-bg-card)" }, // ✅ เพิ่ม

              // ✅ overlay ตอน loading/empty
              "& .MuiDataGrid-overlay": { backgroundColor: "var(--f-bg-card)" },

              // Row Stripes
              "& .MuiDataGrid-row:nth-of-type(even)": {
                backgroundColor: "var(--f-bg-subtle)",
              },
              "& .MuiDataGrid-row:hover": {
                backgroundColor: "var(--f-bg-hover) !important",
              },

              // Headers
              "& .MuiDataGrid-columnHeaders": {
                backgroundColor: "var(--f-bg-subtle) !important",
                borderBottom: "1px solid var(--f-border)",
                height: 60,
              },
              "& .MuiDataGrid-columnHeaderTitle": {
                fontSize: "13px",
                fontWeight: 600,
                textTransform: "uppercase",
                color: "var(--f-text-muted)",
              },
              "& .MuiDataGrid-columnSeparator": {
                color: "var(--f-border)",
              },

              // Cells
              "& .MuiDataGrid-cell": {
                fontSize: "15px",
                color: "var(--f-text-main)",
                borderColor: "var(--f-border)",
              },

              // Footer
              "& .MuiDataGrid-footerContainer": {
                background: "var(--f-bg-subtle)",
                borderTop: "1px solid var(--f-border)",
                height: 64,
              },
              "& .MuiTablePagination-root": {
                color: "var(--f-text-muted)",
                fontSize: "14px",
              },
              "& .MuiSvgIcon-root": {
                color: "var(--f-text-placeholder) !important",
              },

              // (อันนี้จะได้/ไม่ได้ก็ได้)
              "& .MuiDataGrid-row": { cursor: "grab" },
              "& .MuiDataGrid-row:active": { cursor: "grabbing" },
            }}
          />
        </div>
      </div>
    </div>
  );
}