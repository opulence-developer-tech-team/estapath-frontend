"use client";

import Link from "@/components/shared/PageLink";
import { useRouter } from "next/navigation";
import GroupDayForm from "@/components/groupDays/GroupDayForm";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { useGroupDay } from "@/hooks/useGroupDay";
import { groupDayPage } from "@/constants/groupDay";
import { groupDaysContent } from "@/resources/groupDays";
import { LoadingShape } from "@/utils/enum";

// /inspections/days/[id]/change, for an Owner/Admin while the day is open.
export default function ChangeGroupDay() {
  const { id, data, error } = useGroupDay();
  const router = useRouter();
  const snackbar = useSnackbar();
  return (
    <div data-ui-m>
      <Link href={groupDayPage(id)} className="mb-2 inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {groupDaysContent.backToDay}
      </Link>
      <PageHeader title={groupDaysContent.changeTitle} description={groupDaysContent.changeDescription} />
      <FormError message={error} />
      {!data && !error && <LoadingState message={groupDaysContent.dayLoading} shape={LoadingShape.Form} />}
      {data && !data.can.canChange && <EmptyState message={groupDaysContent.ownerOnly} />}
      {data?.can.canChange && (
        <GroupDayForm
          key={data.day.version}
          day={data.day}
          onSaved={() => {
            snackbar.show({ message: groupDaysContent.changed });
            router.replace(groupDayPage(id));
          }}
        />
      )}
    </div>
  );
}
