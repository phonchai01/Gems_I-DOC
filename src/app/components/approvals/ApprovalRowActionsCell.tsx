"use client";

import { useState, MouseEvent } from "react";
import { IconButton, Menu, MenuItem, Divider } from "@mui/material";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import Swal from "sweetalert2";

import { API_CONFIG } from "@/api_config";
import { authFetch } from "@/lib/authFetch";

export type ApprovalStatus = "Pending" | "Approved" | "Rejected";

export interface ApprovalActionRow {
  id: number;
  name: string;
  filePath?: string | null;
  status?: string | null;
}

interface Props<T extends ApprovalActionRow> {
  row: T;

  onView?: (row: T) => void;

  // ✅ เรียกหลังเปลี่ยนสถานะสำเร็จ (ให้หน้า parent refresh/เอาแถวออก)
  onStatusChanged?: (row: T, newStatus: ApprovalStatus) => void;

  showOpenFile?: boolean;
  showDownload?: boolean;
  showStatusChange?: boolean;
}

/* base URL สำหรับเปิดไฟล์ เช่น http://localhost:5263 */
const FILE_BASE_URL =
  API_CONFIG.BASE_URL.replace(/\/api\/?$/, "") || "http://localhost:5263";

/* base URL สำหรับเรียก API documents เช่น http://localhost:5263/api */
const API_BASE = API_CONFIG.BASE_URL || "http://localhost:5263/api";

export default function ApprovalRowActionsCell<T extends ApprovalActionRow>({
  row,
  onView,
  onStatusChanged,
  showOpenFile = true,
  showDownload = true,
  showStatusChange = true,
}: Props<T>) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  const handleOpen = (event: MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };
  const handleClose = () => setAnchorEl(null);

  const handleOpenFile = () => {
    if (!row.filePath) return;
    const url = `${FILE_BASE_URL}${row.filePath}`;
    window.open(url, "_blank");
  };

  const handleDownloadFile = async () => {
    if (!row.filePath) return;

    try {
      const fileUrl = `${FILE_BASE_URL}${row.filePath}`;
      const res = await fetch(fileUrl);
      if (!res.ok) {
        console.error("download error:", res.status, await res.text().catch(() => ""));
        return;
      }

      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);

      const safeName = (row.name || "document").toString().trim();
      const lastDotIndex = row.filePath.lastIndexOf(".");
      let filename = safeName;

      if (lastDotIndex !== -1 && lastDotIndex < row.filePath.length - 1) {
        const ext = row.filePath.substring(lastDotIndex + 1);
        filename = `${safeName}.${ext}`;
      }

      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = filename;

      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error("download exception:", err);
    }
  };

  const handleChangeStatus = async () => {
    handleClose();

    const inputOptions: Record<string, string> = {
      Pending: "Pending",
      Approved: "Approved",
      Rejected: "Rejected",
    };

    const result = await Swal.fire({
      title: "เปลี่ยนสถานะเอกสาร",
      input: "select",
      inputOptions,
      inputValue: (row.status as any) || "Pending",
      showCancelButton: true,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      reverseButtons: true,
      allowOutsideClick: false,
      width: 520,
    });

    if (!result.isConfirmed) return;

    const newStatus = result.value as ApprovalStatus;

    Swal.fire({
      title: "กำลังอัปเดตสถานะ...",
      allowOutsideClick: false,
      allowEscapeKey: false,
      didOpen: () => Swal.showLoading(),
    });

    const res = await authFetch(`${API_BASE}/documents/${row.id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });

    Swal.close();

    if (res.status === 401) {
      await Swal.fire("Session หมดอายุ", "กรุณาเข้าสู่ระบบใหม่", "warning");
      return;
    }
    if (res.status === 403) {
      await Swal.fire("ไม่มีสิทธิ์", "เฉพาะ Admin เท่านั้น", "warning");
      return;
    }
    if (res.status === 404) {
      await Swal.fire("ไม่พบเอกสาร", "เอกสารถูกลบหรือไม่พบในระบบ", "info");
      return;
    }
    if (!res.ok) {
      console.error("update status failed:", res.status, await res.text().catch(() => ""));
      await Swal.fire("ผิดพลาด", `อัปเดตไม่สำเร็จ (${res.status})`, "error");
      return;
    }

    await Swal.fire({
      icon: "success",
      title: "อัปเดตสถานะแล้ว",
      timer: 900,
      showConfirmButton: false,
    });

    onStatusChanged?.(row, newStatus);
  };

  return (
    <>
      <IconButton size="small" onClick={handleOpen} sx={{ padding: 0.5 }} aria-label="more">
        <MoreVertIcon fontSize="small" />
      </IconButton>

      <Menu anchorEl={anchorEl} open={open} onClose={handleClose}>
        {onView && (
          <MenuItem
            onClick={() => {
              handleClose();
              onView(row);
            }}
          >
            ดูรายละเอียด
          </MenuItem>
        )}

        {showOpenFile && row.filePath && (
          <MenuItem
            onClick={() => {
              handleClose();
              handleOpenFile();
            }}
          >
            เปิดไฟล์
          </MenuItem>
        )}

        {showDownload && row.filePath && (
          <MenuItem
            onClick={() => {
              handleClose();
              handleDownloadFile();
            }}
          >
            ดาวน์โหลดไฟล์
          </MenuItem>
        )}

        {showStatusChange && (
          <>
            <Divider />
            <MenuItem onClick={handleChangeStatus}>เปลี่ยนสถานะ</MenuItem>
          </>
        )}
      </Menu>
    </>
  );
}
