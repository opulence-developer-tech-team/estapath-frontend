import { STAGE_LABELS, SWITCH_LABELS } from "@/resources/buyers";
import { CAMPAIGN_STATUS_LABELS } from "@/resources/campaigns";
import { BASELINE_LABELS } from "@/resources/metrics";
import { ROLE_LABELS } from "@/resources/team";
import { UNIT_STATUS_LABELS } from "@/resources/units";
import { INSPECTION_STATUS_LABELS, INSPECTION_TYPE_LABELS } from "@/resources/inspectionsCard";
import { ActivityFilterOption } from "@/types/activity";
import { BaselineMetrics } from "@/types/metrics";
import { PublicAuditEvent } from "@/types/user";
import { AuditAction, AuditEntity } from "@/utils/auditEnum";
import { ActorType, AuditLogKind, BaselineField, BuyerStage, CampaignStatus, InspectionStatus, InspectionType, PaymentEventType, Role, TrackedLinkStatus, UnitStatus, UnverifiedRemovalReason } from "@/utils/enum";
import { ImportSourceKind } from "@/utils/importEnum";
import { BASELINE_MONEY, duration, monthName } from "@/utils/metrics";
import { formatCalendarDate } from "@/utils/format";
import { formatMoney } from "@/utils/money";

export const activityContent = {
  organizationTitle: "Activity log",
  organizationDescription: "Every change to your company account, who made it and when. Support access is included.",
  platformTitle: "Platform log",
  platformDescription: "Staff sign-ins and every action taken on organisations.",
  filter: "Show",
  empty: "Nothing recorded yet.",
  emptyFiltered: "Nothing of this type yet.",
  newer: "Newer",
  older: "Older",
  loading: "Loading…",
  pageNumber: (page: number) => `Page ${page}`,
  formerMember: "A former team member",
  system: "Estapath",
  staff: (name?: string) => (name ? `${name} (Estapath support)` : "Estapath support"),
};

export const ORGANIZATION_LOG_FILTERS: ActivityFilterOption[] = [
  { value: "", label: "Everything" },
  { value: AuditEntity.User, label: "Team members and sign-ins" },
  { value: AuditEntity.Invitation, label: "Invitations" },
  { value: AuditEntity.Organization, label: "Company details" },
  { value: AuditEntity.SupportAccess, label: "Support access" },
  { value: AuditEntity.Session, label: "Security alerts" },
  { value: AuditEntity.Estate, label: "Estates" },
  { value: AuditEntity.Unit, label: "Plots and units" },
  { value: AuditEntity.PaymentPlan, label: "Payment plans" },
  { value: AuditEntity.PropertyInfo, label: "Property information" },
  { value: AuditEntity.Buyer, label: "Buyers" },
  { value: AuditEntity.Sale, label: "Sales" },
  { value: AuditEntity.Payment, label: "Payments" },
  { value: AuditEntity.Campaign, label: "Campaigns" },
  { value: AuditEntity.ImportBatch, label: "Imports" },
  { value: AuditEntity.ChatImport, label: "WhatsApp chats" },
  { value: AuditEntity.TrackedLink, label: "Campaign links" },
  { value: AuditEntity.Inspection, label: "Inspections" },
  { value: AuditEntity.Export, label: "Exports" },
  { value: AuditEntity.MetricBaseline, label: "Figures from before Estapath" },
  { value: AuditEntity.IssuedReceipt, label: "Receipts for buyers" },
  { value: AuditEntity.InspectionDay, label: "Group days" },
];

export const PLATFORM_LOG_FILTERS: ActivityFilterOption[] = [
  { value: "", label: "Everything" },
  { value: AuditEntity.Organization, label: "Organisations" },
  { value: AuditEntity.PlatformAdmin, label: "Staff sign-ins" },
  { value: AuditEntity.User, label: "Removed sign-ups" },
];

const text = (value: unknown) => (typeof value === "string" ? value : "");
const day = (value: unknown, locale?: string) => (text(value) ? formatCalendarDate(text(value), locale) : "");
const stageLabel = (value: unknown) => STAGE_LABELS[value as BuyerStage] ?? text(value);
const roleLabel = (value: unknown) => ROLE_LABELS[value as Role] ?? text(value);
const CHAT_KIND_LABELS: Record<string, string> = {
  chat_summary: "summary",
  stage_change: "stage",
  next_action: "next action",
  buyer_field_update: "buyer detail",
  chat_flag: "flag",
};
const chatKindLabel = (value: unknown) => CHAT_KIND_LABELS[text(value)] ?? text(value);
const withReason = (sentence: string, reason: unknown) => (text(reason) ? `${sentence}: “${text(reason)}”` : sentence);

// Who did it, in words.
export const actorLabel = (event: PublicAuditEvent, kind: AuditLogKind) => {
  if (event.actorType === ActorType.PlatformAdmin) {
    return kind === AuditLogKind.Organization ? activityContent.staff(event.actorName) : (event.actorName ?? activityContent.staff());
  }
  if (event.actorType === ActorType.User) return event.actorName ?? activityContent.formerMember;
  return activityContent.system;
};

// Every figure that changed, old and new; "not known" is never shown as 0.
const baselineEvent = (details: Record<string, unknown>, person?: string, locale?: string) => {
  const [from, to] = [details.from, details.to].map((side) => (side ?? {}) as BaselineMetrics);
  const write = (value: number | undefined, field: BaselineField, currency: string) =>
    value === undefined ? "not known" : BASELINE_MONEY.includes(field) ? formatMoney(value, currency, locale) : field === BaselineField.AvgFirstContactMinutes ? duration(value) : value.toLocaleString("en");
  const currency = text(details.currency) || "NGN";
  const changes = Object.values(BaselineField)
    .filter((field) => from[field] !== to[field])
    .map((field) => `${BASELINE_LABELS[field]}: ${write(from[field], field, text(details.fromCurrency) || currency)} → ${write(to[field], field, currency)}`);
  const what = `Typed figures for ${monthName(text(details.month), "")}${details.userId ? `, for ${person ?? "a team member"}` : ""}`;
  return changes.length ? `${what}. ${changes.join("; ")}` : what;
};

// An amount the event holds. One it doesn't hold is left out, never 0.
const amount = (details: Record<string, unknown>, value: unknown, locale?: string) =>
  typeof value === "number" && text(details.currency) ? formatMoney(value, text(details.currency), locale) : "";

const rows = (value: unknown, one: string, many: string) => `${Number(value ?? 0).toLocaleString("en")} ${Number(value ?? 0) === 1 ? one : many}`;

const planEvent = (details: Record<string, unknown>, locale?: string) => {
  const [from, to] = [details.from, details.to].map((side) => ((side ?? {}) as { priceMinor?: number }).priceMinor);
  const [was, is] = [amount(details, from, locale), amount(details, to, locale)];
  return withReason(`Changed a sale's payment plan${was && is && was !== is ? `, and its price from ${was} to ${is}` : ""}`, details.reason);
};

const settingsEvent = (details: Record<string, unknown>) => {
  const changes = [
    typeof details.requireDifferentVerifier === "boolean" && (details.requireDifferentVerifier ? "payments must now be confirmed by a different person" : "the person who records a payment may now confirm it"),
    "salesPhone" in details && (text(details.salesPhone) ? `the sales phone is now ${text(details.salesPhone)}` : "the sales phone was removed"),
    "address" in details && (text(details.address) ? `the address on receipts is now ${text(details.address)}` : "the address was taken off receipts"),
    "registrationNumber" in details && (text(details.registrationNumber) ? `the registration number on receipts is now ${text(details.registrationNumber)}` : "the registration number was taken off receipts"),
    typeof details.hasLogo === "boolean" && (details.hasLogo ? "a new logo on receipts" : "the logo was taken off receipts"),
  ].filter(Boolean);
  return `Changed the company settings${changes.length ? `: ${changes.join("; ")}` : ""}`;
};

// What happened, in words. Platform events name the organisation from their
// details; organisation events name the person or invitation they were about.
export const describeEvent = (event: PublicAuditEvent, kind: AuditLogKind, locale?: string): string => {
  const details = event.details ?? {};
  const subject = event.subjectName ?? "someone";
  const company = kind === AuditLogKind.Platform ? text(details.organizationName) || "an organisation" : "the company account";

  // A payment's amount, beside an entry that doesn't hold it.
  const paidOf = event.payment ? ` of ${formatMoney(event.payment.amountMinor, event.payment.currency, locale)}` : "";

  switch (event.action) {
    case AuditAction.OrganizationCreated:
      return kind === AuditLogKind.Platform ? `Created ${company}` : "Created the company account";
    case AuditAction.OrganizationUpdated:
      return `Updated company details (${Object.keys(details).join(", ") || "no changes"})`;
    case AuditAction.OrganizationSettingsUpdated:
      return settingsEvent(details);
    case AuditAction.OrganizationSuspended:
      return withReason(`Suspended ${company}`, details.reason);
    case AuditAction.OrganizationReactivated:
      return `Reactivated ${company}`;
    case AuditAction.UserSignedUp:
      return "Signed up";
    case AuditAction.UserEmailVerified:
      return "Verified their email";
    case AuditAction.UserLoggedIn:
      return "Signed in";
    case AuditAction.UserLoggedOut:
      return "Signed out";
    case AuditAction.UserLoggedOutEverywhere:
      return "Signed out of every device";
    case AuditAction.UserPasswordReset:
      return "Reset their password";
    case AuditAction.UserPasswordSet:
      return "Set their first password";
    case AuditAction.UserGoogleJoined:
      return "Joined Google to their account";
    case AuditAction.UserGoogleTakenOff:
      // By themselves in Settings, or by no longer being an Owner.
      return details.because ? `Took Google off ${subject}'s account, with the change of role` : "Took Google off their account";
    case AuditAction.UserRoleChanged:
      return `Changed ${subject}'s role to ${roleLabel(details.to)}`;
    case AuditAction.UserPermissionsChanged:
      return `Changed ${subject}'s permissions`;
    case AuditAction.UserDeactivated:
      return `Deactivated ${subject}`;
    case AuditAction.UserReactivated:
      return `Reactivated ${subject}`;
    case AuditAction.UnverifiedAccountRemoved:
      return `Removed an unverified sign-up for ${company} (${details.reason === UnverifiedRemovalReason.TakenOver ? "a new sign-up used the same email" : "not verified within 7 days"})`;
    case AuditAction.SessionReuseDetected:
      return "Signed someone out everywhere after an old sign-in token was reused";
    case AuditAction.InvitationCreated:
      return `Invited ${subject} as ${roleLabel(details.role)}`;
    case AuditAction.InvitationResent:
      return `Resent the invitation to ${subject}`;
    case AuditAction.InvitationRevoked:
      return `Revoked the invitation to ${subject}`;
    case AuditAction.InvitationAccepted:
      return "Accepted an invitation and joined the team";
    case AuditAction.PlatformAdminLoggedIn:
      return "Signed in to the platform console";
    case AuditAction.SupportAccessGranted:
      return withReason(`Granted support access to ${event.subjectName ?? "Estapath support"}`, details.reason);
    case AuditAction.SupportAccessRevoked:
      return "Revoked support access";
    case AuditAction.SupportAccessRequest:
      return kind === AuditLogKind.Platform ? `Viewed ${company}'s team (support access, read-only)` : "Viewed your team (read-only)";
    case AuditAction.EstateCreated:
      return `Added the estate ${text(details.name)}`;
    case AuditAction.EstateUpdated:
      return text(details.previousName) ? `Renamed the estate ${text(details.previousName)} to ${text(details.name)}` : `Edited the estate ${text(details.name)}`;
    case AuditAction.EstateArchived:
      return `Archived the estate ${text(details.name)}`;
    case AuditAction.EstateRestored:
      return `Restored the estate ${text(details.name)}`;
    case AuditAction.UnitCreated:
      return `Added ${text(details.label)} to ${text(details.estateName)}`;
    case AuditAction.UnitUpdated:
      return text(details.previousLabel)
        ? `Renamed ${text(details.previousLabel)} to ${text(details.label)} in ${text(details.estateName)}`
        : `Edited ${text(details.label)} in ${text(details.estateName)}`;
    case AuditAction.UnitStatusChanged:
      return `Marked ${text(details.label)} in ${text(details.estateName)} as ${UNIT_STATUS_LABELS[details.status as UnitStatus]?.toLowerCase() ?? text(details.status)}`;
    case AuditAction.UnitDeleted:
      return `Removed ${text(details.label)} from ${text(details.estateName)}`;
    case AuditAction.PaymentPlanCreated:
      return `Added the payment plan ${text(details.name)} to ${text(details.estateName)}`;
    case AuditAction.PaymentPlanUpdated:
      return text(details.previousName)
        ? `Renamed the payment plan ${text(details.previousName)} to ${text(details.name)} in ${text(details.estateName)}`
        : `Edited the payment plan ${text(details.name)} in ${text(details.estateName)}`;
    case AuditAction.PaymentPlanActivated:
      return `Started offering the payment plan ${text(details.name)} in ${text(details.estateName)}`;
    case AuditAction.PaymentPlanDeactivated:
      return `Stopped offering the payment plan ${text(details.name)} in ${text(details.estateName)}`;
    case AuditAction.PaymentPlanDeleted:
      return `Removed the payment plan ${text(details.name)} from ${text(details.estateName)}`;
    case AuditAction.PropertyInfoDraftCreated:
      return `Started draft v${String(details.version)} of the property information for ${text(details.estateName)}`;
    case AuditAction.PropertyInfoDraftUpdated:
      return `Edited draft v${String(details.version)} of the property information for ${text(details.estateName)}`;
    case AuditAction.PropertyInfoApproved:
      return `Approved v${String(details.version)} of the property information for ${text(details.estateName)}`;
    case AuditAction.PropertyInfoDiscarded:
      return `Discarded draft v${String(details.version)} of the property information for ${text(details.estateName)}`;
    case AuditAction.BuyerCreated:
      return `Added the buyer ${subject}`;
    case AuditAction.BuyerUpdated:
      return `Edited ${subject}'s details`;
    case AuditAction.BuyerStageChanged:
      return `Moved ${subject} from ${stageLabel(details.from)} to ${stageLabel(details.to)}`;
    case AuditAction.BuyerAssigned:
      return details.toUserId ? `Reassigned ${subject}` : `Unassigned ${subject}`;
    case AuditAction.BuyerNextActionSet:
      return details.cleared ? `Cleared ${subject}'s next action` : `Set ${subject}'s next action`;
    case AuditAction.BuyerSwitchChanged:
      return `Turned ${details.on ? "on" : "off"} ${(SWITCH_LABELS[text(details.switch)] ?? text(details.switch)).toLowerCase().replace(/^ai/, "AI")} for ${subject}`;
    case AuditAction.BuyerDeleted:
      return `Removed the buyer ${subject}`;
    case AuditAction.BuyerDetailsRemoved:
      return "Removed a buyer's personal details for good";
    case AuditAction.BuyerRecordOpened:
      return withReason("Opened the locked record of a removed buyer", details.reason);
    case AuditAction.BuyerRecordErased:
      return "Erased the locked record of a removed buyer: its time was up";
    case AuditAction.BuyerNoteAdded:
      return `Added a note to ${subject}`;
    case AuditAction.BuyerNoteHidden:
      return `Hid a note on ${subject}`;
    case AuditAction.BuyerCallLogged:
      return `Logged a call with ${subject}`;
    case AuditAction.BuyerMessageLogged:
      return `Logged a message to ${subject}`;
    case AuditAction.BuyerMessageCorrected:
      return `Marked a message to ${subject} as not sent`;
    case AuditAction.BuyerRemindersPaused:
      return details.until ? `Paused payment reminders for ${subject}` : `Lifted the pause on ${subject}'s payment reminders`;
    case AuditAction.BuyerCampaignDetected:
      return `Linked ${subject} to a campaign`;
    case AuditAction.InspectionScheduled:
      return `Booked a ${INSPECTION_TYPE_LABELS[details.type as InspectionType]?.toLowerCase() ?? "inspection"} for ${subject} at ${text(details.estateName)}`;
    case AuditAction.InspectionRescheduled:
      return `Changed ${subject}'s inspection`;
    case AuditAction.InspectionStatusChanged:
      return `Marked ${subject}'s inspection as ${INSPECTION_STATUS_LABELS[details.to as InspectionStatus]?.toLowerCase() ?? text(details.to)}`;
    case AuditAction.ExportBuyers: {
      const rows = Number(details.rows ?? 0);
      const stage = details.stage ? ` at ${STAGE_LABELS[details.stage as BuyerStage]?.toLowerCase() ?? text(details.stage)}` : "";
      return `Exported ${rows.toLocaleString("en")} ${rows === 1 ? "buyer" : "buyers"}${stage} to CSV${details.searched ? " (from a search)" : ""}`;
    }
    case AuditAction.ExportPayments: {
      const [from, to] = [text(details.from), text(details.to)];
      return `Exported ${rows(details.rows, "payment", "payments")}${from ? ` from ${from}` : ""}${to ? ` to ${to}` : ""} to CSV`;
    }
    case AuditAction.ExportSales:
      return `Exported ${rows(details.rows, "sale", "sales")} to CSV`;
    // Phase 4: money. The amount is shown where the event holds one.
    case AuditAction.SaleCreated: {
      const price = amount(details, details.priceMinor, locale);
      return `Recorded the sale of ${text(details.unitLabel) || "a plot"}${price ? ` for ${price}` : ""}`;
    }
    case AuditAction.SalePlanChanged:
      return planEvent(details, locale);
    case AuditAction.SaleCancelled: {
      const paid = amount(details, details.paidMinor, locale);
      return withReason(`Cancelled a sale${paid ? ` with ${paid} paid` : ""}`, details.reason);
    }
    case AuditAction.SaleReallocated:
      return withReason(`Moved ${amount(details, details.amountMinor, locale) || "money"} between two instalments of a sale`, details.reason);
    case AuditAction.SaleUnappliedApplied:
      return `Put ${amount(details, details.appliedMinor, locale) || "money"} the buyer had already paid towards a sale`;
    case AuditAction.PaymentRecorded: {
      const paid = amount(details, details.amountMinor, locale);
      return `Recorded a payment${paid ? ` of ${paid}` : ""}${details.matched === false ? " with no buyer yet" : ""}, not yet confirmed`;
    }
    case AuditAction.PaymentMatched:
      return "Matched a payment to a buyer";
    case AuditAction.PaymentRematched:
      return withReason("Moved a payment to another buyer or sale", details.reason);
    case AuditAction.PaymentConfirmed:
      return `Confirmed a payment${paidOf}`;
    case AuditAction.PaymentRejected:
      return withReason(`Rejected a payment${paidOf}`, details.reason);
    case AuditAction.PaymentVerificationCorrected:
      return withReason(
        details.outcome === PaymentEventType.VerificationConfirmed
          ? `Changed a rejected payment${paidOf} to confirmed`
          : details.outcome === PaymentEventType.VerificationRejected
            ? `Changed a confirmed payment${paidOf} to rejected`
            : "Corrected whether a payment is confirmed",
        details.reason
      );
    case AuditAction.PaymentReversed: {
      const reversed = amount(details, details.amountMinor, locale);
      return withReason(reversed ? `Reversed ${reversed} of a payment` : "Reversed a payment", details.reason);
    }
    case AuditAction.PaymentRefunded:
      return withReason(`Refunded ${amount(details, details.amountMinor, locale) || "money"} to a buyer`, details.reason);
    case AuditAction.CampaignCreated:
      return `Added the campaign ${text(details.name)} (${text(details.refCode)})`;
    case AuditAction.CampaignUpdated:
      return `Edited the campaign ${text(details.name)}`;
    case AuditAction.CampaignStatusChanged:
      return `Marked the campaign ${text(details.name)} as ${CAMPAIGN_STATUS_LABELS[details.to as CampaignStatus]?.toLowerCase() ?? text(details.to)}`;
    case AuditAction.CampaignDeleted:
      return `Removed the campaign ${text(details.name)}`;
    case AuditAction.TrackedLinkCreated:
      return `Added the link ${text(details.label)} to ${text(details.campaignName)}`;
    case AuditAction.TrackedLinkStatusChanged:
      return `Turned ${details.to === TrackedLinkStatus.Active ? "on" : "off"} the link ${text(details.label)} in ${text(details.campaignName)}`;
    case AuditAction.EstatePhotoUploaded:
      return `Added a photo to ${text(details.estateName) || "an estate"}`;
    case AuditAction.EstatePagePublished:
      return `Published the estate page of ${text(details.name) || "an estate"}`;
    case AuditAction.EstatePageUnpublished:
      return `Took down the estate page of ${text(details.name) || "an estate"}`;
    case AuditAction.EstatePageSearchEnginesChanged:
      return `${details.searchEngines ? "Let search engines show" : "Hid from search engines"} the estate page of ${text(details.name) || "an estate"}`;
    case AuditAction.InspectionOutcomeAdded:
      return "Wrote how an inspection went";
    case AuditAction.InspectionOutcomeDrafted:
      return "Estapath AI filled in an inspection's outcome from a note";
    case AuditAction.EstateAiEnabled:
      return `Switched Estapath AI on for ${text(details.name)}`;
    case AuditAction.EstateAiDisabled:
      return `Switched Estapath AI off for ${text(details.name)}`;
    case AuditAction.EstateAiHandedOver:
      return `Estapath AI handed ${text(details.name)} to a person: its information is incomplete`;
    case AuditAction.AiSuggestionAccepted:
      return `Accepted an Estapath AI suggestion for ${text(details.estateName) || "an estate"}`;
    case AuditAction.AiSuggestionEdited:
      return `Edited and accepted an Estapath AI suggestion for ${text(details.estateName) || "an estate"}`;
    case AuditAction.AiSuggestionRejected:
      return "Rejected an Estapath AI suggestion";
    case AuditAction.OrganizationAiAllowanceChanged:
      return `Set the Estapath AI allowance${kind === AuditLogKind.Platform ? ` of ${company}` : ""} to USD ${(Number(details.toMicroUsd ?? 0) / 1_000_000).toFixed(2)} a month`;
    case AuditAction.AiUsageWarning:
      return `Estapath AI reached ${Number(details.percent ?? 0)}% of ${kind === AuditLogKind.Platform ? "the platform cap" : "this month's allowance"}`;
    case AuditAction.ImportUploaded:
      return `Uploaded ${details.kind === ImportSourceKind.Photo ? "ledger photos" : "a spreadsheet"} to import as ${text(details.code)}`;
    case AuditAction.ImportMappingSaved:
      return `Chose the columns of the import ${text(details.code)}`;
    case AuditAction.ImportConfirmed:
      return details.resumed
        ? `Tried the import ${text(details.code)} again`
        : `Confirmed the import ${text(details.code)}: ${Number(details.buyers ?? 0)} buyers, ${Number(details.sales ?? 0)} sales, ${Number(details.payments ?? 0)} payments`;
    case AuditAction.ImportCompleted:
      return `Imported ${text(details.code)}: ${Number(details.buyersCreated ?? 0)} buyers added, ${Number(details.sales ?? 0)} sales, ${Number(details.payments ?? 0)} payments`;
    case AuditAction.ImportFailed:
      return `The import ${text(details.code)} stopped: ${text(details.reason)}`;
    case AuditAction.ImportUndone:
      return `Undid the import ${text(details.code)}: ${text(details.reason)}`;
    case AuditAction.ImportAbandoned:
      return `Abandoned the import ${text(details.code)}`;
    // 5d: WhatsApp chats and their AI suggestions (13-chat-notes-design.md).
    case AuditAction.ChatImportUploaded:
      return "Uploaded a WhatsApp chat for a buyer (nothing saved yet)";
    case AuditAction.ChatImportConfirmed:
      return "Said who is who in a WhatsApp chat";
    case AuditAction.ChatImportSaved:
      return `Saved ${Number(details.added ?? 0)} WhatsApp messages to a buyer`;
    case AuditAction.ChatImportDiscarded:
      return "Discarded a WhatsApp chat import";
    case AuditAction.ChatImportAbandoned:
      return "A WhatsApp chat import was left unfinished and closed";
    case AuditAction.ChatImportRemoved:
      return withReason("Removed a WhatsApp chat import", details.reason);
    case AuditAction.ChatImportReviewed:
      return `Finished reviewing a WhatsApp chat: ${Number(details.accepted ?? 0)} accepted, ${Number(details.rejected ?? 0)} rejected`;
    case AuditAction.ChatSuggestionAccepted:
      return `Accepted an Estapath AI suggestion from a WhatsApp chat (${chatKindLabel(details.kind)})`;
    case AuditAction.ChatSuggestionRejected:
      return `Rejected an Estapath AI suggestion from a WhatsApp chat (${chatKindLabel(details.kind)})`;
    case AuditAction.MetricBaselineSaved:
      return baselineEvent(details, event.subjectName, locale);
    case AuditAction.IssuedReceiptMade:
      return `Made receipt ${text(details.number)} for ${amount(details, details.amountMinor, locale)}${details.replaces ? `, in place of ${text(details.replaces)}` : ""}`;
    case AuditAction.IssuedReceiptShared:
      return `Shared receipt ${text(details.number)} with its buyer${details.buyerAsked ? ", who had asked for it" : ""}`;
    case AuditAction.IssuedReceiptTold:
      return `Told a buyer that receipt ${text(details.number)} is no longer valid`;
    case AuditAction.InspectionDayMade:
      return `Planned a group day${details.estateName ? ` at ${text(details.estateName)}` : ""}`;
    case AuditAction.InspectionDayChanged:
      return "Changed a group day";
    case AuditAction.InspectionDayCancelled:
      return "Cancelled a group day";
    case AuditAction.InspectionDayTold:
      return "Told a buyer that a group day changed or is cancelled";
    case AuditAction.InspectionDayClosed:
      return "Closed a group day";
    case AuditAction.InspectionDayReopened:
      return "Opened a group day again";
    case AuditAction.InspectionDayGateOn:
      return "Let someone mark everyone on a group day";
    case AuditAction.InspectionDayGateOff:
      return "Stopped someone marking everyone on a group day";
    case AuditAction.StatementMade:
      return `Made a buyer's statement as at ${day(details.asOf, locale)}`;
    case AuditAction.StatementShared:
      return `Shared a statement as at ${day(details.asOf, locale)} with its buyer${details.buyerAsked ? ", who had asked for it" : ""}`;
    case AuditAction.BuyerOptedOut:
      return "Marked a buyer as asking not to be contacted";
    case AuditAction.BuyerOptOutUndone:
      return withReason("Undid “not to be contacted” for a buyer", details.reason);
    case AuditAction.BuyerSummaryKept:
      return "Kept an Estapath AI summary of a WhatsApp chat on a buyer";
    case AuditAction.AiUsageLimitReached:
      return `Estapath AI stopped: ${kind === AuditLogKind.Platform ? "the platform cap" : "this month's allowance"} is used up`;
    default:
      // Every action has a case above, or this line doesn't compile. An API
      // newer than this page could still send one.
      event.action satisfies never;
      return "Made a change";
  }
};
