// Mirrors InspectionType in estapath-backend/src/inspection/enum.ts.
export enum InspectionType {
  Physical = "physical",
  Video = "video",
}

// Mirrors InspectionStatus in estapath-backend/src/inspection/enum.ts.
export enum InspectionStatus {
  Scheduled = "scheduled",
  Completed = "completed",
  NoShow = "no_show",
  Cancelled = "cancelled",
}

// Mirrors InterestLevel in estapath-backend/src/inspection/enum.ts.
export enum InterestLevel {
  High = "high",
  Medium = "medium",
  Low = "low",
  None = "none",
}

// 5d (13 §8): the outcome fields a Fill in with AI draft left empty.
// Mirrors OutcomeField in estapath-backend/src/inspection/enum.ts.
export enum OutcomeField {
  InterestLevel = "interest_level",
  Objections = "objections",
  Notes = "notes",
  NextAction = "next_action",
  NextActionAt = "next_action_at",
}
