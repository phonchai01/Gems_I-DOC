"use client";

import { useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import { API_CONFIG } from "@/api_config";

import { Button } from "@/app/components/ui/button";

type FolderFromApi = {
  folderId: number;
  folderName: string;
  parentFolderId?: number | null;
  level?: number;
  fullPath?: string | null;
  departmentId?: number | null;
  isISO?: boolean;
};

function decodeJwtPayload(token: string): any | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const json = decodeURIComponent(
      atob(padded)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function getRoleFromPayload(payload: any): string {
  if (!payload) return "";
  // claim แบบทั่วไป
  if (typeof payload.role === "string") return payload.role;
  // claim แบบ ClaimTypes.Role
  const roleUri = "http://schemas.microsoft.com/ws/2008/06/identity/claims/role";
  if (typeof payload[roleUri] === "string") return payload[roleUri];
  // บางระบบอาจส่งเป็น array
  if (Array.isArray(payload.role)) return payload.role[0] ?? "";
  if (Array.isArray(payload[roleUri])) return payload[roleUri][0] ?? "";
  return "";
}

export default function DocumentFoldersAdminPage() {
  const [token, setToken] = useState<string | null>(null);

  // list
  const [folders, setFolders] = useState<FolderFromApi[]>([]);
  const [loading, setLoading] = useState(false);

  // form
  const [folderName, setFolderName] = useState("");
  const [parentFolderId, setParentFolderId] = useState<number | "">("");
  const [departmentId, setDepartmentId] = useState<number | "">("");
  const [isISO, setIsISO] = useState(false);

  useEffect(() => {
    const t = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    setToken(t);
  }, []);

  const isAdmin = useMemo(() => {
    if (!token) return false;
    const payload = decodeJwtPayload(token);
    const role = (getRoleFromPayload(payload) || "").toLowerCase();
    return role === "admin";
  }, [token]);

  const loadFolders = async () => {
    const t = localStorage.getItem("token");
    if (!t) {
      await Swal.fire("ยังไม่ล็อกอิน", "ไม่พบ token กรุณาเข้าสู่ระบบใหม่", "warning");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_CONFIG.Folder_API_URL}`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${t}`,
        },
      });

      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        await Swal.fire("โหลดโฟลเดอร์ไม่สำเร็จ", `${res.status}\n${txt}`, "error");
        return;
      }

      const data = (await res.json()) as FolderFromApi[];
      setFolders(Array.isArray(data) ? data : []);
    } catch (err: any) {
      await Swal.fire("ผิดพลาด", err?.message ?? "โหลดโฟลเดอร์ล้มเหลว", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!token) return;
    loadFolders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const createFolder = async () => {
    const t = localStorage.getItem("token");
    if (!t) {
      await Swal.fire("ยังไม่ล็อกอิน", "ไม่พบ token กรุณาเข้าสู่ระบบใหม่", "warning");
      return;
    }

    if (!folderName.trim()) {
      await Swal.fire("กรอกไม่ครบ", "กรุณากรอกชื่อโฟลเดอร์", "warning");
      return;
    }

    try {
      const body = {
        folderName: folderName.trim(),
        parentFolderId: parentFolderId === "" ? null : Number(parentFolderId),
        departmentId: departmentId === "" ? null : Number(departmentId),
        isISO: !!isISO,
      };

      const res = await fetch(`${API_CONFIG.Folder_API_URL}/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${t}`,
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        if (res.status === 403) {
          await Swal.fire("ไม่มีสิทธิ์", "เฉพาะ Admin เท่านั้นที่สร้างโฟลเดอร์ได้", "warning");
          return;
        }
        await Swal.fire("สร้างไม่สำเร็จ", `${res.status}\n${txt}`, "error");
        return;
      }

      await Swal.fire("สำเร็จ", "สร้างโฟลเดอร์เรียบร้อย", "success");

      // reset form
      setFolderName("");
      setParentFolderId("");
      setDepartmentId("");
      setIsISO(false);

      // reload list
      loadFolders();
    } catch (err: any) {
      await Swal.fire("ผิดพลาด", err?.message ?? "สร้างโฟลเดอร์ล้มเหลว", "error");
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-[#f9f4ec] p-8">
        <div className="mx-auto max-w-3xl rounded-2xl border border-[#ecdcc8] bg-white/90 p-6">
          <h1 className="text-xl font-bold text-[#5C4632]">จัดการโฟลเดอร์เอกสาร</h1>
          <p className="mt-2 text-sm text-[#8a7357]">กำลังตรวจสอบการล็อกอิน...</p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#f9f4ec] p-8">
        <div className="mx-auto max-w-3xl rounded-2xl border border-[#ecdcc8] bg-white/90 p-6">
          <h1 className="text-xl font-bold text-[#5C4632]">จัดการโฟลเดอร์เอกสาร</h1>
          <p className="mt-2 text-sm text-[#8a7357]">
            หน้านี้สำหรับ <b>Admin</b> เท่านั้น
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#f9f4ec]">
      <div className="fixed inset-0 -z-10 bg-gradient-to-br from-[#fff7ec] via-[#fdeccb] to-[#f8dab1] opacity-60" />

      <main className="mx-auto max-w-[1100px] px-6 py-10">
        <header className="mb-6">
          <h1 className="text-3xl font-bold text-[#5C4632]">📁 จัดการโฟลเดอร์เอกสาร</h1>
          <p className="mt-2 text-sm text-[#8a7357]">สร้างโฟลเดอร์ใหม่ (GET/POST เท่านั้น)</p>
        </header>

        {/* Create */}
        <section className="rounded-3xl border border-[#ecdcc8] bg-white/90 p-6 shadow-[0_18px_45px_rgba(92,70,50,0.10)]">
          <h2 className="text-lg font-semibold text-[#5C4632]">สร้างโฟลเดอร์</h2>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="space-y-1">
              <label className="text-sm font-medium text-[#5C4632]">ชื่อโฟลเดอร์</label>
              <input
                className="w-full rounded-xl border border-[#ecdcc8] bg-white px-3 py-2 text-sm outline-none focus:border-[#c88a41]"
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                placeholder="เช่น ISO / HR / รายงานประจำเดือน"
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-[#5C4632]">Parent Folder (ไม่บังคับ)</label>
              <select
                className="w-full rounded-xl border border-[#ecdcc8] bg-white px-3 py-2 text-sm outline-none focus:border-[#c88a41]"
                value={parentFolderId}
                onChange={(e) => setParentFolderId(e.target.value === "" ? "" : Number(e.target.value))}
              >
                <option value="">— ไม่มี (เป็น root) —</option>
                {folders.map((f) => (
                  <option key={f.folderId} value={f.folderId}>
                    {f.fullPath || f.folderName}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-[#5C4632]">DepartmentId (ไม่บังคับ)</label>
              <input
                type="number"
                className="w-full rounded-xl border border-[#ecdcc8] bg-white px-3 py-2 text-sm outline-none focus:border-[#c88a41]"
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value === "" ? "" : Number(e.target.value))}
                placeholder="ใส่เลขแผนก หรือปล่อยว่าง"
              />
              <p className="text-xs text-[#8a7357]">* ถ้ายังไม่ผูกแผนก ให้ปล่อยว่างได้</p>
            </div>

            <div className="flex items-end gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-[#5C4632]">
                <input
                  type="checkbox"
                  checked={isISO}
                  onChange={(e) => setIsISO(e.target.checked)}
                />
                เป็นโฟลเดอร์ ISO
              </label>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <Button onClick={createFolder} className="rounded-xl px-5">
              สร้างโฟลเดอร์
            </Button>

            <Button
              variant="ghost"
              onClick={loadFolders}
              className="rounded-xl px-5"
              disabled={loading}
            >
              {loading ? "กำลังโหลด..." : "รีเฟรชรายการ"}
            </Button>
          </div>
        </section>

        {/* List */}
        <section className="mt-6 overflow-hidden rounded-3xl border border-[#ecdcc8] bg-white/95 shadow-xl">
          <div className="border-b border-[#f0e1cf] bg-[#fff9f1] px-6 py-4">
            <h2 className="text-lg font-semibold text-[#5C4632]">รายการโฟลเดอร์</h2>
            <p className="mt-1 text-xs text-[#8a7357]">
              ทั้งหมด {folders.length.toLocaleString()} รายการ
            </p>
          </div>

          <div className="p-6">
            {folders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#ecdcc8] p-6 text-sm text-[#8a7357]">
                ยังไม่มีโฟลเดอร์ในระบบ → สร้างโฟลเดอร์ด้านบนได้เลย
              </div>
            ) : (
              <div className="space-y-2">
                {folders
                  .slice()
                  .sort((a, b) =>
                    (a.fullPath || a.folderName).localeCompare(b.fullPath || b.folderName)
                  )
                  .map((f) => (
                    <div
                      key={f.folderId}
                      className="flex flex-col gap-1 rounded-2xl border border-[#f0e1cf] bg-white px-4 py-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="font-semibold text-[#5C4632]">
                          {f.fullPath || f.folderName}
                        </div>
                        <div className="text-xs text-[#b19a7b]">#{f.folderId}</div>
                      </div>

                      <div className="text-xs text-[#8a7357]">
                        Parent: {f.parentFolderId ?? "-"} • Dept: {f.departmentId ?? "-"} • ISO:{" "}
                        {f.isISO ? "Yes" : "No"}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
