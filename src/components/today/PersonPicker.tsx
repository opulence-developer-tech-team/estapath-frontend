"use client";

import { useRouter } from "next/navigation";
import Select from "@/components/shared/Select";
import { useHydrated } from "@/hooks/useHydrated";
import { todayPage } from "@/constants/today";
import { todayContent } from "@/resources/today";
import { PersonPickerProps } from "@/types/today";

// Owner/Admin: their own list, each person's by name, and anyone whose
// access has ended while they still have buyers (15 §3.2).
export default function PersonPicker({ team, repId }: PersonPickerProps) {
  const router = useRouter();
  const hydrated = useHydrated();
  if (!team.people.length) return null;
  return (
    <Select
      label={todayContent.picker}
      value={repId ?? ""}
      disabled={!hydrated}
      onChange={(event) => router.push(todayPage(event.target.value || undefined))}
      options={[
        { value: "", label: todayContent.mine },
        ...team.people.map((person) => ({ value: person.id, label: (person.active ? todayContent.person : todayContent.noAccess)(person.name, person.buyers) })),
      ]}
    />
  );
}
