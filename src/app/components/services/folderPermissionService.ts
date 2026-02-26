import { API_CONFIG } from "@/api_config"; // หรือ path ที่ถูกต้องตามโปรเจคคุณ

export interface FolderPermissionDto {
  permissionId: number;
  folderId: number;
  userId: number;
  userName: string;
  accessLevel: string;
}

export const folderPermissionService = {
  
  // 1. GET Permissions
  getPermissions: async (folderId: number): Promise<FolderPermissionDto[]> => {
    try {
      const url = `${API_CONFIG.FolderPermission_API_URL}/folder/${folderId}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error("Failed to fetch permissions");
      return await response.json();
    } catch (error) {
      console.error("Get Permissions Error:", error);
      throw error;
    }
  },

  // 2. ADD Permission
  addPermission: async (folderId: number, userId: number, accessLevel: string) => {
    try {
      const url = `${API_CONFIG.FolderPermission_API_URL}/folder/${folderId}`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, accessLevel }),
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Failed to add permission");
      }
      return await response.json();
    } catch (error) {
      console.error("Add Permission Error:", error);
      throw error;
    }
  },

  // 3. UPDATE Permission (POST)
  updatePermission: async (permissionId: number, accessLevel: string) => {
    try {
      const url = `${API_CONFIG.FolderPermission_API_URL}/update/${permissionId}`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: 0, accessLevel }), 
      });
      if (!response.ok) throw new Error("Failed to update permission");
      return await response.json();
    } catch (error) {
      console.error("Update Permission Error:", error);
      throw error;
    }
  },

  // 4. DELETE Permission (POST)
  removePermission: async (permissionId: number) => {
    try {
      const url = `${API_CONFIG.FolderPermission_API_URL}/delete/${permissionId}`;
      const response = await fetch(url, {
        method: "POST",
      });
      if (!response.ok) throw new Error("Failed to remove permission");
      return await response.json();
    } catch (error) {
      console.error("Remove Permission Error:", error);
      throw error;
    }
  }
};