// Mirrors estapath-backend/src/setup/enum.ts.
export enum SetupStep {
  Company = "company",
  Estate = "estate",
  Units = "units",
  Plan = "plan",
  FirstPayment = "first_payment",
  Team = "team",
  PropertyInfo = "property_info",
  SalesAi = "sales_ai",
  Campaign = "campaign",
  ReceiptDetails = "receipt_details",
  Password = "password",
  Import = "import",
}

export enum SetupStepState {
  Done = "done",
  Open = "open",
  Skipped = "skipped",
  Later = "later",
}
