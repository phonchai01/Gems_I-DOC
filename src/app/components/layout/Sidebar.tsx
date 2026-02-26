"use client";

import React, { memo, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence, type Variants } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { API_CONFIG } from "@/api_config";

import type { ElementType } from "react";
import {
  Home,
  FileText,
  FormInput,
  CheckCircle,
  Clock,
  XCircle,
  Building2,
  UserCheck,
  FileStack,
  Users,
  Shield,
  BarChart3,
  Activity,
  User,
  Lock,
  Palette,
  BookOpen,
  MessageCircle,
  Phone,
} from "lucide-react";

/* =====================
   TYPES
===================== */
export type SidebarProps = {
  open: boolean;
  onClose: () => void;
  openSection: string | null;
  toggleSection: (key: string) => void;
};

type MenuItemType = {
  href: string;
  label: string;
  icon: ElementType;
};

type MenuGroupType = {
  id: string;
  title: string;
  href?: string;
  icon?: ElementType;
  items?: MenuItemType[];
};

/* =====================
   MENU DATA
===================== */
const menuGroups: MenuGroupType[] = [
  { id: "home", title: "หน้าแรก", href: "/documents", icon: Home },
  {
    id: "documents",
    title: "เอกสารทั้งหมด",
    items: [
      { href: "/documents/myDocuments", label: "My Documents", icon: FileText },
      { href: "/documents/createForm", label: "สร้างแบบฟอร์ม", icon: FormInput },
    ],
  },
  {
    id: "approvals",
    title: "อนุมัติเอกสาร",
    items: [
      { href: "/approvals/pending", label: "Pending", icon: Clock },
      { href: "/approvals/approved", label: "Approved", icon: CheckCircle },
      { href: "/approvals/rejected", label: "Rejected", icon: XCircle },
    ],
  },
  {
    id: "departments",
    title: "แผนก",
    items: [
      { href: "/departments/listDepartment", label: "รายชื่อแผนก", icon: Building2 },
      { href: "/departments/userInDepartment", label: "ผู้ใช้ในแต่ละแผนก", icon: UserCheck },
      { href: "/departments/documentDepartment", label: "เอกสารของแผนก", icon: FileStack },
    ],
  },
  {
    id: "users",
    title: "ผู้ใช้งาน",
    items: [
      { href: "/users/user_list", label: "User List", icon: Users },
      { href: "/users/role_and_permissions", label: "Roles & Permissions", icon: Shield },
    ],
  },
  {
    id: "reports",
    title: "รายงาน",
    items: [
      {
        href: "/reports/documentsApprovedInMonth",
        label: "รายงานเอกสารที่อนุมัติในเดือนนี้",
        icon: BarChart3,
      },
      {
        href: "/reports/documentsActivityUser",
        label: "รายงานกิจกรรมตามผู้ใช้",
        icon: Activity,
      },
    ],
  },
  {
    id: "settings",
    title: "ตั้งค่า",
    items: [
      { href: "/settings/profiles", label: "ตั้งค่าโปรไฟล์", icon: User },
      { href: "/settings/changePassword", label: "เปลี่ยนรหัสผ่าน", icon: Lock },
      { href: "/settings/theme", label: "ธีม", icon: Palette },
    ],
  },
  {
    id: "help",
    title: "ช่วยเหลือ",
    items: [
      { href: "/help/manual", label: "คู่มือ", icon: BookOpen },
      { href: "/help/faq", label: "FAQ", icon: MessageCircle },
      { href: "/help/contact", label: "ติดต่อ", icon: Phone },
    ],
  },
];

/* =====================
   ANIMATION VARIANTS
===================== */
const overlayVariants: Variants = {
  open: { opacity: 1, transition: { duration: 0.3 } },
  closed: { opacity: 0, transition: { duration: 0.25 } },
};

const sidebarVariants: Variants = {
  open: { x: 0, transition: { type: "spring", stiffness: 300, damping: 32 } },
  closed: { x: "-100%", transition: { type: "spring", stiffness: 300, damping: 35 } },
};

const submenuVariants: Variants = {
  open: { opacity: 1, scaleY: 1, transition: { duration: 0.16, ease: "easeOut" } },
  closed: { opacity: 0, scaleY: 0, transition: { duration: 0.12, ease: "easeIn" } },
};

const navVariants: Variants = {
  open: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } },
  closed: { transition: { staggerChildren: 0.05, staggerDirection: -1 } },
};

/* =====================
   DESIGN (NO HARDCODE)
===================== */
const sidebarGlass = [
  "bg-[color:var(--idoc-sidebar-bg)]",
  "border-r border-[color:var(--idoc-sidebar-border)]",
  "shadow-[var(--idoc-sidebar-shadow)]",
  "backdrop-blur-md",
].join(" ");

const blockGlass = [
  "border border-[color:var(--idoc-sidebar-item-border)]",
  "bg-[color:var(--idoc-sidebar-item-bg)]",
  "hover:bg-[color:var(--idoc-sidebar-item-hover)]",
].join(" ");

const blockGlassActive = "bg-[color:var(--idoc-sidebar-item-active-bg)]";

const submenuGlass = [
  "border border-[color:var(--idoc-sidebar-item-border)]",
  "bg-[color:var(--idoc-sidebar-submenu-bg)]",
].join(" ");

/* =====================
   ROLE HELPERS + RULES (RoleId)
===================== */
const ROLE_ID = {
  ADMIN: 1,
  MANAGER: 2,
  USER: 3,
} as const;

const SS_ROLE_ID = "idoc_roleId";
const SS_ROLE_NAME = "idoc_roleName";

function decodeJwtPayload(token: string): any | null {
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;

    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");

    const json = typeof window !== "undefined" ? atob(padded) : "";
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function extractRoleId(payload: any): number | null {
  if (!payload) return null;

  const cands = [payload.roleId, payload.RoleId, payload.role_id, payload.roleID, payload["RoleID"]];
  for (const c of cands) {
    const n = Number(c);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return null;
}

function extractRoleName(payload: any): string | null {
  if (!payload) return null;

  const candidates = [
    payload.role,
    payload.Role,
    payload.roleName,
    payload.RoleName,
    payload["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"],
  ];

  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) return c.trim();
  }

  if (Array.isArray(payload.roles) && payload.roles.length) return String(payload.roles[0]);
  if (Array.isArray(payload.Roles) && payload.Roles.length) return String(payload.Roles[0]);

  return null;
}

function normalizeRoleName(r: string) {
  return (r || "").trim().toLowerCase();
}

function mapRoleNameToId(roleNameLower: string): number | null {
  if (!roleNameLower) return null;
  if (roleNameLower.includes("admin")) return ROLE_ID.ADMIN;
  if (roleNameLower.includes("manager")) return ROLE_ID.MANAGER;
  if (roleNameLower.includes("user")) return ROLE_ID.USER;
  return null;
}

const ACCESS_RULES_ID: Record<string, { allow?: number[]; deny?: number[] }> = {
  approvals: { allow: [ROLE_ID.MANAGER] },
  departments: { allow: [ROLE_ID.ADMIN] },
  users: { allow: [ROLE_ID.ADMIN] },
  reports: { allow: [ROLE_ID.ADMIN, ROLE_ID.MANAGER] },
};

function canSeeGroup(groupId: string, roleIdEffective: number) {
  const rule = ACCESS_RULES_ID[groupId];
  if (!rule) return true;
  if (rule.deny?.includes(roleIdEffective)) return false;
  if (rule.allow) return rule.allow.includes(roleIdEffective);
  return true;
}

/* =====================
   PERF: ลด blur ตอน fullscreen/จอใหญ่ (ยังมี blur reveal อยู่)
===================== */
function useBlurProfile() {
  const [blur, setBlur] = useState({ group: 10, header: 8, link: 8 });

  useEffect(() => {
    const compute = () => {
      const w = window.innerWidth || 0;
      const dpr = window.devicePixelRatio || 1;
      const heavy = w >= 1280 || dpr >= 1.5;

      setBlur({
        group: heavy ? 4 : 10,
        header: heavy ? 3 : 8,
        link: heavy ? 3 : 8,
      });
    };

    compute();
    window.addEventListener("resize", compute, { passive: true });
    return () => window.removeEventListener("resize", compute);
  }, []);

  return blur;
}

/* ===================================================== */
export default function Sidebar({ open, onClose, openSection, toggleSection }: SidebarProps) {
  const pathname = usePathname();
  const blur = useBlurProfile();

  const [roleId, setRoleId] = useState<number | null>(null);
  const [roleName, setRoleName] = useState<string>("");

  const groupRevealVariants = useMemo<Variants>(
    () => ({
      hidden: { opacity: 0, y: 12 },
      show: {
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        transition: { duration: 0.32, ease: "easeOut" },
      },
    }),
    [blur.group],
  );

  const headerReveal = useMemo<Variants>(
    () => ({
      hidden: { opacity: 0, y: -20, filter: `blur(${blur.header}px)` },
      show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { delay: 0.1, duration: 0.4 } },
    }),
    [blur.header],
  );

  const footerReveal = useMemo<Variants>(
    () => ({
      hidden: { opacity: 0, filter: `blur(${blur.header}px)` },
      show: { opacity: 1, filter: "blur(0px)", transition: { delay: 0.8, duration: 0.5 } },
    }),
    [blur.header],
  );

  const subLinkReveal = useMemo(
    () =>
      (index: number) =>
        ({
          initial: { opacity: 0, x: -8, filter: `blur(${blur.link}px)` },
          animate: { opacity: 1, x: 0, filter: "blur(0px)" },
          transition: { duration: 0.18, delay: index * 0.04 },
        }) as const,
    [blur.link],
  );

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) return;

    try {
      const cachedId = Number(sessionStorage.getItem(SS_ROLE_ID) || "");
      const cachedName = String(sessionStorage.getItem(SS_ROLE_NAME) || "");
      if (!roleId && Number.isFinite(cachedId) && cachedId > 0) setRoleId(cachedId);
      if (!roleName && cachedName) setRoleName(cachedName);
    } catch {}

    const payload = decodeJwtPayload(token);
    const rid = extractRoleId(payload);
    const rn = extractRoleName(payload);

    if (rid) {
      setRoleId((prev) => prev ?? rid);
      try {
        sessionStorage.setItem(SS_ROLE_ID, String(rid));
      } catch {}
    }

    if (rn) {
      setRoleName((prev) => prev || rn);
      try {
        sessionStorage.setItem(SS_ROLE_NAME, rn);
      } catch {}
    }

    if (rid) return;

    (async () => {
      try {
        const res = await fetch(`${API_CONFIG.BASE_URL}Users/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;

        const me = await res.json();

        const n = Number(me?.roleId ?? me?.RoleId);
        if (Number.isFinite(n) && n > 0) {
          setRoleId((prev) => prev ?? n);
          try {
            sessionStorage.setItem(SS_ROLE_ID, String(n));
          } catch {}
        }

        const r = me?.roleName || me?.RoleName || me?.role || me?.Role || "";
        if (r) {
          setRoleName((prev) => prev || String(r));
          try {
            sessionStorage.setItem(SS_ROLE_NAME, String(r));
          } catch {}
        }
      } catch {}
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const roleNameLower = useMemo(() => normalizeRoleName(roleName), [roleName]);

  const roleIdEffective = useMemo(() => {
    if (roleId && roleId > 0) return roleId;
    const mapped = mapRoleNameToId(roleNameLower);
    if (mapped) return mapped;
    return ROLE_ID.USER;
  }, [roleId, roleNameLower]);

  const visibleMenuGroups = useMemo(() => {
    return menuGroups.filter((g) => canSeeGroup(g.id, roleIdEffective));
  }, [roleIdEffective]);

  return (
    <>
      {/* Overlay */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[8000] bg-[color:var(--idoc-sidebar-overlay)]"
            initial="closed"
            animate="open"
            exit="closed"
            variants={overlayVariants}
            onClick={onClose}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <AnimatePresence>
        {open && (
          <motion.aside
            className={`
              fixed top-0 left-0 bottom-0 h-screen w-[300px]
              px-4 py-6
              z-[9000] overflow-y-auto overflow-x-hidden
              text-[color:var(--idoc-sidebar-text)]
              ${sidebarGlass}
            `}
            initial="closed"
            animate="open"
            exit="closed"
            variants={sidebarVariants}
            onMouseLeave={onClose}
            style={{ willChange: "transform" }}
          >
            {/* Header */}
            <motion.div
              variants={headerReveal}
              initial="hidden"
              animate="show"
              className="mb-6 pb-4 border-b border-[color:var(--idoc-sidebar-border)]"
              style={{ willChange: "transform, opacity, filter" }}
            >
              <h2 className="text-xl font-semibold text-[color:var(--idoc-sidebar-text)]">
                ระบบจัดการเอกสาร
              </h2>
              <p className="text-sm mt-1 text-[color:var(--idoc-sidebar-muted)]">
                Document Management System
              </p>
            </motion.div>

            {/* Menu Groups */}
            <motion.nav className="space-y-2" variants={navVariants} initial="closed" animate="open" exit="closed">
              {visibleMenuGroups.map((group) => (
                <SidebarGroup
                  key={group.id}
                  group={group}
                  pathname={pathname}
                  openSection={openSection}
                  toggleSection={toggleSection}
                  groupRevealVariants={groupRevealVariants}
                  subLinkReveal={subLinkReveal}
                />
              ))}
            </motion.nav>

            {/* Footer */}
            <motion.div
              variants={footerReveal}
              initial="hidden"
              animate="show"
              className="mt-8 pt-4 border-t border-[color:var(--idoc-sidebar-border)]"
              style={{ willChange: "opacity, filter" }}
            />
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
/* ===================================================== 
                  SidebarGroup Component
 ===================================================== */
const SidebarGroup = memo(function SidebarGroup({
  group,
  pathname,
  openSection,
  toggleSection,
  groupRevealVariants,
  subLinkReveal,
}: {
  group: MenuGroupType;
  pathname: string;
  openSection: string | null;
  toggleSection: (key: string) => void;
  groupRevealVariants: Variants;
  subLinkReveal: (index: number) => { initial: any; animate: any; transition: any };
}) {
  if (group.href) {
    const Icon = group.icon;
    const active = pathname === group.href;

    return (
      <motion.div variants={groupRevealVariants} initial="hidden" animate="show">
        <Link
          href={group.href}
          className={`
            flex items-center gap-2 px-3 py-2 rounded-xl text-[20px] font-semibold
            ${blockGlass} ${active ? blockGlassActive : ""}
            text-[color:var(--idoc-sidebar-text)]
          `}
        >
          {Icon && <Icon className="w-4 h-4" />}
          {group.title}
        </Link>
      </motion.div>
    );
  }

  const isOpen = group.id === openSection;

  return (
    <motion.div variants={groupRevealVariants} initial="hidden" animate="show">
      <motion.button
        onClick={() => toggleSection(group.id)}
        whileHover={{ x: 2 }}
        className={`
          w-full py-2.5 px-3 rounded-xl text-[20px] font-semibold
          flex justify-between items-center
          ${blockGlass} ${isOpen ? blockGlassActive : ""}
          text-[color:var(--idoc-sidebar-text)]
        `}
      >
        <span>{group.title}</span>
        <motion.span animate={{ rotate: isOpen ? 180 : 0 }}>
          <ChevronDown className="w-4 h-4 opacity-80" />
        </motion.span>
      </motion.button>

      <AnimatePresence>
        {isOpen && group.items && (
          <motion.div
            className="overflow-hidden"
            initial="closed"
            animate="open"
            exit="closed"
            variants={submenuVariants}
            style={{ transformOrigin: "top" }}
          >
            <div className={`mt-2 rounded-xl px-2 py-2 ${submenuGlass}`}>
              <div className="space-y-1.5">
                {group.items.map((item, idx) => (
                  <SubLink
                    key={item.href}
                    href={item.href}
                    label={item.label}
                    icon={item.icon}
                    active={pathname === item.href}
                    index={idx}
                    subLinkReveal={subLinkReveal}
                  />
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
});
/* ===================================================== 
                 SubLink Component
 ===================================================== */
const SubLink = memo(function SubLink({
  href,
  label,
  icon: Icon,
  active,
  index,
  subLinkReveal,
}: {
  href: string;
  label: string;
  icon: ElementType;
  active: boolean;
  index: number;
  subLinkReveal: (index: number) => { initial: any; animate: any; transition: any };
}) {
  const anim = subLinkReveal(index);

  return (
    <motion.div initial={anim.initial} animate={anim.animate} transition={anim.transition}>
      <Link
        href={href}
        className={`
          flex items-center gap-2 px-3 py-2 rounded-lg text-[18px] font-medium
          text-[color:var(--idoc-sidebar-text)]
          border border-transparent
          ${
            active
              ? "bg-[color:var(--idoc-sidebar-item-active-bg)] border-[color:var(--idoc-sidebar-item-border)] font-semibold"
              : "hover:bg-[color:var(--idoc-sidebar-item-hover)]"
          }
        `}
      >
        <Icon className="w-4 h-4 opacity-90" />
        {label}
      </Link>
    </motion.div>
  );
});
