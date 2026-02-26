/*=======================
    เก็บข้อมูลหลัง Login
=======================*/
import { LoginResponse } from "./auth.service";
  
  export const saveAuth = (d: LoginResponse) => {
    localStorage.setItem("token", d.token);
    localStorage.setItem("userId", d.userId.toString());
    localStorage.setItem("firstname", d.firstname);
    localStorage.setItem("lastname", d.lastname);
    localStorage.setItem("roleId", d.roleId.toString());
    localStorage.setItem("email", d.email);
    localStorage.setItem("departmentId", d.primaryDepartmentId.toString());
  };