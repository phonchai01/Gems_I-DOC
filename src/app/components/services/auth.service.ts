// /*========================
//     กำหนดรูปแบบส่งไปรับกลับ
// ==========================*/
// import axios from "axios";
 
// export interface LoginRequest {
//   username: string;
//   password: string;
// }
 
// export interface LoginResponse {
//   userId: number;      
//   email: string;
//   firstname: string;
//   lastname: string;
//   roleId: number;
//   primaryDepartmentId: number;
//   token: string;
//   expire: string;
// }
 
 
 
// export const loginService = async (payload: LoginRequest): Promise<LoginResponse> => {
//   const res = await axios.post<LoginResponse>(
//     `${process.env.NEXT_PUBLIC_API_URL}/api/Auth/login`,
//     payload
//   );
//   return res.data;
// };
 
/*========================
    กำหนดรูปแบบส่งไปรับกลับ
==========================*/
import axios from "axios";
import { API_CONFIG } from "@/api_config";

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  userId: number;
  email: string;
  firstname: string;
  lastname: string;
  roleId: number;
  primaryDepartmentId: number;
  token: string;
  expire: string;
}

export const loginService = async (
  payload: LoginRequest
): Promise<LoginResponse> => {
  // ✅ LOGIN_BASE_URL ควรจบด้วย /api/ อยู่แล้ว
  const url = `${API_CONFIG.LOGIN_BASE_URL}Auth/login`;

  const res = await axios.post<LoginResponse>(url, payload);
  return res.data;
};