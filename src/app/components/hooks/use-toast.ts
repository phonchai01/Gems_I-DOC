export type ToastVariant =
  | "default"
  | "success"
  | "warning"
  | "info"
  | "destructive";

export type ToastOptions = {
  title: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number; // ms
};

function mapIcon(variant: ToastVariant) {
  switch (variant) {
    case "success":
      return "success";
    case "warning":
      return "warning";
    case "info":
      return "info";
    case "destructive":
      return "error";
    default:
      return undefined;
  }
}

/**
 * ใช้งาน:
 * toast({ title: "อัปโหลดสำเร็จ", description: "อัปโหลด 2 ไฟล์แล้ว", variant: "success" })
 */
export function toast(opts: ToastOptions) {
  // กัน SSR
  if (typeof window === "undefined") return;

  const { title, description, variant = "default", duration = 2200 } = opts;

  // dynamic import กันปัญหา SSR/Build
  void (async () => {
    const Swal = (await import("sweetalert2")).default;

    await Swal.fire({
      toast: true,
      position: "top-end",
      icon: mapIcon(variant),
      title,
      text: description,
      showConfirmButton: false,
      timer: duration,
      timerProgressBar: true,
      didOpen: (el) => {
        el.addEventListener("mouseenter", Swal.stopTimer);
        el.addEventListener("mouseleave", Swal.resumeTimer);
      },
    });
  })();
}

/** เผื่อโค้ดบางที่อยากใช้แบบ hook */
export function useToast() {
  return { toast };
}
