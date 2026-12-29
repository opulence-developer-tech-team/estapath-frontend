// Removing a buyer's personal details for good, and Settings, "Removed
// buyers" (18 §E4). What the law asks is never stated as a fact.
export const removalsContent = {
  // On the buyer's page.
  sectionTitle: "Remove this buyer",
  hideHint: "Hide them from every list. Their details are still kept.",
  forGood: "Remove their personal details",
  forGoodHint: "For a buyer who asks you to delete their information. It can't be undone.",

  // The confirmation page.
  back: "Back",
  title: (name: string) => `Remove ${name}'s personal details?`,
  loading: "Checking what this would do…",
  whatGoes: "Their name, phone number, notes, messages, chats and calls will be removed for good. We can't bring them back.",
  whatStays: "Their sales and payments stay, as “Removed buyer”. No balance or figure changes.",
  // Correction 2: "may ask", never "the law says".
  kept: (until: string) => `We keep the name, number and receipt photos locked until ${until}, because the law may ask you for them. Then we erase them.`,
  callNoMore: "If their bank takes a payment back later, you can still correct the money, but you won't be able to call or message them from Estapath.",
  comeBack: "If you import an old spreadsheet or chat again, their details come back. Notes about other buyers that mention them aren't changed.",
  outOfReach: "Not reached by this: files you downloaded, receipts and messages already on somebody's phone, and WhatsApp itself. Delete those yourself.",
  sharedFiles: "If they were in an imported spreadsheet with other buyers, that file is erased 30 days after the import ended.",
  cancelledPaid: (amount: string) => `They paid ${amount} on a cancelled sale, and it wasn't refunded. Settle that first if you owe it to them.`,
  dayNotesTitle: "Group day notes that may name them",
  dayNotesHint: "These notes are about the whole day, so we don't change them. Edit them first if they name this buyer.",
  openDay: (day: string) => `Open the group day of ${day}`,

  notYetTitle: "This can't be done yet",
  notYetHint: "Settle these first, then come back to this page.",
  settle: { sale: "Open the sale", payment: "Open the payment", inspections: "Open their page", day: "Open the group day", import: "Open the import", chat: "Open the chat" },
  optOutInstead: "If they only want you to stop calling and messaging, mark them as “Asked not to be contacted” on their page instead.",

  typeName: (name: string) => `Type ${name} to confirm`,
  wrongName: "That isn't the name on this buyer. Type it as it is shown.",
  confirm: "Remove their details for good",
  keepThem: "Keep this buyer",
  removed: "Their personal details were removed.",

  // Settings, "Removed buyers".
  settingsTitle: "Removed buyers",
  settingsDescription: "Buyers whose personal details were removed, and buyers who are only hidden.",
  removedTitle: "Details removed",
  removedEmpty: "No buyer's details have been removed.",
  loadingList: "Loading…",
  row: (day: string) => `Removed on ${day}`,
  by: (name: string) => `by ${name}`,
  plots: (plots: string[]) => `Bought ${plots.join(", ")}`,
  neverBought: "Never bought",
  working: "Being finished now",
  finished: "Finished",
  waitsForFile: (day: string) => `Not finished until ${day}: a file with other buyers in it is erased then`,
  lockedUntil: (day: string) => `Locked record kept until ${day}`,
  noRecord: "No locked record",
  openRecord: "Open the locked record",
  openRecordFor: (day: string) => `Open the locked record of the buyer removed on ${day}`,
  showAll: "Show all removed buyers",
  notFound: "This buyer isn't in the list of removed buyers.",
  hiddenTitle: "Only hidden",
  hiddenHint: "These were hidden with “Remove buyer”. We still keep all their details.",
  hiddenEmpty: "No hidden buyers.",
  hiddenOn: (day: string) => `Hidden on ${day}`,
  removeFor: (name: string) => `Remove ${name}'s personal details`,
  showMore: "Show more",

  // The locked record.
  recordTitle: "Locked record",
  recordHint: "Opening it is written in the activity log with your name and your reason. Don't write the buyer's name in the reason.",
  reason: "Why do you need to open it?",
  needReason: "Say why in a few words.",
  open: "Open it",
  recordName: "Name",
  recordPhone: "Phone",
  recordSenders: "Names on their payments",
  recordPhotos: "Receipt photos",
  noPhotos: "No receipt photos.",
  photoAlt: "Photo of a receipt",
  photoLoading: "Loading the photo…",
  photoFailed: "This photo couldn't be shown. Close this and open the record again.",
  recordKept: (day: string) => `Erased on ${day}.`,

  // Beside "Removed buyer" on a sale or a payment that is owed again.
  seeRecord: "See the removed buyer's record",
  owesAgain: "This buyer's details were removed, so there is nobody to message or call from here.",
};
