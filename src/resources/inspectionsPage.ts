// The words of the Inspections page, apart from the buyer page's own
// (resources/inspections.ts), so that this list ships only what it shows.
export const inspectionsPageContent = {
  title: "Inspections",
  ownerDescription: "Site visits and video tours booked with buyers, soonest first.",
  repDescription: "Site visits and video tours with your buyers, soonest first.",
  loading: "Loading inspections…",
  empty: "No inspections booked. Book one from a buyer's page.",
  today: "Today",
  tomorrow: "Tomorrow",
  later: "Later",
  earlier: "Still to close",
  groupDays: "Group days",
  noGroupDays: "Days when many buyers visit together.",
  dayLine: (taken: number) => (taken === 1 ? "1 person coming" : `${taken} people coming`),
};
