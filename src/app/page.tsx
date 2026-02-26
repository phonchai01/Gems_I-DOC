

import { redirect } from "next/navigation";

export default function Home() {
  redirect("/login"); // Redirect ทุกครั้งที่เปิดเว็บ
  return null;

}
