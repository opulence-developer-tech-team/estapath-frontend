import { setupContent } from "@/resources/setup";
import { KeptPlan } from "@/types/paymentPlan";
import { DepositType, InstalmentAmountRule } from "@/utils/enum";
import { formatMoney, toBasisPoints, toMinorUnits } from "@/utils/money";

// What a plan means for one plot, before it is saved: "On ₦15,000,000:
// ₦4,500,000 first, then 12 of ₦875,000". Null while the figures don't make
// a plan. Only for reading: the API works out every sale's own schedule.
export const planExample = (priceMinor: number, plan: Omit<KeptPlan, "shape" | "name">, currency: string, locale: string): string | null => {
  const percent = plan.depositType === DepositType.Percent;
  const figure = percent ? toBasisPoints(plan.deposit) : toMinorUnits(plan.deposit, currency);
  const count = /^\d{1,3}$/.test(plan.months) ? Number(plan.months) : 0;
  if (figure === null || !count || count > 240 || plan.rule !== InstalmentAmountRule.EqualSplit) return null;
  const deposit = percent ? Math.round((priceMinor * figure) / 10_000) : figure;
  const left = priceMinor - deposit;
  if (left <= 0) return null;
  const money = (minor: number) => formatMoney(minor, currency, locale);
  const each = Math.round(left / count);
  return setupContent.planExample(money(priceMinor), money(deposit), count, each * count === left ? money(each) : setupContent.about(money(Math.round(each / 100) * 100)));
};
