"use client";

import { useCallback, useRef } from "react";
import Swal from "sweetalert2";
import { authFetch } from "@/lib/authFetch";
import { API_CONFIG } from "@/api_config";

interface UploadButtonProps {
  onUpload?: (
    files: File[],
    description: string,
    folderId: number | null,
  ) => void | Promise<void>;

  defaultFolderId?: number | null;

  // ถ้า true = บังคับต้องเลือกโฟลเดอร์ (ห้าม Root)
  requireRealFolder?: boolean;

  // ถ้า true = อนุญาต Root
  allowRoot?: boolean;

  // ✅ เพิ่ม: จำกัดไฟล์/ขนาด/ชนิด
  accept?: string; // เช่น ".pdf,.doc,.docx,.xlsx,.png"
  maxFiles?: number; // default 20
  maxFileSizeMB?: number; // default 50
  maxTotalSizeMB?: number; // default 200

  // ✅ ปรับชื่อปุ่ม
  buttonLabel?: string;
}

/* =========================
  Auth/Role helpers (ให้ logic เหมือน MyDocuments)
========================= */
const SYSTEM_OWNER_USER_ID =
  Number(process.env.NEXT_PUBLIC_SYSTEM_OWNER_USER_ID ?? "1") || 1;

function readLS(...keys: string[]) {
  if (typeof window === "undefined") return "";
  for (const k of keys) {
    const v = window.localStorage.getItem(k);
    if (v != null && String(v).trim() !== "") return String(v).trim();
  }
  return "";
}

function pickNumber(v: any, fallback: number | null = null) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return n;
}

function isAdminNow() {
  const roleId = readLS("roleId", "RoleId", "roleID", "RoleID");
  const roleName = readLS("roleName", "RoleName", "role", "Role").toLowerCase();
  return roleId === "1" || roleName.includes("admin");
}

function isManagerNow() {
  const roleId = readLS("roleId", "RoleId", "roleID", "RoleID");
  const roleName = readLS("roleName", "RoleName", "role", "Role").toLowerCase();
  return (
    roleId === "2" ||
    roleName.includes("manager") ||
    roleName.includes("หัวหน้า")
  );
}

function canSeeCentralFoldersNow() {
  return isAdminNow() || isManagerNow();
}

function isCentralFolder(depId: number, ownerId: number) {
  return depId === 0 && ownerId === SYSTEM_OWNER_USER_ID;
}

/* =========================
  UserDepartments tolerant map
========================= */
interface ApiUserDepartmentRow {
  userId: number;
  departmentId: number;
  isPrimary?: boolean;
}

function mapUserDeptRow(r: any): ApiUserDepartmentRow | null {
  const userId = pickNumber(r?.userId ?? r?.UserId, null);
  const departmentId = pickNumber(r?.departmentId ?? r?.DepartmentId, null);
  if (userId == null || departmentId == null) return null;

  const isPrimaryRaw = r?.isPrimary ?? r?.IsPrimary ?? r?.primary ?? r?.Primary;
  const isPrimary = Boolean(isPrimaryRaw);

  return { userId, departmentId, isPrimary };
}

function resolveAllowedDeptIds(
  userDeptRaw: any,
  myUserId: number,
  primaryDeptIdLS: number | null,
) {
  const rows = Array.isArray(userDeptRaw) ? userDeptRaw : [];
  const set = new Set<number>();

  for (const r of rows) {
    const m = mapUserDeptRow(r);
    if (!m) continue;
    if (Number(m.userId) !== Number(myUserId)) continue;
    if (m.departmentId > 0) set.add(Number(m.departmentId));
  }

  if (primaryDeptIdLS && primaryDeptIdLS > 0) set.add(Number(primaryDeptIdLS));
  return Array.from(set);
}

/* =========================
  Folder types
========================= */
type FolderFromApi = {
  folderId: number;
  folderName: string;
  parentId?: number | null;
  fullPath?: string | null;
  level?: number | null;

  departmentId?: number | null;
  ownerId?: number | null;
};

function normalizeFolders(raw: any): FolderFromApi[] {
  const list = Array.isArray(raw) ? raw : [];
  return list
    .map((f: any) => ({
      folderId: Number(f.folderId ?? f.FolderId ?? 0),
      folderName: String(f.folderName ?? f.FolderName ?? ""),
      parentId:
        f.parentId ??
        f.ParentId ??
        f.parentFolderId ??
        f.ParentFolderId ??
        null,
      fullPath: f.fullPath ?? f.FullPath ?? null,
      level: f.level ?? f.Level ?? null,
      departmentId: f.departmentId ?? f.DepartmentId ?? null,
      ownerId:
        f.ownerId ??
        f.OwnerId ??
        f.ownerUserId ??
        f.OwnerUserId ??
        f.ownerUserID ??
        f.OwnerUserID ??
        null,
    }))
    .filter((x) => x.folderId > 0 && x.folderName.trim() !== "");
}

function computeDepth(f: FolderFromApi): number {
  if (typeof f.level === "number" && !Number.isNaN(f.level)) {
    return Math.max(0, f.level);
  }
  const p = String(f.fullPath ?? "").trim();
  if (!p) return 0;
  return Math.max(0, p.split("/").length - 1);
}

function indent(depth: number): string {
  return "\u00A0\u00A0\u00A0".repeat(depth);
}

function uniqAppendFiles(prev: File[], add: File[]) {
  const key = (x: File) => `${x.name}__${x.size}__${x.lastModified}`;
  const map = new Map(prev.map((f) => [key(f), f]));
  for (const f of add) map.set(key(f), f);
  return Array.from(map.values());
}

function formatBytes(bytes: number) {
  const b = Math.max(0, bytes || 0);
  if (b >= 1024 * 1024 * 1024)
    return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  if (b >= 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${b} B`;
}

function escapeHtml(str: string) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function allowFolderByClient(
  f: FolderFromApi,
  allowSet: Set<number>,
  myUserId: number,
) {
  const depId = Number(f.departmentId ?? 0) || 0;
  const ownerId = Number(f.ownerId ?? 0) || 0;

  // depId=0 => personal/shared/central
  if (depId === 0) {
    if (ownerId === myUserId) return true; // ของฉัน
    if (isCentralFolder(depId, ownerId)) return canSeeCentralFoldersNow(); // ส่วนกลาง
    return true; // shared/personal ของคนอื่น (backend ส่งมา = มีสิทธิ์แล้ว)
  }

  // depId>0 => โฟลเดอร์แผนก
  if (isAdminNow()) return true;
  if (allowSet.size === 0) return false;
  return allowSet.has(depId);
}

export default function UploadButton({
  onUpload,
  defaultFolderId = null,
  requireRealFolder = false,
  allowRoot = true,
  accept,
  maxFiles = 20,
  maxFileSizeMB = 50,
  maxTotalSizeMB = 200,
  buttonLabel = "อัปโหลดเอกสาร",
}: UploadButtonProps) {
  // ✅ เผื่อบางหน้าต้องการ ref input (ไม่ได้ใช้ใน swal)
  const fileInputRef = useRef<HTMLInputElement>(null);

  const openUploadSwal = useCallback(async () => {
    let selectedFiles: File[] = [];
    let folderId: number | null = defaultFolderId ?? null;

    let folders: FolderFromApi[] = [];
    let folderSearch = "";

    const mustChooseFolder = requireRealFolder || !allowRoot;

    const totalBytes = () =>
      selectedFiles.reduce((sum, f) => sum + (f?.size || 0), 0);

    const authFetchNoStore = (url: string, init?: RequestInit) =>
      authFetch(url, { ...(init ?? {}), cache: "no-store" });

    const renderFileList = (root: HTMLElement) => {
      const listEl = root.querySelector(
        "#swal-file-list",
      ) as HTMLDivElement | null;
      const countEl = root.querySelector(
        "#swal-file-count",
      ) as HTMLSpanElement | null;
      const emptyEl = root.querySelector(
        "#swal-file-empty",
      ) as HTMLDivElement | null;
      const clearBtn = root.querySelector(
        "#swal-clear",
      ) as HTMLDivElement | null;
      const totalEl = root.querySelector(
        "#swal-total-size",
      ) as HTMLSpanElement | null;

      if (!listEl || !countEl || !emptyEl || !clearBtn || !totalEl) return;

      countEl.textContent = String(selectedFiles.length);
      totalEl.textContent = formatBytes(totalBytes());

      if (selectedFiles.length === 0) {
        emptyEl.style.display = "block";
        clearBtn.style.display = "none";
        listEl.innerHTML = "";
        return;
      }

      emptyEl.style.display = "none";
      clearBtn.style.display = "block";

      listEl.innerHTML = selectedFiles
        .map((f, idx) => {
          const size = formatBytes(f.size);
          const safeName = escapeHtml(f.name);
          return `
            <div class="uf-item">
              <div class="uf-left">
                <div class="uf-dot"></div>
                <div class="uf-meta">
                  <div class="uf-name" title="${safeName}">${safeName}</div>
                  <div class="uf-sub">${size}</div>
                </div>
              </div>
              <button class="uf-remove" type="button" data-idx="${idx}" aria-label="remove">✕</button>
            </div>
          `;
        })
        .join("");
    };

    const getFilteredFolders = () => {
      const q = folderSearch.trim().toLowerCase();
      if (!q) return folders;

      return folders.filter((f) => {
        const a = String(f.fullPath || f.folderName).toLowerCase();
        return a.includes(q);
      });
    };

    const renderFolderOptions = (root: HTMLElement) => {
      const sel = root.querySelector(
        "#swal-folder",
      ) as HTMLSelectElement | null;
      const hint = root.querySelector(
        "#swal-folder-hint",
      ) as HTMLDivElement | null;
      const count = root.querySelector(
        "#swal-folder-count",
      ) as HTMLSpanElement | null;

      if (!sel) return;

      const filtered = getFilteredFolders();

      const sorted = [...filtered].sort((a, b) => {
        const ap = String(a.fullPath || a.folderName).toLowerCase();
        const bp = String(b.fullPath || b.folderName).toLowerCase();
        return ap.localeCompare(bp);
      });

      const rootOpt = mustChooseFolder
        ? `<option value="" disabled>— กรุณาเลือกโฟลเดอร์ —</option>`
        : `<option value="">— หน้าแรก (Root) —</option>`;

      sel.innerHTML =
        rootOpt +
        sorted
          .map((f) => {
            const depth = computeDepth(f);
            const label = `${indent(depth)}${escapeHtml(
              f.fullPath || f.folderName,
            )}`;
            return `<option value="${f.folderId}">${label}</option>`;
          })
          .join("");

      if (folderId != null && !sorted.some((x) => x.folderId === folderId)) {
        folderId = null;
      }

      sel.value = folderId == null ? "" : String(folderId);

      if (count) count.textContent = String(folders.length);
      if (hint) {
        if (!folders.length) hint.textContent = "ยังไม่มีโฟลเดอร์";
        else if (folderSearch.trim() && !sorted.length)
          hint.textContent = "ไม่พบโฟลเดอร์ตามคำค้นหา";
        else hint.textContent = "";
      }

      if (mustChooseFolder && sel.value === "") {
        const first = sel.querySelector(
          'option[value=""]',
        ) as HTMLOptionElement | null;
        if (first) first.selected = true;
      }
    };

    const loadFolders = async (root: HTMLElement) => {
      const hint = root.querySelector(
        "#swal-folder-hint",
      ) as HTMLDivElement | null;

      const myUserId = pickNumber(readLS("userId", "UserId"), 0) ?? 0;
      const primaryDeptIdLS = pickNumber(
        readLS("departmentId", "DepartmentId"),
        null,
      );

      try {
        if (hint) hint.textContent = "กำลังโหลดโฟลเดอร์...";

        let allowIds: number[] = [];
        try {
          const udRes = await authFetchNoStore(
            `${API_CONFIG.BASE_URL}UserDepartments`,
          );
          if (udRes.ok) {
            const rawUD = await udRes.json().catch(() => []);
            allowIds = resolveAllowedDeptIds(rawUD, myUserId, primaryDeptIdLS);
          } else {
            allowIds =
              primaryDeptIdLS && primaryDeptIdLS > 0 ? [primaryDeptIdLS] : [];
          }
        } catch {
          allowIds =
            primaryDeptIdLS && primaryDeptIdLS > 0 ? [primaryDeptIdLS] : [];
        }
        const allowSet = new Set<number>(allowIds);

        const res = await authFetchNoStore(
          `${API_CONFIG.Folder_API_URL}?format=flat`,
        );
        if (!res.ok) {
          if (hint) hint.textContent = "โหลดโฟลเดอร์ไม่สำเร็จ";
          folders = [];
          renderFolderOptions(root);
          return;
        }

        const raw = await res.json().catch(() => []);
        const mapped = normalizeFolders(raw);

        folders = mapped.filter((f) =>
          allowFolderByClient(f, allowSet, myUserId),
        );

        if (hint) hint.textContent = folders.length ? "" : "ยังไม่มีโฟลเดอร์";
        renderFolderOptions(root);
      } catch {
        if (hint) hint.textContent = "โหลดโฟลเดอร์ไม่สำเร็จ";
        folders = [];
        renderFolderOptions(root);
      }
    };

    const result = await Swal.fire({
      title: "",
      showCancelButton: true,
      confirmButtonText: "อัปโหลด",
      cancelButtonText: "ยกเลิก",
      reverseButtons: true,
      focusConfirm: false,

      width: "min(980px, 92vw)" as any,
      grow: false,
      heightAuto: false,
      allowOutsideClick: false,
      showCloseButton: true,
      showLoaderOnConfirm: true,

      // ✅ สำคัญ: ให้ CSS เราคุมปุ่มเองเต็มๆ
      buttonsStyling: false,

      customClass: {
        popup: "swal-upload-popup",
        confirmButton: "swal-upload-confirm",
        cancelButton: "swal-upload-cancel",
      },

      html: `
<div class="uf-wrap">
  <div class="uf-head">
    <div class="uf-title">
      <span class="uf-ico">⇪</span>
      อัปโหลดเอกสารใหม่
    </div>
    <div class="uf-subtitle">ลากไฟล์มาวาง หรือคลิกเพื่อเลือกไฟล์ • รองรับหลายไฟล์</div>
  </div>

  <div class="uf-body">
    <input id="swal-file-input" type="file" multiple style="display:none" />

    <div class="uf-grid">
      <div>
        <div id="swal-drop" class="uf-drop">
          <div class="uf-drop-top">
            <div class="uf-ico">📄</div>
            <div class="uf-drop-text">
              <b>คลิกเพื่อเลือกไฟล์</b>
              <span>หรือ ลากไฟล์มาวางที่นี่</span>
            </div>
          </div>

          <div class="uf-files">
            <div class="uf-files-head">
              <div class="left">
                ไฟล์ที่เลือก (<span id="swal-file-count">0</span>) • รวม <span id="swal-total-size">0 KB</span>
              </div>
              <div id="swal-clear" class="right" style="display:none">ลบทั้งหมด</div>
            </div>

            <div id="swal-file-empty" class="uf-empty">ยังไม่ได้เลือกไฟล์</div>
            <div id="swal-file-list" class="uf-list"></div>
          </div>
        </div>
      </div>

      <div class="uf-side">
        <div class="uf-label">เลือกโฟลเดอร์ ${
          mustChooseFolder ? `<span class="uf-required">*</span>` : ``
        }</div>

        <input id="swal-folder-search" class="uf-search" placeholder="ค้นหาโฟลเดอร์..." />

        <div class="uf-smallrow">
          <div class="uf-meta2">ทั้งหมด <b><span id="swal-folder-count">0</span></b> โฟลเดอร์</div>
          <div class="uf-meta2">${allowRoot ? "เลือก Root ได้" : "ต้องเลือกโฟลเดอร์"}</div>
        </div>

        <div style="height:10px"></div>

        <select id="swal-folder" class="uf-select">
          <option value="">กำลังโหลด...</option>
        </select>
        <div id="swal-folder-hint" class="uf-hint"></div>

        <div style="height:12px"></div>

        <div class="uf-label">คำอธิบาย (ไม่บังคับ)</div>
        <textarea id="swal-desc" class="uf-textarea" placeholder="เช่น รายงานประชุมประจำเดือน มกราคม 2567..."></textarea>
      </div>
    </div>
  </div>
</div>
      `,

      didOpen: async () => {
        const root = Swal.getHtmlContainer() as HTMLElement;

        const drop = root.querySelector("#swal-drop") as HTMLDivElement | null;
        const input = root.querySelector(
          "#swal-file-input",
        ) as HTMLInputElement | null;
        const clearBtn = root.querySelector(
          "#swal-clear",
        ) as HTMLDivElement | null;

        const folderSel = root.querySelector(
          "#swal-folder",
        ) as HTMLSelectElement | null;
        const descEl = root.querySelector(
          "#swal-desc",
        ) as HTMLTextAreaElement | null;
        const folderSearchEl = root.querySelector(
          "#swal-folder-search",
        ) as HTMLInputElement | null;

        if (
          !drop ||
          !input ||
          !clearBtn ||
          !folderSel ||
          !descEl ||
          !folderSearchEl
        )
          return;

        if (accept) input.setAttribute("accept", accept);

        descEl.value = "";
        folderId = defaultFolderId ?? null;
        folderSearchEl.value = "";
        folderSearch = "";

        await loadFolders(root);

        folderSearchEl.oninput = () => {
          folderSearch = folderSearchEl.value || "";
          renderFolderOptions(root);
        };

        folderSel.onchange = () => {
          folderId = folderSel.value ? Number(folderSel.value) : null;
        };

        input.onchange = () => {
          const files = input.files ? Array.from(input.files) : [];
          if (files.length)
            selectedFiles = uniqAppendFiles(selectedFiles, files);
          input.value = "";
          renderFileList(root);
        };

        drop.addEventListener("click", () => input.click());

        const setDrag = (on: boolean) => {
          if (on) drop.classList.add("uf-drag");
          else drop.classList.remove("uf-drag");
        };

        drop.addEventListener("dragenter", (e) => {
          e.preventDefault();
          e.stopPropagation();
          setDrag(true);
        });
        drop.addEventListener("dragover", (e) => {
          e.preventDefault();
          e.stopPropagation();
          setDrag(true);
        });
        drop.addEventListener("dragleave", (e) => {
          e.preventDefault();
          e.stopPropagation();
          setDrag(false);
        });
        drop.addEventListener("drop", (e) => {
          e.preventDefault();
          e.stopPropagation();
          setDrag(false);

          const files = e.dataTransfer?.files
            ? Array.from(e.dataTransfer.files)
            : [];
          if (files.length)
            selectedFiles = uniqAppendFiles(selectedFiles, files);
          renderFileList(root);
        });

        root.addEventListener("click", (e) => {
          const t = e.target as HTMLElement;
          const btn = t?.closest?.(".uf-remove") as HTMLElement | null;
          if (!btn) return;
          const idx = Number(btn.getAttribute("data-idx") || -1);
          if (idx < 0) return;
          selectedFiles = selectedFiles.filter((_, i) => i !== idx);
          renderFileList(root);
        });

        clearBtn.onclick = () => {
          selectedFiles = [];
          renderFileList(root);
        };

        renderFileList(root);
      },

      preConfirm: async () => {
        const root = Swal.getHtmlContainer() as HTMLElement;
        const folderSel = root.querySelector(
          "#swal-folder",
        ) as HTMLSelectElement | null;
        const descEl = root.querySelector(
          "#swal-desc",
        ) as HTMLTextAreaElement | null;

        const desc = (descEl?.value ?? "").trim();
        const fid = folderSel?.value ? Number(folderSel.value) : null;

        if (!onUpload) {
          Swal.showValidationMessage("ยังไม่ได้ผูก onUpload");
          return;
        }

        if (selectedFiles.length === 0) {
          Swal.showValidationMessage("กรุณาเลือกไฟล์ก่อนอัปโหลด");
          return;
        }

        if (maxFiles > 0 && selectedFiles.length > maxFiles) {
          Swal.showValidationMessage(`เลือกได้ไม่เกิน ${maxFiles} ไฟล์`);
          return;
        }

        const maxEachBytes = maxFileSizeMB * 1024 * 1024;
        const tooBig = selectedFiles.find((f) => (f?.size || 0) > maxEachBytes);
        if (maxFileSizeMB > 0 && tooBig) {
          Swal.showValidationMessage(
            `ไฟล์ "${tooBig.name}" ใหญ่เกิน ${maxFileSizeMB} MB`,
          );
          return;
        }

        const total = totalBytes();
        const maxTotalBytes = maxTotalSizeMB * 1024 * 1024;
        if (maxTotalSizeMB > 0 && total > maxTotalBytes) {
          Swal.showValidationMessage(
            `ขนาดรวมไฟล์เกิน ${maxTotalSizeMB} MB (ตอนนี้ ${formatBytes(total)})`,
          );
          return;
        }

        if (mustChooseFolder && fid == null) {
          Swal.showValidationMessage("กรุณาเลือกโฟลเดอร์");
          return;
        }

        try {
          await onUpload(selectedFiles, desc, fid);
          return true;
        } catch (e: any) {
          Swal.showValidationMessage(
            e?.message ? String(e.message) : "อัปโหลดไม่สำเร็จ",
          );
          return;
        }
      },
    });

    if (result.isConfirmed) {
      Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: "อัปโหลดสำเร็จ",
        showConfirmButton: false,
        timer: 1800,
        timerProgressBar: true,
      });
    }
  }, [
    onUpload,
    defaultFolderId,
    requireRealFolder,
    allowRoot,
    accept,
    maxFiles,
    maxFileSizeMB,
    maxTotalSizeMB,
  ]);

  return (
    <>
      {/* ✅ เผื่อบางที่อยากเรียก input ตรงๆ */}
      <input ref={fileInputRef} type="file" className="hidden" />
      <button
        type="button"
        onClick={openUploadSwal}
        className="group inline-flex items-center gap-3 rounded-2xl bg-gradient-to-b from-[#e9b76d] to-[#c88a41] dark:from-[#60a5fa] dark:to-[#2563eb] px-6 py-3 text-[15px] font-semibold text-white shadow-lg transition-all hover:shadow-xl hover:scale-[1.01] active:scale-[0.99]"
      >
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/20 dark:bg-white/10">
          ⇪
        </span>
        <span>{buttonLabel}</span>
        <span className="opacity-80">✨</span>
      </button>
    </>
  );
}
