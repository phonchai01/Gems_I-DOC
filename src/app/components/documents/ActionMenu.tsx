"use client";

import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";

interface ActionMenuProps {
  onDownload?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export default function ActionMenu({
  onDownload,
  onEdit,
  onDelete,
}: ActionMenuProps) {
  const [open, setOpen] = useState(false);

  const btnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [pos, setPos] = useState({ top: 0, left: 0 });

  // คำนวณตำแหน่งปุ่ม
  useEffect(() => {
    if (open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setPos({
        top: rect.bottom + 4,
        left: rect.left - 80, // เลื่อนซ้าย (คง logic เดิม)
      });
    }
  }, [open]);

  // ปิดเมนูเมื่อคลิกข้างนอก (รวมถึงตอนกดจุดสามอันอื่น)
  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;

      if (
        (btnRef.current && btnRef.current.contains(target)) ||
        (menuRef.current && menuRef.current.contains(target))
      ) {
        return;
      }

      setOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const handleAction = (fn?: () => void) => {
    if (!fn) return;
    setOpen(false);
    fn();
  };

  const menu = (
    <div
      ref={menuRef}
      style={{
        position: "fixed",
        top: pos.top,
        left: pos.left,
        zIndex: 9999,
      }}
      className="idoc-am-menu"
      role="menu"
    >
      {onDownload && (
        <button
          type="button"
          onClick={() => handleAction(onDownload)}
          className="idoc-am-item"
          role="menuitem"
        >
          ดาวน์โหลด
        </button>
      )}

      {onEdit && (
        <button
          type="button"
          onClick={() => handleAction(onEdit)}
          className="idoc-am-item"
          role="menuitem"
        >
          แก้ไข
        </button>
      )}

      {onDelete && (
        <button
          type="button"
          onClick={() => handleAction(onDelete)}
          className="idoc-am-item idoc-am-item--danger"
          role="menuitem"
        >
          ลบ
        </button>
      )}
    </div>
  );

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`idoc-am-btn ${open ? "is-open" : ""}`}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        ⋮
      </button>

      {open && createPortal(menu, document.body)}
    </>
  );
}
