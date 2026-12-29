"use client";

import Link from "@/components/shared/PageLink";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import GroupDayForm from "@/components/groupDays/GroupDayForm";
import EmptyState from "@/components/shared/EmptyState";
import PageHeader from "@/components/shared/PageHeader";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { GROUP_DAYS_PAGE, groupDayPage } from "@/constants/groupDay";
import { groupDaysContent } from "@/resources/groupDays";
import { RootState } from "@/store/redux";
import { Role } from "@/utils/enum";

// /inspections/days/new, for an Owner/Admin.
export default function NewGroupDay() {
  const isOwner = useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin;
  const router = useRouter();
  const snackbar = useSnackbar();
  return (
    <div data-ui-m>
      <Link href={GROUP_DAYS_PAGE} className="mb-2 inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {groupDaysContent.back}
      </Link>
      <PageHeader title={groupDaysContent.newTitle} description={groupDaysContent.newDescription} />
      {isOwner ? (
        <GroupDayForm
          onSaved={(day) => {
            snackbar.show({ message: groupDaysContent.saved });
            router.replace(groupDayPage(day.id));
          }}
        />
      ) : (
        <EmptyState message={groupDaysContent.ownerOnly} />
      )}
    </div>
  );
}
