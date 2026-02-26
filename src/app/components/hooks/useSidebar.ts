"use client";

import { useState } from "react";

export function useSidebar() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [openSection, setOpenSection] = useState<string | null>("documents");

  const toggleSidebar = () => setSidebarOpen((v) => !v);
  const closeSidebar = () => setSidebarOpen(false);

  const toggleSection = (key: string) =>
    setOpenSection((prev) => (prev === key ? null : key));

  return {
    sidebarOpen,
    openSection,
    toggleSidebar,
    closeSidebar,
    toggleSection,
  };
}
