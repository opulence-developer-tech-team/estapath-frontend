import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { describeEvent, ORGANIZATION_LOG_FILTERS } from "@/resources/activity";
import { PublicAuditEvent } from "@/types/user";
import { AuditAction, AuditEntity } from "@/utils/auditEnum";
import { AuditLogKind } from "@/utils/enum";

// 28 December 2026: 21 actions had no words, every sale and payment action
// among them, so an Owner checking who confirmed or reversed a payment saw
// "payment.confirmed".
const event = (action: string, details?: Record<string, unknown>) => ({ action, details }) as unknown as PublicAuditEvent;
const say = (action: string, details?: Record<string, unknown>) => describeEvent(event(action, details), AuditLogKind.Organization, "en-NG");
// What these always hold, and can't be read without.
const ALWAYS = { version: 2, month: "2026-05" };

// The API's own list, read from the repo beside this one, as the e2e suite
// needs it there too (e2e/serverHarness.ts).
const API_ENUM = path.resolve(__dirname, "../../../estapath-backend/src/auditEvent/enum.ts");
const valuesOf = (name: string) => {
  const body = readFileSync(API_ENUM, "utf8").split(`export enum ${name} {`)[1].split("\n}")[0];
  return [...body.matchAll(/^\s+\w+ = "([^"]+)"/gm)].map((match) => match[1]);
};

describe("the activity log says every action in words", () => {
  it.each(Object.values(AuditAction))("%s", (action) => {
    for (const kind of Object.values(AuditLogKind)) {
      const words = describeEvent(event(action, ALWAYS), kind);
      expect(words).toMatch(/^[A-Z]/);
      expect(words).not.toContain(action);
      expect(words).not.toBe("Made a change");
      expect(words).not.toMatch(/undefined|NaN|\[object/);
    }
  });

  it("the API records no action, and no kind of record, that this app doesn't know", () => {
    expect(existsSync(API_ENUM), "estapath-backend must sit beside this repo").toBe(true);
    const [actions, entities] = [valuesOf("AuditAction"), valuesOf("AuditEntity")];
    expect(actions.length).toBeGreaterThan(100);
    expect(actions.filter((action) => !(Object.values(AuditAction) as string[]).includes(action))).toEqual([]);
    expect(entities.filter((entity) => !(Object.values(AuditEntity) as string[]).includes(entity))).toEqual([]);
  });
});

describe("money in the activity log", () => {
  const naira = { amountMinor: 50_000_050, currency: "NGN" };

  it.each([
    ["payment.recorded", { ...naira, method: "bank_transfer", matched: true }, "Recorded a payment of ₦500,000.50, not yet confirmed"],
    ["payment.recorded", { ...naira, method: "cash", matched: false }, "Recorded a payment of ₦500,000.50 with no buyer yet, not yet confirmed"],
    ["payment.matched", { buyerId: "a" }, "Matched a payment to a buyer"],
    ["payment.rematched", { buyerId: "a", reason: "Wrong buyer" }, "Moved a payment to another buyer or sale: “Wrong buyer”"],
    ["payment.confirmed", { outcome: "verification_confirmed" }, "Confirmed a payment"],
    ["payment.rejected", { outcome: "verification_rejected", reason: "Not in the bank" }, "Rejected a payment: “Not in the bank”"],
    ["payment.verification_corrected", { outcome: "verification_confirmed", reason: "Came late" }, "Changed a rejected payment to confirmed: “Came late”"],
    ["payment.verification_corrected", { outcome: "verification_rejected", reason: "Fake" }, "Changed a confirmed payment to rejected: “Fake”"],
    ["payment.reversed", { ...naira, reason: "Bounced" }, "Reversed ₦500,000.50 of a payment: “Bounced”"],
    ["payment.refunded", { ...naira, reason: "Overpaid" }, "Refunded ₦500,000.50 to a buyer: “Overpaid”"],
    ["sale.created", { unitLabel: "A-12", priceMinor: 500_000_000, currency: "NGN" }, "Recorded the sale of A-12 for ₦5,000,000"],
    ["sale.plan_changed", { from: { priceMinor: 500_000_000 }, to: { priceMinor: 600_000_000 }, currency: "NGN", reason: "More land" }, "Changed a sale's payment plan, and its price from ₦5,000,000 to ₦6,000,000: “More land”"],
    ["sale.plan_changed", { from: { priceMinor: 500_000_000 }, to: { priceMinor: 500_000_000 }, currency: "NGN", reason: "Longer" }, "Changed a sale's payment plan: “Longer”"],
    ["sale.cancelled", { paidMinor: 150_000_000, currency: "NGN", reason: "Changed mind" }, "Cancelled a sale with ₦1,500,000 paid: “Changed mind”"],
    ["sale.reallocated", { ...naira, reason: "Asked" }, "Moved ₦500,000.50 between two instalments of a sale: “Asked”"],
    ["sale.unapplied_applied", { appliedMinor: 40_000_000, currency: "NGN" }, "Put ₦400,000 the buyer had already paid towards a sale"],
  ])("%s", (action, details, words) => {
    // The space between "₦" and the figure, if any, is the formatter's.
    expect(say(action, details).replace(/[\u00a0\u202f]/g, "")).toBe(words);
  });

  // Phase 8.1: the server reads it from the payment, beside the entry.
  it.each([
    ["payment.confirmed", { outcome: "verification_confirmed" }, "Confirmed a payment of ₦500,000.50"],
    ["payment.rejected", { outcome: "verification_rejected", reason: "Not in the bank" }, "Rejected a payment of ₦500,000.50: “Not in the bank”"],
    ["payment.verification_corrected", { outcome: "verification_confirmed", reason: "Came late" }, "Changed a rejected payment of ₦500,000.50 to confirmed: “Came late”"],
    ["payment.verification_corrected", { outcome: "verification_rejected", reason: "Fake" }, "Changed a confirmed payment of ₦500,000.50 to rejected: “Fake”"],
  ])("%s, with the payment's amount", (action, details, words) => {
    const said = describeEvent({ ...event(action, details), payment: naira }, AuditLogKind.Organization, "en-NG");
    expect(said.replace(/[\u00a0\u202f]/g, "")).toBe(words);
  });

  it("an amount the event doesn't hold is left out, never shown as 0", () => {
    for (const action of Object.values(AuditAction)) expect(say(action, ALWAYS), action).not.toMatch(/₦|NGN/);
  });

  it("the log can be narrowed to sales and to payments", () => {
    const labels = Object.fromEntries(ORGANIZATION_LOG_FILTERS.map(({ value, label }) => [value, label]));
    expect(labels.sale).toBe("Sales");
    expect(labels.payment).toBe("Payments");
  });
});
