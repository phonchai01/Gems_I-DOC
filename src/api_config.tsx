// // src/api_config.ts
// //=== ตัวแปรเก็บบ URL ===//
// let API_URL = "";
// let LOGIN_API_URL = "";
// let Document_API_URL = "";

// // ---------- ฝั่ง client (browser) ----------
// if (typeof window !== "undefined") {
//   const hostname = window.location.hostname;

//   const isDev =
//     hostname === "localhost" ||
//     hostname.startsWith("192.168.") ||
//     hostname.startsWith("10.");

//   if (isDev) {
//     // 🌐 Dev - I-DOC API
//     API_URL = "http://localhost:5263/api/";
//     LOGIN_API_URL = "http://localhost:5263/api/";
//   } else {
//     // 🌍 Prod
//     API_URL = "https://www.gems-its.com/GEMsIDocApi/api/";
//     LOGIN_API_URL = "https://www.gems-its.com/GEMsIDocApi/api/";
//   }
// }

// // ---------- Fallback กรณีรันฝั่ง server (SSR) ----------
// if (!API_URL) {
//   const envBase = process.env.NEXT_PUBLIC_API_BASE_URL;

//   if (envBase) {
//     const normalized = envBase.endsWith("/") ? envBase : `${envBase}/`;
//     API_URL = normalized;
//     LOGIN_API_URL = normalized;
//   } else {
//     API_URL = "http://localhost:5263/api/";
//     LOGIN_API_URL = "http://localhost:5263/api/";
//   }
// }

// Document_API_URL = `${API_URL}Documents/`;

// export const API_CONFIG = {
//   BASE_URL: API_URL,
//   LOGIN_BASE_URL: LOGIN_API_URL,

//   Document_API_URL,

//   USER_API: `${API_URL}Users`,

//   // ✅ เพิ่มอันนี้: สำหรับหน้า/ป็อปอัพ "แชร์เอกสาร" ให้เห็นรายชื่อผู้ใช้ทั้งหมด
//   USER_SHARE_TARGETS_API: `${API_URL}Users/share-targets`,

//   // ✅ ใส่ key ให้ครบ
//   Folder_API_URL: `${API_URL}documentfolders`, // /api/documentfolders
//   FolderPermission_API_URL: `${API_URL}FolderPermissions`,
//   DocumentPermission_API_URL: `${API_URL}documentpermissions`,
// };

// // helpers
// export const getBaseURL = () => API_CONFIG.BASE_URL;
// export const getLoginBaseURL = () => API_CONFIG.LOGIN_BASE_URL;
// export const getDocumentAPIURL = () => API_CONFIG.Document_API_URL;
// export const getUserAPIURL = () => API_CONFIG.USER_API;
// export const getUserShareTargetsAPIURL = () =>
//   API_CONFIG.USER_SHARE_TARGETS_API;
// export const getFolderAPIURL = () => API_CONFIG.Folder_API_URL;
// export const getFolderPermissionAPIURL = () =>
//   API_CONFIG.FolderPermission_API_URL;
// export const getDocumentPermissionAPIURL = () =>
//   API_CONFIG.DocumentPermission_API_URL;
// //=========================
// src/api_config.ts
// ✅ ใช้ env เป็นหลัก + มี fallback กันพัง
// ✅ normalize ให้จบด้วย /api/ เสมอ
// ✅ มี alias key เผื่อโค้ดเก่ายังเรียกอยู่

const ENV_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "";

const FALLBACK = "http://49.0.82.191:5000/GEMS_IDOC_Trainee/api/";

const normalizeApiBase = (raw: string) => {
  const b = (raw || "").trim() || FALLBACK;

  // ตัด / ท้ายให้เหลือรูปแบบเดียวก่อน
  const noTrail = b.replace(/\/+$/, "");

  // ถ้าลงท้ายด้วย /api -> ทำให้เป็น /api/
  if (noTrail.toLowerCase().endsWith("/api")) return `${noTrail}/`;

  // ถ้ายังไม่มี /api -> เติมให้
  return `${noTrail}/api/`;
};

const API_URL = normalizeApiBase(ENV_BASE);
const LOGIN_API_URL = API_URL;

export const API_CONFIG = {
  // ✅ ชื่อหลักที่ควรใช้
  BASE_URL: API_URL,
  LOGIN_BASE_URL: LOGIN_API_URL,

  // ✅ alias กันโค้ดเก่า (ป้องกัน undefined)
  API_URL: API_URL,
  LOGIN_API_URL: LOGIN_API_URL,

  // ✅ URL สำเร็จรูป
  AUTH_LOGIN_URL: `${LOGIN_API_URL}Auth/login`,

  Document_API_URL: `${API_URL}Documents/`,

  USER_API: `${API_URL}Users`,
  USER_SHARE_TARGETS_API: `${API_URL}Users/share-targets`,

  Folder_API_URL: `${API_URL}documentfolders`,
  FolderPermission_API_URL: `${API_URL}FolderPermissions`,
  DocumentPermission_API_URL: `${API_URL}documentpermissions`,
};

// helpers
export const getBaseURL = () => API_CONFIG.BASE_URL;
export const getLoginBaseURL = () => API_CONFIG.LOGIN_BASE_URL;
export const getDocumentAPIURL = () => API_CONFIG.Document_API_URL;
export const getUserAPIURL = () => API_CONFIG.USER_API;
export const getUserShareTargetsAPIURL = () =>
  API_CONFIG.USER_SHARE_TARGETS_API;
export const getFolderAPIURL = () => API_CONFIG.Folder_API_URL;
export const getFolderPermissionAPIURL = () =>
  API_CONFIG.FolderPermission_API_URL;
export const getDocumentPermissionAPIURL = () =>
  API_CONFIG.DocumentPermission_API_URL;