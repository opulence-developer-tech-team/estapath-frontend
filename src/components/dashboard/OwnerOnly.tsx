"use client";

import { useSelector } from "react-redux";
import FormError from "@/components/shared/FormError";
import { dashboardContent } from "@/resources/dashboard";
import { RootState } from "@/store/redux";
import { ChildrenProps } from "@/types/dashboard";
import { Role } from "@/utils/enum";

// Owner/Admin pages. A sales rep who types the address sees a plain "no
// access" message instead of a form the API would refuse. The API still
// checks the role on every request.
export default function OwnerOnly({ children }: ChildrenProps) {
  const role = useSelector((state: RootState) => state.auth.user?.role);
  if (role !== Role.OwnerAdmin) return <FormError message={dashboardContent.noAccess} />;
  return <>{children}</>;
}
