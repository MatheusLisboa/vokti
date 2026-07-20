import { redirect } from "next/navigation";

export default function HomePage() {
  // Login/middleware decidem o destino (tenant → /dashboard, superadmin → /superadmin)
  redirect("/login");
}
