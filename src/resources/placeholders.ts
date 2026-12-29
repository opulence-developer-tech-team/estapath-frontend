// UI-M B4: every text, number, email, phone and search field shows an
// example of what to type, starting "e.g.". The label above the field stays
// visible: a placeholder only shows an example, never the field's name.
// Password fields have none. The colour (c5b6b80 on white, 5.6:1) passes
// WCAG's 4.5:1. Phone examples come from the organisation's market file
// (estapath-backend/config/markets), never a fixed country.
const eg = (example: string) => `e.g. ${example}`;

export const placeholders = {
  // Today: the next follow-up
  nextStep: eg("Ask if they spoke to their spouse"),
  message: eg("Good day Amaka, would Saturday suit you for a visit?"),
  pauseReason: eg("Travelling until the 13th"),
  confirmName: (name: string) => eg(name),
  openRecordReason: eg("The bank took back a payment"),

  // People and companies
  email: eg("name@company.com"),
  firstName: eg("Amaka"),
  lastName: eg("Okafor"),
  fullName: eg("Amaka Okafor"),
  companyName: eg("Palm Homes Ltd"),
  companyAddress: eg("12 Admiralty Way, Lekki Phase 1, Lagos"),
  registrationNumber: eg("RC 1234567"),
  phone: (example?: string) => (example ? eg(example) : undefined),
  // A name or the start of a phone number, for the buyer searches.
  buyerSearch: (phoneExample?: string) => eg(phoneExample ? `Amaka or ${phoneExample.slice(0, 4)}` : "Amaka"),
  companySearch: eg("Palm Homes"),
  code: eg("123456"),
  // A currency code: the chosen market's own.
  currency: (code?: string) => eg(code ?? "NGN"),

  // Money and numbers (typed without the currency sign)
  price: eg("15,000,000"),
  amount: eg("500,000"),
  deposit: eg("3,000,000"),
  depositPercent: eg("30"),
  instalment: eg("1,000,000"),
  instalmentCount: eg("12"),
  budgetMin: eg("10,000,000"),
  budgetMax: eg("20,000,000"),
  adSpend: eg("150,000"),
  size: eg("500"),
  monthCount: eg("24"),
  hours: eg("10"),
  monthMoney: eg("4,000,000"),
  bedrooms: eg("4"),
  bathrooms: eg("5"),
  floor: eg("3"),
  minutes: eg("10"),
  last4: eg("1234"),

  // Estates, units, plans and sales
  estateName: eg("Palm Grove Estate"),
  city: eg("Lekki"),
  area: eg("Ajah"),
  address: eg("Opposite the Novare Mall gate"),
  mapUrl: eg("https://maps.app.goo.gl/…"),
  unitLabel: eg("A-12"),
  unitSearch: eg("A-12"),
  planName: eg("12 months"),
  termsName: eg("Special 18 months"),
  countryCode: eg("GB"),

  // Payments
  reference: eg("TRF-2291-0045"),
  payoutReference: eg("RFD-0012"),
  senderName: eg("Amaka Okafor"),
  // 5c: a pasted bank alert.
  bankAlert: eg("Credit Alert: NGN250,000.00 from AMAKA OKAFOR, Ref: TRF-2291-0045, 02/12/2026"),
  senderBank: eg("First Bank"),

  // Buyers and follow-ups
  nextAction: eg("Call back after 5pm"),
  interest: eg("500 sqm, dry land, near the gate"),
  lostNote: eg("Bought from another developer"),
  followUp: eg("Send the payment plan breakdown"),
  cancelReason: eg("The buyer was ill"),
  note: eg("Prefers WhatsApp to calls"),
  callNotes: eg("Asked about the 12-month plan"),
  objections: eg("Worried about the road in the rainy season"),
  inspectionNotes: eg("Liked plot A-12; wants to bring her husband"),
  repNote: eg("Came with his wife, liked plot 12 and 14, worried about the road, call next week"),
  buyerNotes: eg("Works in London; calls after 6pm UK time"),

  // Reasons on money records (each kept with the record)
  reverseReason: eg("The transfer was reversed by the bank"),
  refundReason: eg("The buyer withdrew within the cooling-off period"),
  rejectReason: eg("Not in the bank statement"),
  correctReason: eg("Found in the next day's statement"),
  rematchReason: eg("Paid for her sister's plot, not her own"),
  cancelSaleReason: eg("The buyer withdrew"),
  planChangeReason: eg("The buyer asked for 18 months instead of 12"),
  moveReason: eg("Recorded on the wrong plot"),

  // Campaigns
  campaignName: eg("TikTok December"),
  linkLabel: eg("Lekki billboard"),
  refCode: eg("TK-01"),
  facebookPage: eg("Palm Homes Lagos"),
  instagramAccount: eg("@palmhomes"),
  destinationUrl: eg("https://palmhomes.com/palm-grove"),
  utmSource: eg("tiktok"),
  utmMedium: eg("video"),
  campaignMessage: eg("Hello, I saw your Palm Grove video. Is a 500 sqm plot still available?"),
  pastedMessage: eg("Hi, I saw your TikTok about Palm Grove (TK-01). How much is a plot?"),

  // Property information
  propertySummary: eg("Dry land, 10 minutes from the Lekki toll gate"),
  propertyItem: eg("Perimeter fence"),
  inspectionTimes: eg("Saturdays, 10am to 2pm"),
  meetingPoint: eg("The estate gate on Ogombo Road"),
  seats: eg("40"),
  groupDayNote: eg("Bus leaves the office at 9am"),
  groupDayCancelReason: eg("Heavy rain is expected"),
  gateName: eg("Peju Balogun"),
  takeOffReason: eg("Travelling that week"),
  offer: eg("5% off for full payment by 31 December"),
  offerCode: eg("DEC5"),
  question: eg("Is the land under any government acquisition?"),
  answer: eg("No. The title is a registered C of O."),
  sizeLabel: eg("500 sqm"),
  locationDescription: eg("Off the Lekki-Epe Expressway, 5 minutes past the Ajah roundabout"),
  includedItem: eg("Survey plan"),
  feeName: eg("Development levy"),
  feeAmount: eg("500000"),
  photoCaption: eg("Main gate and perimeter fence"),
  videoUrl: eg("https://youtu.be/…"),
  videoTitle: eg("Drone tour of the site"),
  aiQuestion: eg("Is the road to the estate tarred all the way?"),

  // Team and support
  supportReason: eg("A payment shows on the wrong sale"),
  estateDescription: eg("Dry land with a C of O, close to the new coastal road"),

  // Correcting one imported row (the phone comes from the market file)
  importDate: eg("2026-03-02"),
  importNotes: eg("Paid at the site office"),

  // 5d: a pasted WhatsApp chat, and why an import is removed
  chatPaste: eg("[03/12/2026, 09:14:05] Chidinma Eze: Good morning, is Palm Grove still selling plots?"),
  chatRemoveReason: eg("Wrong buyer"),
  chatSummary: eg("Wants a 500 sqm plot in Palm Grove; waiting for the price list."),
  chatNextAction: eg("Send the price list and the payment plan"),
  chatLostNote: eg("Bought elsewhere"),
  chatCity: eg("Ibadan"),
  chatInterest: eg("Wants to pay in instalments over 12 months"),
  optOutUndoReason: eg("The buyer asked us to call again"),
} as const;
