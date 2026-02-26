// src/app/components/documents/useUploadDocs.ts

import { useState } from "react";

export default function useUploadDocs(departmentFilter: string) {
  const [uploadedDocs, setUploadedDocs] = useState<any[]>([]);

  const uploadFiles = (files: File[]) => {
    const today = new Date();
    const date = `${today.getDate()}/${today.getMonth() + 1}/${today.getFullYear()}`;

    const mapType = (ext: string) => {
      if (["pdf"].includes(ext)) return "pdf";
      if (["doc", "docx"].includes(ext)) return "word";
      if (["xls", "xlsx"].includes(ext)) return "excel";
      return "unknown";
    };

    const docs = files.map((file, i) => {
      const ext = file.name.split(".").pop()?.toLowerCase() || "";

      const sizeKB =
        file.size < 1024
          ? file.size + "B"
          : Math.round(file.size / 1024) + "KB";

      return {
        id: "upload-" + Date.now() + "-" + i,
        name: file.name,
        date,
        size: sizeKB,
        type: mapType(ext),
        owner: "Admin",
        department:
          departmentFilter === "ทั้งหมด"
            ? "Application Support"
            : departmentFilter,
        status: "Pending",
      };
    });

    setUploadedDocs((prev) => [...docs, ...prev]);
  };

  return { uploadedDocs, uploadFiles };
}
