// Mirrors UserStatus in estapath-backend/src/user/enum.ts.
export enum UserStatus {
  PendingVerification = "pending_verification",
  Active = "active",
  Deactivated = "deactivated",
}

// Mirrors InvitationStatus in estapath-backend/src/invitation/enum.ts.
export enum InvitationStatus {
  Pending = "pending",
  Accepted = "accepted",
  Revoked = "revoked",
}

// Step-by-step sign-in (UI-M G): the email first, then the password.
export enum SignInStep {
  Email = "email",
  Password = "password",
}
