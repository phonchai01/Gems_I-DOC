"use client";

import {
  FileText,
  Image,
  FileSpreadsheet,
  File as FileIconDefault,
  FileArchive,
  Presentation,
} from "lucide-react";

interface FileIconProps {
  name: string;
  className?: string;
}

export default function FileIcon({ name, className = "" }: FileIconProps) {
  const ext = name.split(".").pop()?.toLowerCase() || "";

  const getIconConfig = () => {
    switch (ext) {
      case "pdf":
        return { icon: FileText, bg: "bg-red-100", color: "text-red-600" };

      case "doc":
      case "docx":
        return { icon: FileText, bg: "bg-blue-100", color: "text-blue-600" };

      case "xls":
      case "xlsx":
        return { icon: FileSpreadsheet, bg: "bg-green-100", color: "text-green-600" };

      case "ppt":
      case "pptx":
        return { icon: Presentation, bg: "bg-orange-100", color: "text-orange-600" };

      case "jpg":
      case "jpeg":
      case "png":
      case "gif":
      case "webp":
        return { icon: Image, bg: "bg-purple-100", color: "text-purple-600" };

      case "zip":
      case "rar":
      case "7z":
        return { icon: FileArchive, bg: "bg-amber-100", color: "text-amber-600" };

      default:
        return { icon: FileIconDefault, bg: "bg-gray-100", color: "text-gray-500" };
    }
  };

  const { icon: Icon, bg, color } = getIconConfig();

  return (
    <div
      className={`flex h-10 w-10 items-center justify-center rounded-xl ${bg} ${className}`}
    >
      <Icon className={`h-5 w-5 ${color}`} />
    </div>
  );
}
