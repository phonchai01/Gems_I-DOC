// src/app/roles_and_permissions/page.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import ActionMenu from "@/app/components/documents/ActionMenu";
import { authFetch } from "@/lib/authFetch";
import { API_CONFIG } from "@/api_config";
import { RoleBadge } from "@/app/components/role/RoleBadge";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faUserShield } from "@fortawesome/free-solid-svg-icons";

/* =========================
   Types
========================= */
type Role = {
  roleId: number;
  roleName: string;
};

type Me = {
  userId: number;
  username: string;
  roleName: string;
};

type UserRow = {
  id: number;
  username: string; // อาจเป็น "" ได้
  email: string;
  firstName: string;
  lastName: string;

  // ❗ ไม่โชว์แผนก แต่ยังเก็บไว้ส่งกลับตอน update (backend มัก require)
  primaryDepartmentId: number;

  roleId: number;
  roleName: string;
};

type UserDraft = {
  roleId?: number;
};

/* =========================
   SweetAlert (Theme + Enter confirm)
   ✅ ตัด hardcode สี -> ใช้ class + CSS vars
========================= */
function escapeHtml(s: string) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function nl2br(s: string) {
  return escapeHtml(s).replace(/\n/g, "<br/>");
}

function bindSwalEnterToConfirm(options?: { skipIfLoading?: boolean }) {
  const popup = Swal.getPopup() as HTMLElement | null;
  if (!popup) return;

  const handler = (ev: KeyboardEvent) => {
    if (ev.key !== "Enter") return;
    if ((ev as any).isComposing) return;
    if (ev.shiftKey || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (options?.skipIfLoading && Swal.isLoading()) return;

    const ae = document.activeElement as HTMLElement | null;
    if (ae && ae.tagName === "TEXTAREA") return;

    ev.preventDefault();
    ev.stopPropagation();
    try {
      Swal.clickConfirm();
    } catch {
      // ignore
    }
  };

  (popup as any).__enterConfirmHandler = handler;
  popup.addEventListener("keydown", handler);
}

function unbindSwalEnterToConfirm() {
  const popup = Swal.getPopup() as HTMLElement | null;
  if (!popup) return;
  const handler = (popup as any).__enterConfirmHandler as
    | ((ev: KeyboardEvent) => void)
    | undefined;
  if (handler) popup.removeEventListener("keydown", handler);
  (popup as any).__enterConfirmHandler = undefined;
}

const ThemeToast = Swal.mixin({
  toast: true,
  position: "top-end",
  showConfirmButton: false,
  timer: 1400,
  timerProgressBar: true,
  buttonsStyling: false,
  customClass: { popup: "idoc-rp-swal-toast" },
});

const alertSuccess = (msg: string) =>
  ThemeToast.fire({
    icon: "success",
    title: `<span class="idoc-rp-swal-title">${escapeHtml("สำเร็จ")}</span>`,
    html: `<div class="idoc-rp-swal-html">${nl2br(msg)}</div>`,
  } as any);

const alertError = (msg: string) =>
  Swal.fire({
    icon: "error",
    title: `<span class="idoc-rp-swal-title">${escapeHtml("เกิดข้อผิดพลาด!")}</span>`,
    html: `<div class="idoc-rp-swal-html">${nl2br(msg)}</div>`,
    confirmButtonText: "ตกลง",
    buttonsStyling: false,
    customClass: {
      popup: "idoc-rp-swal-popup",
      confirmButton: "idoc-rp-swal-confirm",
    },
    didOpen: () => bindSwalEnterToConfirm({ skipIfLoading: true }),
    willClose: () => unbindSwalEnterToConfirm(),
  } as any);

const alertConfirm = async (msg: string) => {
  const result = await Swal.fire({
    icon: "warning",
    title: `<span class="idoc-rp-swal-title">${escapeHtml("ยืนยันการทำรายการ?")}</span>`,
    html: `<div class="idoc-rp-swal-html">${nl2br(msg)}
      <div class="idoc-rp-swal-hint">กด <b>Enter</b> เพื่อยืนยัน • กด <b>Esc</b> เพื่อยกเลิก</div>
    </div>`,
    showCancelButton: true,
    confirmButtonText: "ใช่ (Enter)",
    cancelButtonText: "ยกเลิก (Esc)",
    buttonsStyling: false,
    customClass: {
      popup: "idoc-rp-swal-popup",
      confirmButton: "idoc-rp-swal-danger",
      cancelButton: "idoc-rp-swal-cancel",
    },
    didOpen: () => bindSwalEnterToConfirm({ skipIfLoading: true }),
    willClose: () => unbindSwalEnterToConfirm(),
  } as any);

  return result.isConfirmed;
};

const alertLoading = (title = "กำลังบันทึก...") =>
  Swal.fire({
    title: `<span class="idoc-rp-swal-title">${escapeHtml(title)}</span>`,
    html: `<div class="idoc-rp-swal-html">โปรดรอสักครู่…</div>`,
    allowOutsideClick: false,
    showConfirmButton: false,
    buttonsStyling: false,
    customClass: { popup: "idoc-rp-swal-popup" },
    didOpen: () => Swal.showLoading(),
  } as any);

/* =========================
   Helpers
========================= */
async function safeJson(res: Response) {
  const text = await res.text().catch(() => "");
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function pickString(v: unknown, fallback = "") {
  const s = String(v ?? "").trim();
  return s ? s : fallback;
}

function pickNumber(v: unknown, fallback = 0) {
  const n = Number(v);
  return !isNaN(n) ? n : fallback;
}

/* ===========================================================
   Helper: กันชื่อซ้ำ (case-insensitive + normalize spaces)
=========================================================== */
const normalizeRoleName = (name: string) => name.trim().replace(/\s+/g, " ");
const roleNameKey = (name: string) => normalizeRoleName(name).toLowerCase();

export default function RolesPage() {
  /* =========================
     State
  ========================= */
  const [me, setMe] = useState<Me | null>(null);

  const [roles, setRoles] = useState<Role[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);

  const [searchRole, setSearchRole] = useState("");
  const [searchUser, setSearchUser] = useState("");

  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);

  // draft สำหรับแก้หลายคน
  const [draftByUserId, setDraftByUserId] = useState<Record<number, UserDraft>>(
    {}
  );
  const [selectedUserIds, setSelectedUserIds] = useState<Set<number>>(
    new Set()
  );

  // bulk control: role เท่านั้น
  const [bulkRoleId, setBulkRoleId] = useState<number>(0);

  const [isLoading, setIsLoading] = useState(false);
  const warnedRef = useRef(false);

  // ใช้ ref เพื่อให้ SweetAlert preConfirm อ่าน list ล่าสุดได้เสมอ
  const rolesRef = useRef<Role[]>([]);
  useEffect(() => {
    rolesRef.current = roles;
  }, [roles]);

  const roleLower = (me?.roleName ?? "").toLowerCase();
  const isAdmin = roleLower.includes("admin");
  const canManage = isAdmin;

  const hasDuplicateRoleName = (name: string, excludeRoleId?: number) => {
    const key = roleNameKey(name);
    if (!key) return false;

    return rolesRef.current.some((r) => {
      const rKey = roleNameKey(String(r?.roleName ?? ""));
      const sameName = rKey === key;
      const sameId =
        excludeRoleId !== undefined && excludeRoleId !== null
          ? r?.roleId === excludeRoleId
          : false;
      return sameName && !sameId;
    });
  };

  /* =========================
     Load
  ========================= */
  const fetchRoles = async () => {
    const res = await authFetch(`${API_CONFIG.BASE_URL}Roles`);
    const data = res.ok ? await res.json().catch(() => null) : null;
    const list: Role[] = Array.isArray(data) ? data : [];
    setRoles(list);
    return list;
  };

  const fetchUsers = async (roleList: Role[]) => {
    const res = await authFetch(`${API_CONFIG.BASE_URL}Users`);
    const json = res.ok ? await res.json().catch(() => null) : null;

    const roleNameById = new Map<number, string>();
    roleList.forEach((r) => roleNameById.set(Number(r.roleId), r.roleName));

    const rawUsers: any[] = Array.isArray(json)
      ? json
      : Array.isArray(json?.data)
      ? json.data
      : [];

    const mapped: UserRow[] = rawUsers.map((u: any) => {
      const id = pickNumber(u.userId ?? u.UserId ?? u.id);
      const username = pickString(u.username ?? u.Username, "");
      const email = pickString(u.email ?? u.Email);
      const firstName = pickString(u.firstName ?? u.FirstName);
      const lastName = pickString(u.lastName ?? u.LastName);

      const primaryDepartmentId = pickNumber(
        u.primaryDepartmentId ??
          u.PrimaryDepartmentId ??
          u.departmentId ??
          u.DepartmentId,
        0
      );

      const roleId = pickNumber(u.roleId ?? u.RoleId, 0);
      const roleName =
        pickString(u.roleName ?? u.RoleName ?? u.role) ||
        roleNameById.get(roleId) ||
        "-";

      return {
        id,
        username,
        email,
        firstName,
        lastName,
        primaryDepartmentId,
        roleId,
        roleName,
      };
    });

    setUsers(mapped);
    return mapped;
  };

  const loadAll = async () => {
    try {
      setIsLoading(true);

      // me
      let meMapped: Me | null = null;
      try {
        const meRes = await authFetch(`${API_CONFIG.BASE_URL}Users/me`);
        if (meRes.ok) {
          const j: any = await meRes.json().catch(() => null);
          meMapped = {
            userId: pickNumber(j?.userId ?? j?.UserId ?? j?.id),
            username: pickString(j?.username ?? j?.Username),
            roleName: pickString(j?.roleName ?? j?.RoleName ?? j?.role),
          };
          setMe(meMapped);
        }
      } catch {
        // ignore
      }

      if (!meMapped?.userId) {
        if (!warnedRef.current) {
          warnedRef.current = true;
          await Swal.fire({
            icon: "warning",
            title: `<span class="idoc-rp-swal-title">แจ้งเตือน</span>`,
            html: `<div class="idoc-rp-swal-html">
              โหลดข้อมูลผู้ใช้จาก <b>/Users/me</b> ไม่ได้ — ไม่แสดงข้อมูลเพื่อความปลอดภัย
            </div>`,
            confirmButtonText: "ปิด",
            buttonsStyling: false,
            customClass: {
              popup: "idoc-rp-swal-popup",
              confirmButton: "idoc-rp-swal-confirm",
            },
            didOpen: () => bindSwalEnterToConfirm({ skipIfLoading: true }),
            willClose: () => unbindSwalEnterToConfirm(),
          } as any);
        }
        setRoles([]);
        setUsers([]);
        return;
      }

      const roleList = await fetchRoles();
      await fetchUsers(roleList);

      // ถ้า selectedRoleId หายไป ให้ reset
      if (selectedRoleId && !roleList.some((r) => r.roleId === selectedRoleId)) {
        setSelectedRoleId(null);
        setDraftByUserId({});
        setSelectedUserIds(new Set());
        setBulkRoleId(0);
      }
    } catch (e) {
      console.error(e);
      await alertError("โหลดข้อมูลล้มเหลว");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reloadAll = async () => {
    await loadAll();
  };

  /* =========================
     Derived
  ========================= */
  const roleCountMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const u of users) {
      map.set(u.roleId, (map.get(u.roleId) ?? 0) + 1);
    }
    return map;
  }, [users]);

  const filteredRoles = useMemo(() => {
    const q = searchRole.toLowerCase().trim();
    return roles.filter((r) => String(r.roleName ?? "").toLowerCase().includes(q));
  }, [roles, searchRole]);

  const selectedRole = useMemo(
    () => roles.find((r) => r.roleId === selectedRoleId) || null,
    [roles, selectedRoleId]
  );

  const usersInSelectedRole = useMemo(() => {
    if (!selectedRoleId) return [];
    const list = users.filter((u) => u.roleId === selectedRoleId);

    const q = searchUser.toLowerCase().trim();
    if (!q) return list;

    return list.filter((u) => {
      const fullName = `${u.firstName} ${u.lastName}`.trim().toLowerCase();
      return (
        (u.username || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        fullName.includes(q)
      );
    });
  }, [users, selectedRoleId, searchUser]);

  const getEffectiveRoleId = (u: UserRow) => draftByUserId[u.id]?.roleId ?? u.roleId;

  const isUserChanged = (u: UserRow) => {
    const d = draftByUserId[u.id];
    if (!d) return false;
    return typeof d.roleId === "number" && d.roleId !== u.roleId;
  };

  const changedCount = useMemo(() => {
    if (!selectedRoleId) return 0;
    const list = users.filter((u) => u.roleId === selectedRoleId);
    return list.reduce((acc, u) => acc + (isUserChanged(u) ? 1 : 0), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users, selectedRoleId, draftByUserId]);

  /* =========================
     Role CRUD
  ========================= */
  const openAddRoleForm = async () => {
    if (!canManage) return;

    await fetchRoles();

    const { value: formValue, isConfirmed } = await Swal.fire({
      title: `<div style="font-weight:900; font-size:18px; color:#3b2a1d;">เพิ่ม Role ใหม่</div>`,
      html: `
        <div style="text-align:left; margin-top:10px;">
          <label style="font-size:13px; font-weight:700; color:#6B5A47;">ชื่อ Role</label>
          <input
            id="swal-role-name"
            class="swal2-input"
            placeholder="เช่น Admin, Manager..."
            style="width:100%; box-sizing:border-box; margin:10px 0 0;"
          />
          <div style="margin-top:8px; font-size:12px; color:#7a6a58;">
            * ห้ามซ้ำ (ไม่สนตัวพิมพ์ใหญ่/เล็ก)
          </div>
        </div>
      `,
      showCancelButton: true,
      focusConfirm: false,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      width: "min(92vw, 520px)",
      customClass: { popup: "gems-swal" },
      didOpen: () => {
        bindSwalEnterToConfirm({ skipIfLoading: true });
        (document.getElementById("swal-role-name") as HTMLInputElement | null)?.focus();
      },
      willClose: () => unbindSwalEnterToConfirm(),
      preConfirm: () => {
        const raw = (document.getElementById("swal-role-name") as any)?.value ?? "";
        const name = normalizeRoleName(String(raw));

        if (!name) {
          Swal.showValidationMessage("กรุณากรอกชื่อ Role");
          return false;
        }
        if (hasDuplicateRoleName(name)) {
          Swal.showValidationMessage("มีชื่อ Role นี้อยู่แล้ว (ตรวจแบบไม่สนตัวพิมพ์ใหญ่/เล็ก)");
          return false;
        }
        return { roleName: name };
      },
    } as any);

    if (!isConfirmed) return;

    try {
      const name = normalizeRoleName(String(formValue?.roleName ?? ""));
      if (!name) return;

      if (hasDuplicateRoleName(name)) {
        alertError("มีชื่อ Role นี้อยู่แล้ว (ตรวจแบบไม่สนตัวพิมพ์ใหญ่/เล็ก)");
        return;
      }

      alertLoading();

      const res = await authFetch(`${API_CONFIG.BASE_URL}Roles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roleName: name }),
      } as any);

      if (!res.ok) {
        const data = await safeJson(res);
        Swal.close();
        if (res.status === 409) {
          alertError("มีชื่อ Role นี้อยู่แล้ว (ซ้ำ)");
          return;
        }
        alertError(data?.error || data?.message || "เพิ่ม Role ล้มเหลว");
        return;
      }

      Swal.close();
      alertSuccess("เพิ่ม Role สำเร็จ!");
      await reloadAll();
    } catch (err) {
      console.error(err);
      Swal.close();
      alertError("เพิ่ม Role ล้มเหลว");
    }
  };

  const openEditRoleForm = async (role: Role) => {
    if (!canManage) return;

    await fetchRoles();

    
const { value: formValue, isConfirmed } = await Swal.fire({
      title: `<div style="font-weight:900; font-size:18px; color:#3b2a1d;">แก้ไข Role</div>`,
      html: `
        <div style="text-align:left; margin-top:10px;">
          <label style="font-size:13px; font-weight:700; color:#6B5A47;">ชื่อ Role</label>
          <input
            id="swal-role-name"
            class="swal2-input"
            placeholder="ชื่อ Role"
            value="${String(role.roleName ?? "").replace(/"/g, "&quot;")}"
            style="width:100%; box-sizing:border-box; margin:10px 0 0;"
          />
          <div style="margin-top:8px; font-size:12px; color:#7a6a58;">
            * ห้ามซ้ำ (ไม่สนตัวพิมพ์ใหญ่/เล็ก)
          </div>
        </div>
      `,
      showCancelButton: true,
      focusConfirm: false,
      confirmButtonText: "บันทึก",
      cancelButtonText: "ยกเลิก",
      width: "min(92vw, 520px)",
      customClass: { popup: "gems-swal" },
      didOpen: () => {
        bindSwalEnterToConfirm({ skipIfLoading: true });
        (document.getElementById("swal-role-name") as HTMLInputElement | null)?.focus();
      },
      willClose: () => unbindSwalEnterToConfirm(),
      preConfirm: () => {
        const raw = (document.getElementById("swal-role-name") as any)?.value ?? "";
        const name = normalizeRoleName(String(raw));

        if (!name) {
          Swal.showValidationMessage("กรุณากรอกชื่อ Role");
          return false;
        }
        if (hasDuplicateRoleName(name, role.roleId)) {
          Swal.showValidationMessage("มีชื่อ Role นี้อยู่แล้ว (ตรวจแบบไม่สนตัวพิมพ์ใหญ่/เล็ก)");
          return false;
        }
        return { roleName: name };
      },
    } as any);

    if (!isConfirmed) return;

    try {
      const name = normalizeRoleName(String(formValue?.roleName ?? ""));
      if (!name) return;

      if (hasDuplicateRoleName(name, role.roleId)) {
        alertError("มีชื่อ Role นี้อยู่แล้ว (ตรวจแบบไม่สนตัวพิมพ์ใหญ่/เล็ก)");
        return;
      }

      alertLoading();

      const res = await authFetch(`${API_CONFIG.BASE_URL}Roles/update`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roleId: role.roleId, roleName: name }),
      } as any);

      if (!res.ok) {
        const data = await safeJson(res);
        Swal.close();
        if (res.status === 409) {
          alertError("มีชื่อ Role นี้อยู่แล้ว (ซ้ำ)");
          return;
        }
        alertError(data?.error || data?.message || "แก้ไข Role ล้มเหลว");
        return;
      }

      Swal.close();
      alertSuccess("แก้ไข Role สำเร็จ!");
      await reloadAll();
    } catch (err) {
      console.error(err);
      Swal.close();
      alertError("แก้ไข Role ล้มเหลว");
    }
  };

  const enterRoleManage = (roleId: number) => {
    setSelectedRoleId(roleId);
    setSearchUser("");
    setDraftByUserId({});
    setSelectedUserIds(new Set());
    setBulkRoleId(0);
  };

  const deleteRole = async (r: Role) => {
    if (!canManage) return;

    const cnt =
      roleCountMap.get(r.roleId) ?? users.filter((u) => u.roleId === r.roleId).length;

    if (cnt > 0) {
      const res = await Swal.fire({
        icon: "warning",
        title: `<span class="idoc-rp-swal-title">ลบไม่ได้</span>`,
        html: `
          <div class="idoc-rp-swal-html">
            <div class="idoc-rp-swal-box">
              <div><b>Role:</b> ${escapeHtml(r.roleName)}</div>
              <div class="idoc-rp-swal-sub">
                ยังมีผู้ใช้ <b>${cnt}</b> คนอยู่ในสิทธิ์นี้<br/>
                กรุณาย้ายผู้ใช้ไป Role อื่นก่อน แล้วค่อยลบอีกครั้ง
              </div>
            </div>
          </div>
        `,
        showCancelButton: true,
        confirmButtonText: "ไปจัดการผู้ใช้",
        cancelButtonText: "ปิด",
        width: "min(92vw, 620px)",
        buttonsStyling: false,
        customClass: {
          popup: "idoc-rp-swal-popup",
          confirmButton: "idoc-rp-swal-confirm",
          cancelButton: "idoc-rp-swal-cancel",
        },
        didOpen: () => bindSwalEnterToConfirm({ skipIfLoading: true }),
        willClose: () => unbindSwalEnterToConfirm(),
      } as any);

      if (res.isConfirmed) enterRoleManage(r.roleId);
      return;
    }

    const ok = await alertConfirm(`ต้องการลบ Role: ${r.roleName}?`);
    if (!ok) return;

    try {
      alertLoading();

      const res = await authFetch(`${API_CONFIG.BASE_URL}Roles/delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roleId: r.roleId }),
      } as any);

      if (!res.ok) {
        const data = await safeJson(res);
        const rawText = data?.error || data?.message || (await res.text().catch(() => ""));
        const t = String(rawText || "");

        Swal.close();

        const looksLikeFk =
          /REFERENCE constraint|FOREIGN KEY|FK_Users_Roles|conflicted/i.test(t) ||
          res.status === 500;

        if (looksLikeFk) {
          return alertError("ลบไม่ได้: ยังมีผู้ใช้อยู่ในสิทธิ์นี้ กรุณาย้ายผู้ใช้ไป Role อื่นก่อน");
        }

        return alertError(data?.error || data?.message || "ลบ Role ล้มเหลว");
      }

      Swal.close();
      alertSuccess("ลบ Role สำเร็จ!");
      await reloadAll();
    } catch (err) {
      console.error(err);
      Swal.close();
      alertError("ลบ Role ล้มเหลว");
    }
  };

  /* =========================
     Bulk role change
  ========================= */
  const toggleSelectAll = () => {
    const ids = usersInSelectedRole.map((u) => u.id);
    setSelectedUserIds((prev) => {
      if (prev.size === ids.length && ids.length > 0) return new Set();
      return new Set(ids);
    });
  };

  const toggleSelectOne = (id: number) => {
    setSelectedUserIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const setUserDraft = (userId: number, patch: UserDraft) => {
    setDraftByUserId((prev) => {
      const next = { ...prev };
      next[userId] = { ...(next[userId] ?? {}), ...patch };

      const u = users.find((x) => x.id === userId);
      if (u) {
        const effRole = next[userId].roleId ?? u.roleId;
        if (effRole === u.roleId) delete next[userId];
      }
      return next;
    });
  };

  const clearUserDraft = (userId: number) => {
    setDraftByUserId((prev) => {
      const next = { ...prev };
      delete next[userId];
      return next;
    });
  };

  const applyBulkToSelected = () => {
    if (!canManage) return;

    const ids = Array.from(selectedUserIds);
    if (!ids.length) {
      alertError("กรุณาติ๊กเลือกผู้ใช้อย่างน้อย 1 คน");
      return;
    }
    if (!bulkRoleId) {
      alertError("กรุณาเลือก Role ที่ต้องการเปลี่ยน");
      return;
    }

    setDraftByUserId((prev) => {
      const next = { ...prev };
      for (const id of ids) {
        next[id] = { ...(next[id] ?? {}), roleId: bulkRoleId };
      }
      return next;
    });

    alertSuccess("ตั้งค่า Role ให้ผู้ใช้ที่เลือกแล้ว");
  };

  const saveBulkChanges = async () => {
    if (!canManage) return;
    if (!selectedRoleId) return;

    const allRoleUsers = users.filter((u) => u.roleId === selectedRoleId);
    const changedUsers = allRoleUsers.filter((u) => isUserChanged(u));

    const selectedSet = selectedUserIds;
    const targets =
      selectedSet.size > 0
        ? changedUsers.filter((u) => selectedSet.has(u.id))
        : changedUsers;

    if (targets.length === 0) {
      alertError("ยังไม่มีรายการที่เปลี่ยนแปลงให้บันทึก");
      return;
    }

    const ok = await alertConfirm(`ต้องการบันทึกการเปลี่ยนแปลง ${targets.length} รายการหรือไม่?`);
    if (!ok) return;

    let success = 0;
    const failed: { userId: number; name: string; reason: string }[] = [];

    try {
      alertLoading("กำลังบันทึกสิทธิ์ (Role)...");

      for (const u of targets) {
        const nextRoleId = getEffectiveRoleId(u);
        if (!nextRoleId) {
          failed.push({
            userId: u.id,
            name: u.email || u.username || `User#${u.id}`,
            reason: "ไม่พบค่า Role",
          });
          continue;
        }

        const body = {
          id: u.id,
          username: u.username || null,
          email: u.email,
          firstName: u.firstName,
          lastName: u.lastName,
          primaryDepartmentId: u.primaryDepartmentId,
          roleId: nextRoleId,
          password: null,
        };

        try {
          const res = await authFetch(`${API_CONFIG.BASE_URL}Users/update`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          } as any);

          if (!res.ok) {
            const data = await safeJson(res);
            failed.push({
              userId: u.id,
              name: u.email || u.username || `User#${u.id}`,
              reason:
                data?.error ||
                data?.message ||
                `${res.status} ${res.statusText}` ||
                "บันทึกล้มเหลว",
            });
            continue;
          }

          success++;
        } catch (e: any) {
          failed.push({
            userId: u.id,
            name: u.email || u.username || `User#${u.id}`,
            reason: String(e?.message ?? e ?? "บันทึกล้มเหลว"),
          });
        }
      }

      Swal.close();

      await reloadAll();
      setDraftByUserId({});
      setSelectedUserIds(new Set());
      setBulkRoleId(0);

      if (failed.length === 0) {
        alertSuccess(`บันทึกสำเร็จ ${success} รายการ`);
        return;
      }

      const html = `
        <div class="idoc-rp-swal-html">
          <div class="idoc-rp-swal-box">
            <div><b>สำเร็จ:</b> ${success} รายการ</div>
            <div><b>ล้มเหลว:</b> ${failed.length} รายการ</div>
            <div class="idoc-rp-swal-sub">ตัวอย่างรายการที่ล้มเหลว:</div>
            <div class="idoc-rp-swal-list">
              ${failed
                .slice(0, 8)
                .map(
                  (x) => `
                <div class="idoc-rp-swal-item">
                  <div class="idoc-rp-swal-item-h">${escapeHtml(x.name)}</div>
                  <div class="idoc-rp-swal-item-r">${escapeHtml(x.reason)}</div>
                </div>
              `
                )
                .join("")}
            </div>
          </div>
        </div>
      `;

      await Swal.fire({
        icon: "warning",
        title: `<span class="idoc-rp-swal-title">บันทึกไม่ครบทุกคน</span>`,
        html,
        confirmButtonText: "ปิด",
        width: "min(92vw, 660px)",
        buttonsStyling: false,
        customClass: {
          popup: "idoc-rp-swal-popup",
          confirmButton: "idoc-rp-swal-confirm",
        },
        didOpen: () => bindSwalEnterToConfirm({ skipIfLoading: true }),
        willClose: () => unbindSwalEnterToConfirm(),
      } as any);
    } catch (err) {
      console.error(err);
      Swal.close();
      alertError("บันทึกล้มเหลว");
    }
  };

  /* =========================
     UI helpers
  ========================= */
  const delay = (ms: number) => ({ ["--d" as any]: `${ms}ms` });

  const selectedRoleLabel = selectedRole ? selectedRole.roleName : "-";
  const selectionLabel =
    selectedUserIds.size > 0 ? `เลือก ${selectedUserIds.size} คน` : "ยังไม่เลือกผู้ใช้";

  return (
    <div className="idoc-rp-page relative min-h-screen w-full px-3 sm:px-6 lg:px-8 py-5 sm:py-8 outline-none overflow-hidden print:bg-white print:p-0">
      {/* ✅ Background ตาม token (Light/Dark) */}
      <div className="page-bg idoc-rp-bg fixed inset-0 -z-10 pointer-events-none">
        <div className="idoc-rp-bg__grad" />
        <div className="idoc-rp-bg__grid" />
        <div className="idoc-rp-bg__glow idoc-rp-bg__glow--1" />
        <div className="idoc-rp-bg__glow idoc-rp-bg__glow--2" />
        <div className="idoc-rp-bg__glow idoc-rp-bg__glow--3" />
        <div className="idoc-rp-bg__vignette" />
      </div>

      <main className="relative z-10 mx-auto flex w-full max-w-[1700px] flex-col gap-6 sm:gap-10">
        <div className="idoc-rp-card idoc-rp-warp-in" style={delay(0)}>
          {/* HEADER */}
          <header className="idoc-rp-header idoc-rp-warp-in" style={delay(80)}>
            <div className="flex items-start sm:items-center gap-3 group">
              <div className="idoc-rp-header__icon">
                <FontAwesomeIcon icon={faUserShield} className="text-xl sm:text-2xl" />
              </div>

              <div className="min-w-0 transition-transform duration-200 transform-gpu group-hover:translate-x-[2px]">
                <h1 className="text-[18px] sm:text-2xl font-extrabold tracking-tight">
                  Roles & Permissions
                </h1>

                {me?.username ? (
                  <p className="idoc-rp-subtitle">
                    ผู้ใช้: <b>{me.username}</b> | Role: <b>{me.roleName}</b>
                    {!canManage ? (
                      <span className="block sm:inline sm:ml-2">
                        (ดูได้อย่างเดียว — จัดการได้เฉพาะ Admin)
                      </span>
                    ) : null}
                  </p>
                ) : (
                  <p className="idoc-rp-subtitle">-</p>
                )}
              </div>
            </div>

            {/* hint bar */}
            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-2">
              <div className="idoc-rp-hint">1) เลือก Role ทางซ้าย</div>
              <div className="idoc-rp-hint">2) ติ๊กผู้ใช้ → เลือก Role ใหม่</div>
              <div className="idoc-rp-hint">3) กด “บันทึก”</div>
            </div>

            <div className="mt-5 h-[1px] w-full idoc-rp-divider" />
          </header>

          {/* CONTENT */}
          <section className="idoc-rp-content p-3 sm:p-8 lg:p-10 space-y-4 sm:space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
              {/* ===== Left: Roles list ===== */}
              <section className="idoc-rp-panel idoc-rp-warp-in" style={delay(160)}>
                <div className="idoc-rp-panel__head">
                  <input
                    type="text"
                    placeholder="ค้นหา Role..."
                    value={searchRole}
                    onChange={(e) => setSearchRole(e.target.value)}
                    className="idoc-rp-input flex-1 min-w-[160px]"
                  />

                  {canManage ? (
                    <button onClick={openAddRoleForm} className="idoc-rp-btn-primary sm:ml-auto">
                      + เพิ่ม Role
                    </button>
                  ) : null}
                </div>

                {/* ✅ Mobile/Tablet cards */}
                <div className="md:hidden p-3 space-y-2">
                  {filteredRoles.map((r) => {
                    const cnt = roleCountMap.get(r.roleId) ?? 0;
                    const isActive = r.roleId === selectedRoleId;
                    return (
                      <div
                        key={r.roleId}
                        className={`idoc-rp-rolecard ${isActive ? "is-active" : ""}`}
                      >
                        <button
                          type="button"
                          onClick={() => enterRoleManage(r.roleId)}
                          className="w-full text-left"
                          title="แตะเพื่อดูผู้ใช้ใน Role นี้"
                        >
                          <div className="flex items-center gap-2">
                            <div className="min-w-0 flex-1">
                              <RoleBadge roleName={r.roleName} />
                            </div>
                            <span className="idoc-rp-countpill">{cnt}</span>
                          </div>
                          <div className="mt-2 idoc-rp-muted text-[12px]">
                            แตะเพื่อจัดการผู้ใช้ใน Role นี้
                          </div>
                        </button>

                        <div className="mt-3 flex items-center gap-2">
                          <button onClick={() => enterRoleManage(r.roleId)} className="idoc-rp-btn-soft flex-1">
                            จัดการผู้ใช้
                          </button>

                          {canManage ? (
                            <div className="shrink-0">
                              <ActionMenu onEdit={() => openEditRoleForm(r)} onDelete={() => deleteRole(r)} />
                            </div>
                          ) : (
                            <span className="idoc-rp-muted text-sm">-</span>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {filteredRoles.length === 0 && (
                    <div className="p-4 text-center idoc-rp-muted text-sm">
                      ไม่พบข้อมูลสิทธิ์
                    </div>
                  )}
                </div>

                {/* ✅ Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="idoc-rp-table w-full text-sm">
                    <thead>
                      <tr>
                        <th className="p-3 text-left">ชื่อสิทธิ์</th>
                        <th className="p-3 text-left">จำนวนผู้ใช้</th>
                        <th className="p-3 text-right">จัดการ</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredRoles.map((r) => {
                        const cnt = roleCountMap.get(r.roleId) ?? 0;
                        const isActive = r.roleId === selectedRoleId;

                        return (
                          <tr key={r.roleId} className={`idoc-rp-row ${isActive ? "is-active" : ""}`}>
                            <td className="p-3 font-semibold">
                              <button
                                type="button"
                                onClick={() => enterRoleManage(r.roleId)}
                                className="text-left hover:underline"
                                title="คลิกเพื่อดูผู้ใช้ใน Role นี้"
                              >
                                <RoleBadge roleName={r.roleName} />
                              </button>
                            </td>

                            <td className="p-3">
                              <span className="idoc-rp-countpill">{cnt}</span>
                            </td>

                            <td className="p-3 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  onClick={() => enterRoleManage(r.roleId)}
                                  className="idoc-rp-btn-soft"
                                  title="จัดการผู้ใช้ใน Role นี้"
                                >
                                  จัดการผู้ใช้
                                </button>

                                {canManage ? (
                                  <ActionMenu onEdit={() => openEditRoleForm(r)} onDelete={() => deleteRole(r)} />
                                ) : (
                                  <span className="idoc-rp-muted text-sm">-</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}

                      {filteredRoles.length === 0 && (
                        <tr>
                          <td colSpan={3} className="p-4 text-center idoc-rp-muted">
                            ไม่พบข้อมูลสิทธิ์
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* ===== Right: Users in role + Bulk role change ===== */}
              <section className="idoc-rp-panel idoc-rp-warp-in" style={delay(240)}>
                <div className="idoc-rp-panel__head-col">
                  <div className="flex flex-wrap items-start gap-2">
                    <div className="idoc-rp-panel__title">
                      ผู้ใช้ใน Role:
                      <span className="idoc-rp-pill ml-2">{selectedRoleLabel}</span>
                    </div>

                    <div className="ml-auto idoc-rp-muted text-[12px] sm:text-[13px] font-semibold">
                      {selectionLabel}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 items-center">
                    <input
                      value={searchUser}
                      onChange={(e) => setSearchUser(e.target.value)}
                      placeholder="ค้นหาใน Role นี้ (email/username/ชื่อ)..."
                      className="idoc-rp-input flex-1 min-w-[200px]"
                      disabled={!selectedRoleId}
                    />

                    <button
                      onClick={toggleSelectAll}
                      className="idoc-rp-btn-soft"
                      disabled={!selectedRoleId || usersInSelectedRole.length === 0}
                      title="ติ๊กเลือกทั้งหมด/ยกเลิกทั้งหมด"
                    >
                      เลือกทั้งหมด
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-2 sm:gap-3 items-center">
                    <select
                      className="idoc-rp-select"
                      value={bulkRoleId ? String(bulkRoleId) : ""}
                      onChange={(e) => setBulkRoleId(Number(e.target.value || 0))}
                      disabled={!selectedRoleId || !canManage}
                      title={!canManage ? "เฉพาะ Admin" : ""}
                    >
                      <option value="">ย้ายไป Role ใหม่ (สำหรับผู้ใช้ที่เลือก)</option>
                      {roles.map((r) => (
                        <option key={r.roleId} value={String(r.roleId)}>
                          {r.roleName}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={applyBulkToSelected}
                      className="idoc-rp-btn-primary"
                      disabled={!selectedRoleId || !canManage || selectedUserIds.size === 0}
                    >
                      ใช้กับผู้ใช้ที่เลือก ({selectedUserIds.size})
                    </button>

                    <button
                      onClick={saveBulkChanges}
                      className="idoc-rp-btn-outline"
                      disabled={!selectedRoleId || !canManage || changedCount === 0}
                    >
                      บันทึก ({changedCount})
                    </button>
                  </div>

                  <div className="mt-2 idoc-rp-muted text-[11px] sm:text-[12px]">
                    เคล็ดลับ: เลือกผู้ใช้ → เลือก Role ใหม่ → “บันทึก”
                  </div>
                </div>

                {/* ✅ Mobile list */}
                <div className="md:hidden p-3">
                  {!selectedRoleId ? (
                    <div className="p-6 text-center idoc-rp-muted text-sm">
                      เลือก Role ทางซ้ายเพื่อแสดงรายชื่อผู้ใช้
                    </div>
                  ) : isLoading ? (
                    <div className="p-6 text-center idoc-rp-muted text-sm">กำลังโหลดข้อมูล...</div>
                  ) : usersInSelectedRole.length === 0 ? (
                    <div className="p-6 text-center idoc-rp-muted text-sm">ไม่พบผู้ใช้ใน Role นี้</div>
                  ) : (
                    <div className="space-y-2">
                      {usersInSelectedRole.map((u) => {
                        const checked = selectedUserIds.has(u.id);
                        const changed = isUserChanged(u);
                        const effRoleId = getEffectiveRoleId(u);

                        return (
                          <div key={u.id} className="idoc-rp-usercard">
                            <div className="flex items-start gap-3">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSelectOne(u.id)}
                                className="idoc-rp-checkbox mt-1"
                                disabled={!canManage}
                                title={!canManage ? "เฉพาะ Admin" : ""}
                              />

                              <div className="min-w-0 flex-1">
                                <div className="font-extrabold text-[14px] truncate">
                                  {u.email || "-"}
                                </div>
                                <div className="mt-0.5 idoc-rp-muted text-[12px] truncate">
                                  {u.username ? `@${u.username}` : "— ไม่มี username —"}
                                </div>

                                <div className="mt-2">
                                  <label className="text-[12px] font-bold idoc-rp-muted">Role ใหม่</label>
                                  <select
                                    className="idoc-rp-select mt-1 w-full"
                                    value={effRoleId ? String(effRoleId) : ""}
                                    onChange={(e) => setUserDraft(u.id, { roleId: Number(e.target.value || 0) })}
                                    disabled={!canManage || !selectedRoleId}
                                  >
                                    <option value="">— เลือก Role —</option>
                                    {roles.map((r) => (
                                      <option key={r.roleId} value={String(r.roleId)}>
                                        {r.roleName}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div className="mt-3 flex items-center justify-between gap-2">
                                  {changed ? (
                                    <span className="idoc-rp-badge is-changed">มีการแก้ไข</span>
                                  ) : (
                                    <span className="idoc-rp-badge">ปกติ</span>
                                  )}

                                  {changed ? (
                                    <button
                                      type="button"
                                      onClick={() => clearUserDraft(u.id)}
                                      className="idoc-rp-btn-soft"
                                      disabled={!canManage}
                                    >
                                      รีเซ็ต
                                    </button>
                                  ) : (
                                    <span className="idoc-rp-muted text-[11px]">User#{u.id}</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* ✅ Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="idoc-rp-table w-full text-sm">
                    <thead>
                      <tr>
                        <th className="p-3 text-left w-[62px]">เลือก</th>
                        <th className="p-3 text-left">ผู้ใช้</th>
                        <th className="p-3 text-left w-[320px]">Role ใหม่</th>
                        <th className="p-3 text-right w-[210px]">สถานะ</th>
                      </tr>
                    </thead>

                    <tbody>
                      {!selectedRoleId && (
                        <tr>
                          <td colSpan={4} className="p-6 text-center idoc-rp-muted">
                            เลือก Role ทางซ้ายเพื่อแสดงรายชื่อผู้ใช้
                          </td>
                        </tr>
                      )}

                      {selectedRoleId && isLoading && (
                        <tr>
                          <td colSpan={4} className="p-6 text-center idoc-rp-muted">
                            กำลังโหลดข้อมูล...
                          </td>
                        </tr>
                      )}

                      {selectedRoleId && !isLoading && usersInSelectedRole.length === 0 && (
                        <tr>
                          <td colSpan={4} className="p-6 text-center idoc-rp-muted">
                            ไม่พบผู้ใช้ใน Role นี้
                          </td>
                        </tr>
                      )}

                      {selectedRoleId &&
                        !isLoading &&
                        usersInSelectedRole.map((u) => {
                          const checked = selectedUserIds.has(u.id);
                          const changed = isUserChanged(u);
                          const effRoleId = getEffectiveRoleId(u);

                          return (
                            <tr key={u.id} className="idoc-rp-row">
                              <td className="p-3">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleSelectOne(u.id)}
                                  className="idoc-rp-checkbox"
                                  disabled={!canManage}
                                  title={!canManage ? "เฉพาะ Admin" : ""}
                                />
                              </td>

                              <td className="p-3">
                                <div className="font-bold">{u.email || "-"}</div>
                                <div className="text-[12px] idoc-rp-muted">
                                  {u.username ? `@${u.username}` : "— ไม่มี username —"}
                                </div>
                                <div className="hidden lg:block text-[12px] idoc-rp-muted">
                                  {u.firstName} {u.lastName}
                                </div>
                              </td>

                              <td className="p-3">
                                <select
                                  className="idoc-rp-select w-full"
                                  value={effRoleId ? String(effRoleId) : ""}
                                  onChange={(e) =>
                                    setUserDraft(u.id, { roleId: Number(e.target.value || 0) })
                                  }
                                  disabled={!canManage || !selectedRoleId}
                                >
                                  <option value="">— เลือก Role —</option>
                                  {roles.map((r) => (
                                    <option key={r.roleId} value={String(r.roleId)}>
                                      {r.roleName}
                                    </option>
                                  ))}
                                </select>
                              </td>

                              <td className="p-3 text-right">
                                {changed ? (
                                  <div className="inline-flex items-center justify-end gap-2">
                                    <span className="idoc-rp-badge is-changed">มีการแก้ไข</span>
                                    <button
                                      type="button"
                                      onClick={() => clearUserDraft(u.id)}
                                      className="idoc-rp-btn-soft"
                                      disabled={!canManage}
                                    >
                                      รีเซ็ต
                                    </button>
                                  </div>
                                ) : (
                                  <span className="idoc-rp-badge">ปกติ</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>

                {selectedRoleId ? (
                  <div className="px-3 sm:px-4 py-3 text-[11px] sm:text-xs idoc-rp-muted">
                    หมายเหตุ: ปุ่มและการแก้ไขจะถูกปิดสำหรับผู้ใช้ที่ไม่ใช่ Admin
                  </div>
                ) : null}
              </section>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
