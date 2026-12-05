"use client";

import { useSelector } from "react-redux";
import { RootState } from "@/store/redux";
import { Permission, Role } from "@/utils/enum";

// Owner/Admins may do everything; a sales rep only what their permissions
// allow (Q15). The API checks again on every request.
export const usePermission = (permission: Permission) => {
  const user = useSelector((state: RootState) => state.auth.user);
  return Boolean(user && (user.role === Role.OwnerAdmin || user.permissions.includes(permission)));
};

export const useIsOwner = () => useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin;
