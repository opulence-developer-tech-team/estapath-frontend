export const collectionsContent = {
  title: "Collections",
  description: "Money in this month, what is overdue, and what falls due soon.",
  descriptionRep: "Money in this month, what is overdue, and what falls due soon, for your buyers.",
  loading: "Adding up collections…",
  figures: "Collections figures",
  // Collected this month
  collected: "Collected this month",
  collectedHint: (count: number) => `${count} confirmed ${count === 1 ? "payment" : "payments"}`,
  pending: (amount: string, count: number) => `${amount} waiting to be verified (${count})`,
  noPending: "Nothing waiting to be verified",
  // Overdue
  overdue: "Overdue",
  overdueHint: (buyers: number) => (buyers === 1 ? "1 buyer behind" : `${buyers} buyers behind`),
  nothingOverdue: "No buyer is behind",
  covered: (amount: string, count: number) => `Not counted: ${amount} on ${count === 1 ? "1 sale" : `${count} sales`} covered by payments waiting to be verified`,
  // Due soon
  dueNext7: "Due in the next 7 days",
  dueNext30: "Due in the next 30 days",
  dueHint: (count: number) => (count === 1 ? "1 instalment" : `${count} instalments`),
  // The list
  listTitle: "Overdue buyers",
  listHint: "Most overdue first. Open one to see the sale and record a payment.",
  listEmpty: "Nothing is overdue. Buyers who miss an instalment appear here.",
  showingOf: (shown: number, total: number) => `Showing ${shown} of ${total}.`,
  unitLine: (unit: string, estate: string) => `Unit ${unit} · ${estate}`,
  daysOverdue: (days: number) => (days === 1 ? "1 day overdue" : `${days} days overdue`),
  since: (date: string) => `Since ${date}`,
  instalments: (count: number) => (count === 1 ? "1 instalment" : `${count} instalments`),
  rep: (name: string) => `Rep: ${name}`,
  noRep: "No rep assigned",
  waiting: (amount: string) => `${amount} waiting to be verified`,
  // Exports
  exportsTitle: "Download",
  exportPayments: "Payments (CSV)",
  exportSales: "Sales with balances (CSV)",
};
