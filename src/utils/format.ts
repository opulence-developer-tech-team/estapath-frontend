import { PersonName } from "@/types/user";

// Dates in the viewer's locale; the organisation's own locale and time zone
// are used for business dates from Phase 2 on.
export const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

export const fullName = (person: PersonName) => `${person.firstName} ${person.lastName}`;

// "AO" for Adaeze Okafor: the avatar on team lists.
export const initials = (person: PersonName) =>
  `${person.firstName.trim().charAt(0)}${person.lastName.trim().charAt(0)}`.toUpperCase();
