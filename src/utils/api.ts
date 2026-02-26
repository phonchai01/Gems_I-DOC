// src/utils/api.ts
// import { API_CONFIG } from "../api_config";
// export interface CreateUserPayload {
//   username: string;
//   password: string;              // ส่ง plain-text password ไปก่อน
//   email: string;
//   firstName: string;
//   lastName: string;
//   primaryDepartmentId: number;   // ต้องตรงกับ backend
//   roleId: number;
// }

// export interface UpdateUserPayload {
//   username: string;
//   password?: string | null;      // null = ไม่เปลี่ยนรหัสผ่าน
//   email: string;
//   firstName: string;
//   lastName: string;
//   primaryDepartmentId: number;
//   roleId: number;
// }

// export async function fetchUsersFromApi(token?: string) {
//   const res = await fetch(`${API_CONFIG.BASE_URL}Users`, {
//     method: "GET",
//     headers: {
//       "Content-Type": "application/json",
//       ...(token ? { Authorization: `Bearer ${token}` } : {}),
//     },
//   });

//   if (!res.ok) {
//     const text = await res.text();
//     throw new Error(text || "โหลดข้อมูลผู้ใช้ล้มเหลว");
//   }

//   return await res.json();
// }

// /* ============================================================
//    1) GET USERS
//    GET /api/Users
// ============================================================ */
// export async function fetchUsersFromApi(token?: string) {
//   const res = await fetch("http://localhost:5263/api/Users", {
//     method: "GET",
//     headers: {
//       "Content-Type": "application/json",
//       ...(token ? { Authorization: `Bearer ${token}` } : {}),
//     },
//   });

//   if (!res.ok) {
//     throw new Error("ไม่สามารถโหลดรายชื่อผู้ใช้ได้");
//   }

//   return await res.json();
// }

// /* ============================================================
//    2) CREATE USER
//    POST /api/Users
// ============================================================ */
// export async function createUserApi(payload: CreateUserPayload, token?: string) {
//   const res = await fetch("http://localhost:5263/api/Users", {
//     method: "POST",
//     headers: {
//       "Content-Type": "application/json",
//       ...(token ? { Authorization: `Bearer ${token}` } : {}),
//     },
//     body: JSON.stringify(payload),
//   });

//   if (!res.ok) {
//     const text = await res.text();
//     throw new Error(text || "การสร้างผู้ใช้ล้มเหลว");
//   }

//   return await res.json();
// }

/* ============================================================
   3) UPDATE USER
   PUT /api/Users/{id}
============================================================ */
// export async function updateUserApi(id: number, payload: UpdateUserPayload, token?: string) {
//   const res = await fetch(`${API_CONFIG.BASE_URL}Users/${id}`, {
//     method: "POST",
//     headers: { "Content-Type": "application/json",
//       ...(token ? { Authorization: `Bearer ${token}` } : {}),
//     },
//     body: JSON.stringify(payload),
//   });

//   if (!res.ok) {
//     const text = await res.text();
//     throw new Error(text || "การอัปเดตผู้ใช้ล้มเหลว");
//   }

//   return await res.json();
// }

// /* ============================================================
//    4) DELETE USER
//    DELETE /api/Users/{id}
// ============================================================ */
// const deleteUser = async (u: any) => {
//   await fetch(`${API_CONFIG.BASE_URL}Users/delete`, {
//     method: "POST",
//     headers: { "Content-Type": "application/json" },
//     body: JSON.stringify({ id: u.id }),
//   });

//   setUsers(prev => prev.filter(x => x.id !== u.id));
// };