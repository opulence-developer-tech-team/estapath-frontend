// Phase 6: why a buyer is on the daily list, most urgent first (the API's
// DailyReason).
export enum DailyReason {
  InspectionToday = "inspection_today",
  NewBuyer = "new_buyer",
  FollowUpOverdue = "follow_up_overdue",
  InstalmentOverdue = "instalment_overdue",
  FollowUpToday = "follow_up_today",
  InspectionOutcome = "inspection_outcome",
  InspectionTomorrow = "inspection_tomorrow",
  NoNextStep = "no_next_step",
}

// The one main action of a row (the API's DailyAction).
export enum DailyAction {
  SendMessage = "send_message",
  Call = "call",
  AddPhone = "add_phone",
  RecordOutcome = "record_outcome",
  GiveToRep = "give_to_rep",
  CheckPayment = "check_payment",
  TurnOnReminders = "turn_on_reminders",
  ChooseDate = "choose_date",
  OpenInspection = "open_inspection",
  SetNextStep = "set_next_step",
}

export enum DailySection {
  Due = "due",
  LaterToday = "later_today",
  NoNextStep = "no_next_step",
  None = "none",
}

export enum FollowUpChoice {
  Keep = "keep",
  Set = "set",
  None = "none",
}

export enum FollowUpWhen {
  Tomorrow = "tomorrow",
  InThreeDays = "in_three_days",
  NextWeek = "next_week",
}

export enum BriefLine {
  Budget = "budget",
  InterestedIn = "interested_in",
  LastContact = "last_contact",
  NextInspection = "next_inspection",
  Overdue = "overdue",
  Summary = "summary",
}

export enum ContactStop {
  OptedOut = "opted_out",
  NoPhone = "no_phone",
}

// The bottom sheet an open row shows.
export enum RowSheet {
  Later = "later",
  Call = "call",
  Outcome = "outcome",
  Rep = "rep",
}
