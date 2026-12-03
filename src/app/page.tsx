import { redirect } from "next/navigation";
import { ROUTES } from "@/constants/auth";

// The proxy sends visitors without a session on to sign in.
export default function Home() {
  redirect(ROUTES.DASHBOARD);
}
