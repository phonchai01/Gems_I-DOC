"use client";

import React, { useEffect, useState } from "react";
import { X, UserPlus, Trash2, Shield, User } from "lucide-react";
import Swal from "sweetalert2";
import {
  folderPermissionService,
  FolderPermissionDto,
} from "../services/folderPermissionService";
import { API_CONFIG } from "@/api_config";
import { authFetch } from "@/lib/authFetch";

interface Props {
  folderId: number;
  folderName: string;
  isOpen: boolean;
  onClose: () => void;
}

interface UserDto {
  userId: number;
  userName: string;
}

function normalizeAccessLevel(raw?: string | null): "read" | "edit" | "share" {
  const s = String(raw ?? "").trim().toLowerCase();
  if (s === "view" || s === "read") return "read";
  if (s === "edit") return "edit";
  if (s === "share") return "share";
  // fallback กันค่าแปลกๆ เช่น write/manage
  if (s === "write") return "edit";
  if (s === "manage") return "share";
  return "read";
}

export default function FolderPermissionModal({
  folderId,
  folderName,
  isOpen,
  onClose,
}: Props) {
  const [permissions, setPermissions] = useState<FolderPermissionDto[]>([]);
  const [allUsers, setAllUsers] = useState<UserDto[]>([]);
  const [loading, setLoading] = useState(false);

  // ✅ ใช้ read/edit/share ให้ตรง backend
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedRole, setSelectedRole] = useState<"read" | "edit" | "share">(
    "read"
  );

  useEffect(() => {
    if (isOpen && folderId) {
      fetchPermissions();
      fetchAllUsers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, folderId]);

  const fetchPermissions = async () => {
    try {
      setLoading(true);
      const data = await folderPermissionService.getPermissions(folderId);

      // ✅ normalize กันค่าเก่า/ค่าเพี้ยน
      const fixed = (data ?? []).map((p) => ({
        ...p,
        accessLevel: normalizeAccessLevel(p.accessLevel),
      }));

      setPermissions(fixed);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAllUsers = async () => {
    try {
      // ✅ ถ้า API นี้ต้อง auth ให้ใช้ authFetch (ของเดิมใช้ fetch เฉยๆ อาจ 401)
      const res = await authFetch(API_CONFIG.USER_API);
      if (!res.ok) return;

      const data = await res.json();
      setAllUsers(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Error fetching users:", error);
    }
  };

  const handleAddPermission = async () => {
    if (!selectedUserId) {
      Swal.fire("แจ้งเตือน", "กรุณาเลือกผู้ใช้งาน", "warning");
      return;
    }

    try {
      await folderPermissionService.addPermission(
        folderId,
        parseInt(selectedUserId, 10),
        selectedRole // ✅ read/edit/share
      );

      Swal.fire({
        icon: "success",
        title: "สำเร็จ",
        text: "เพิ่มสิทธิ์เรียบร้อยแล้ว",
        timer: 1200,
        showConfirmButton: false,
      });

      setSelectedUserId("");
      await fetchPermissions();
    } catch (error: any) {
      Swal.fire("Error", error?.message || "ไม่สามารถเพิ่มสิทธิ์ได้", "error");
    }
  };

  const handleUpdatePermission = async (permissionId: number, newLevel: string) => {
    const level = normalizeAccessLevel(newLevel);
    try {
      await folderPermissionService.updatePermission(permissionId, level);

      setPermissions((prev) =>
        prev.map((p) =>
          p.permissionId === permissionId ? { ...p, accessLevel: level } : p
        )
      );
    } catch (error) {
      Swal.fire("Error", "แก้ไขไม่สำเร็จ", "error");
    }
  };

  const handleRemovePermission = async (permissionId: number) => {
    const result = await Swal.fire({
      title: "ยืนยันการลบ?",
      text: "ผู้ใช้งานนี้จะไม่สามารถเข้าถึงโฟลเดอร์ได้อีก",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบสิทธิ์",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "#d33",
    });

    if (!result.isConfirmed) return;

    try {
      await folderPermissionService.removePermission(permissionId);
      setPermissions((prev) => prev.filter((p) => p.permissionId !== permissionId));
      Swal.fire({
        icon: "success",
        title: "Deleted!",
        text: "ลบสิทธิ์เรียบร้อย",
        timer: 1200,
        showConfirmButton: false,
      });
    } catch (error) {
      Swal.fire("Error", "ลบไม่สำเร็จ", "error");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b flex justify-between items-center bg-gray-50/50">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Shield className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-800 leading-tight">
                จัดการสิทธิ์
              </h3>
              <p className="text-xs text-gray-500">{folderName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {/* Add User */}
          <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100 space-y-3">
            <h4 className="text-sm font-bold text-blue-800 flex items-center gap-2">
              <UserPlus className="w-4 h-4" /> เพิ่มผู้ใช้งานใหม่
            </h4>

            <div className="flex flex-col sm:flex-row gap-2">
              <select
                className="flex-1 p-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
              >
                <option value="">-- เลือกผู้ใช้งาน --</option>
                {allUsers.map((u) => (
                  <option key={u.userId} value={u.userId}>
                    {u.userName}
                  </option>
                ))}
              </select>

              <select
                className="w-full sm:w-40 p-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                value={selectedRole}
                onChange={(e) =>
                  setSelectedRole(normalizeAccessLevel(e.target.value))
                }
              >
                <option value="read">👀 อ่านเท่านั้น (read)</option>
                <option value="edit">✏️ แก้ไขได้ (edit)</option>
                <option value="share">🔗 แชร์/จัดการ (share)</option>
              </select>

              <button
                onClick={handleAddPermission}
                className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg text-sm font-semibold shadow-sm transition-all active:scale-95 whitespace-nowrap"
              >
                เพิ่มสิทธิ์
              </button>
            </div>
          </div>

          {/* Permission List */}
          <div>
            <h4 className="text-sm font-bold text-gray-700 mb-3 flex justify-between items-center">
              <span>ผู้ที่มีสิทธิ์เข้าถึง</span>
              <span className="text-xs font-normal text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                {permissions.length} คน
              </span>
            </h4>

            <div className="border border-gray-200 rounded-xl divide-y divide-gray-100 max-h-[300px] overflow-y-auto">
              {loading ? (
                <div className="p-8 text-center text-gray-400 text-sm">
                  กำลังโหลดข้อมูล...
                </div>
              ) : permissions.length === 0 ? (
                <div className="p-8 text-center text-gray-400 text-sm bg-gray-50/30">
                  ยังไม่มีการแชร์โฟลเดอร์นี้ให้ใคร
                </div>
              ) : (
                permissions.map((p) => {
                  const level = normalizeAccessLevel(p.accessLevel);
                  return (
                    <div
                      key={p.permissionId}
                      className="flex flex-col sm:flex-row sm:items-center justify-between p-3 hover:bg-gray-50 transition-colors gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center text-gray-600 shadow-sm border border-gray-200">
                          <User className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-800">
                            {p.userName}
                          </p>
                          <p className="text-[10px] text-gray-400">
                            ID: {p.userId}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-auto">
                        <select
                          className="cursor-pointer pl-3 pr-3 py-1.5 rounded-md text-xs font-semibold border"
                          value={level}
                          onChange={(e) =>
                            handleUpdatePermission(p.permissionId, e.target.value)
                          }
                        >
                          <option value="read">Read (read/view)</option>
                          <option value="edit">Edit</option>
                          <option value="share">Share</option>
                        </select>

                        <button
                          onClick={() => handleRemovePermission(p.permissionId)}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-all"
                          title="ลบสิทธิ์"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
