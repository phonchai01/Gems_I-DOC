// // src/utils/runtimeConfig.ts

// // ค่าคงที่ fallback
// const STATIC_API_CONFIG = {
//   BASE_URL: "http://localhost:5263/api/",
//   LOGIN_BASE_URL: "http://localhost:5263/api/",
// };

// type RuntimeConfig = {
//   BASE_URL: string;
//   LOGIN_BASE_URL?: string;
// };

// type MultiEnvConfig = {
//   local?: RuntimeConfig;
//   lan?: RuntimeConfig;
//   prod?: RuntimeConfig;
// };
// // 1. เปลี่ยนให้เป็นฟังก์ชันเพื่อดึง hostname ปัจจุบันมาสร้าง URL
// const getDynamicStaticConfig = (): RuntimeConfig => {
//   if (typeof window !== "undefined") {
//     const hostname = window.location.hostname;
//     // ถ้าเป็น localhost ก็ใช้ localhost, ถ้าเป็น IP (เช่น 192.168.1.78) ก็ใช้ IP นั้นเลย
//     const apiHost = hostname === "localhost" ? "localhost" : hostname;
//     return {
//       BASE_URL: `http://${apiHost}:5263/api/`,
//       LOGIN_BASE_URL: `http://${apiHost}:5263/api/`,
//     };
//   }
//   // Fallback สำหรับฝั่ง Server
//   return {
//     BASE_URL: "http://localhost:5263/api/",
//     LOGIN_BASE_URL: "http://localhost:5263/api/",
//   };
// };

// // ... (Type definitions เหมือนเดิม) ...

// let chosenConfig: RuntimeConfig | null = null;
// let loaded = false;

// function pickEnv(cfg: MultiEnvConfig): RuntimeConfig | null {
//   if (typeof window === "undefined") return cfg.prod || cfg.local || cfg.lan || null;

//   const hostname = window.location.hostname;
//   const isLocal = hostname === "localhost";
//   const isLan = hostname.startsWith("192.") || hostname.startsWith("10.");

//   if (isLocal && cfg.local) return cfg.local;
  
//   // 2. ถ้าเป็น LAN ให้พยายามใช้ config.lan ก่อน 
//   // แต่ถ้าไม่มี ให้สร้าง Dynamic URL จาก hostname ที่ใช้อยู่
//   if (isLan) {
//     if (cfg.lan) return cfg.lan;
//     return {
//       BASE_URL: `http://${hostname}:5263/api/`,
//       LOGIN_BASE_URL: `http://${hostname}:5263/api/`,
//     };
//   }

//   return cfg.prod || cfg.local || cfg.lan || null;
// }

// export async function loadRuntimeConfig() {
//   if (loaded || typeof window === "undefined") return;

//   try {
//     const win: any = window;
//     if (win.__RUNTIME_CONFIG__) {
//       const picked = pickEnv(win.__RUNTIME_CONFIG__);
//       if (picked) {
//         chosenConfig = picked;
//         loaded = true;
//         return;
//       }
//     }
//   } catch (e) {
//     console.warn("[runtimeConfig] failed, using dynamic fallback", e);
//   }

//   // 3. ใช้ Dynamic Static Config แทนค่าคงที่
//   chosenConfig = getDynamicStaticConfig();
//   loaded = true;
// }

// export function getRuntimeConfig(): RuntimeConfig {
//   if (typeof window !== "undefined") {
//     const win: any = window;
//     if (win.__RUNTIME_CONFIG__) {
//       const picked = pickEnv(win.__RUNTIME_CONFIG__);
//       if (picked) return picked;
//     }
//   }
//   if (chosenConfig) return chosenConfig;
//   return getDynamicStaticConfig(); // Fallback ตัวสุดท้าย
// }


//แบบเก่า
// src/utils/runtimeConfig.ts
// const STATIC_API_CONFIG = {
//   BASE_URL: "http://localhost:5263/api/",
//   LOGIN_BASE_URL: "http://localhost:5263/api/",
// };

// type RuntimeConfig = {
//   BASE_URL: string;
//   LOGIN_BASE_URL?: string;
// };

// type MultiEnvConfig = {
//   local?: RuntimeConfig;
//   lan?: RuntimeConfig;
//   prod?: RuntimeConfig;
// };
// let chosenConfig: RuntimeConfig | null = null;
// let loaded = false;

// function pickEnv(cfg: MultiEnvConfig): RuntimeConfig | null {
//   if (typeof window === "undefined") return cfg.prod || cfg.local || cfg.lan || null;

//   const hostname = window.location.hostname;
//   const isLocal = hostname === "localhost";
//   const isLan = hostname.startsWith("192.") || hostname.startsWith("10.");

//   if (isLocal && cfg.local) return cfg.local;
//   if (isLan && cfg.lan) return cfg.lan;
//   return cfg.prod || cfg.local || cfg.lan || null;
// }

// export async function loadRuntimeConfig() {
//   if (loaded || typeof window === "undefined") return;

//   try {
//     const win: any = window;
//     if (win.__RUNTIME_CONFIG__) {
//       const picked = pickEnv(win.__RUNTIME_CONFIG__);
//       if (picked) {
//         chosenConfig = picked;
//         loaded = true;
//         return;
//       }
//     }
//   } catch (e) {
//     console.warn("[runtimeConfig] failed, using static fallback", e);
//   }

//   chosenConfig = STATIC_API_CONFIG;
//   loaded = true;
// }

// export function getRuntimeConfig(): RuntimeConfig {
//   if (typeof window !== "undefined") {
//     const win: any = window;
//     if (win.__RUNTIME_CONFIG__) {
//       const picked = pickEnv(win.__RUNTIME_CONFIG__);
//       if (picked) return picked;
//     }
//   }
//   if (chosenConfig) return chosenConfig;
//   return STATIC_API_CONFIG;
// }
