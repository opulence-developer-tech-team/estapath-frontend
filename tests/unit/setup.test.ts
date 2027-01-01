import { beforeEach, describe, expect, it, vi } from "vitest";
import { setupWords } from "@/lib/setupWords";
import { Setup } from "@/types/setup";
import { DepositType, InstalmentAmountRule, Role, SetupStep, SetupStepState } from "@/utils/enum";
import { checklistView, stepHref } from "@/utils/checklist";
import { navigationFor } from "@/utils/navigation";
import { planExample } from "@/utils/planExample";
import { firstPaymentAction, missingStep, nothingToSetUp } from "@/utils/setup";

// Doc 19 §A3 and §B: what setup shows, and the words it keeps on the phone.

const DAY = 86_400_000;
const at = (states: Partial<Record<SetupStep, SetupStepState>>, more: Partial<Setup> = {}): Setup => ({
  finished: false,
  steps: [SetupStep.Company, SetupStep.Estate, SetupStep.Units, SetupStep.Plan].map((step) => ({ step, state: states[step] ?? SetupStepState.Done })),
  next: null,
  allSet: false,
  estate: null,
  firstPayment: { buyer: null, sale: null },
  ...more,
});

describe("the step that is missing", () => {
  it("is the first one that isn't done", () => {
    expect(missingStep(at({ [SetupStep.Units]: SetupStepState.Open, [SetupStep.Plan]: SetupStepState.Open }))).toBe(SetupStep.Units);
    expect(missingStep(at({}))).toBeNull();
  });
  it("sends a company to Home only when nothing is left before the first payment", () => {
    expect(nothingToSetUp(null)).toBe(true);
    expect(nothingToSetUp(at({}, { finished: true }))).toBe(true);
    expect(nothingToSetUp(at({}))).toBe(false);
    expect(nothingToSetUp(at({}, { firstPayment: null }))).toBe(true);
    expect(nothingToSetUp(at({ [SetupStep.Plan]: SetupStepState.Open }, { firstPayment: null }))).toBe(false);
  });
});

describe("the first payment's button (correction 9)", () => {
  it("follows the records: a buyer, then the sale, then the payment", () => {
    const buyer = { id: "b1", name: "Ngozi Obi" };
    expect(firstPaymentAction({ buyer: null, sale: null })).toMatchObject({ label: "Add a buyer", href: "/buyers/new" });
    expect(firstPaymentAction({ buyer, sale: null })).toMatchObject({ label: "Record the sale", for: "Ngozi Obi" });
    expect(firstPaymentAction({ buyer, sale: null }).href).toContain("b1");
    // The sale's own buyer, who needn't be the newest one.
    expect(firstPaymentAction({ buyer, sale: { id: "s1", buyerId: "b2" } })).toMatchObject({ label: "Record the payment", href: "/payments/new?buyerId=b2&saleId=s1" });
  });
});

describe("the checklist on Home (19 §B)", () => {
  const { Done, Open, Skipped, Later } = SetupStepState;
  const states: [SetupStep, SetupStepState][] = [
    [SetupStep.Company, Done],
    [SetupStep.Estate, Done],
    [SetupStep.Units, Done],
    [SetupStep.Plan, Done],
    [SetupStep.FirstPayment, Open],
    [SetupStep.Team, Skipped],
    [SetupStep.PropertyInfo, Open],
    [SetupStep.SalesAi, Later],
    [SetupStep.Campaign, Later],
    [SetupStep.ReceiptDetails, Done],
    [SetupStep.Import, Open],
  ];
  const list = (more: Partial<Setup> = {}): Setup => ({ ...at({}), steps: states.map(([step, state]) => ({ step, state })), next: SetupStep.FirstPayment, estate: { id: "e1", name: "Palm", examplePriceMinor: null }, ...more });

  it("counts what is done, and lists the next three that are still to do", () => {
    const view = checklistView(list());
    expect(view).toMatchObject({ done: 5, total: 11, canHide: true });
    expect(view.coming.map(({ step }) => step)).toEqual([SetupStep.PropertyInfo, SetupStep.SalesAi, SetupStep.Campaign]);
  });
  it("can't be hidden while the company can't sell yet", () => {
    const steps = list().steps.map((one) => (one.step === SetupStep.Plan ? { ...one, state: Open } : one));
    expect(checklistView(list({ steps, next: SetupStep.Plan })).canHide).toBe(false);
  });
  it("opens the normal screen of each step, on the company's estate", () => {
    expect(stepHref(SetupStep.PropertyInfo, list())).toBe("/estates/e1/information");
    expect(stepHref(SetupStep.SalesAi, list())).toBe("/estates/e1/ai");
    expect(stepHref(SetupStep.Import, list())).toBe("/imports/new?estateId=e1");
    expect(stepHref(SetupStep.FirstPayment, list())).toBe("/buyers/new");
    expect(stepHref(SetupStep.Units, list())).toBe("/setup");
    expect(stepHref(SetupStep.Password, list())).toBe("/settings/security");
  });
  it("is in the menu only for an Owner who hid it while setting up", () => {
    const has = (user: Parameters<typeof navigationFor>[0], settingUp?: boolean) => {
      const nav = navigationFor(user, settingUp);
      const inMore = nav.more.some((section) => section.items.some(({ label }) => label === "Setup checklist"));
      expect(nav.all.some(({ label }) => label === "Setup checklist")).toBe(inMore);
      return inMore;
    };
    const owner = { role: Role.OwnerAdmin, permissions: [] };
    expect(has({ ...owner, checklistHidden: true }, true)).toBe(true);
    expect(has({ ...owner, checklistHidden: true }, false)).toBe(false);
    expect(has({ ...owner, checklistHidden: false }, true)).toBe(false);
    expect(has({ role: Role.SalesRep, permissions: [], checklistHidden: true }, true)).toBe(false);
  });
});

describe("words kept in an unfinished step", () => {
  const kept = new Map<string, string>();
  const name = setupWords.name("u1", "o1", SetupStep.Estate);
  beforeEach(() => {
    kept.clear();
    // Object.keys(localStorage) lists its names, as in a browser.
    vi.stubGlobal(
      "localStorage",
      new Proxy({} as Storage, {
        get: (_, key) => ({ getItem: (one: string) => kept.get(one) ?? null, setItem: (one: string, value: string) => kept.set(one, value), removeItem: (one: string) => kept.delete(one) })[key as "getItem"],
        ownKeys: () => [...kept.keys()],
        getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
      })
    );
  });

  it("are this person's, for this company and step, for 7 days", () => {
    setupWords.write(name, { name: "Palm" }, 0);
    expect(setupWords.read(name, 7 * DAY - 1)).toEqual({ name: "Palm" });
    expect(setupWords.read(setupWords.name("u2", "o1", SetupStep.Estate), 1)).toBeNull();
    expect(setupWords.read(name, 7 * DAY)).toBeNull();
    expect(kept.size).toBe(0);
  });
  it("all go on signing out, and nothing else does", () => {
    setupWords.write(name, {});
    setupWords.write(setupWords.name("u2", "o2", SetupStep.Plan), {});
    kept.set("other", "stays");
    setupWords.forgetAll();
    expect([...kept.keys()]).toEqual(["other"]);
  });
  it("a phone that refuses storage loses nothing but the kept copy", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); }, removeItem: () => { throw new Error("no"); } });
    setupWords.write(name, {});
    setupWords.forget(name);
    setupWords.forgetAll();
    expect(setupWords.read(name)).toBeNull();
  });
});

describe("what a plan means for one plot", () => {
  const plan = { depositType: DepositType.Percent, deposit: "30", months: "12", rule: InstalmentAmountRule.EqualSplit };
  const say = (price: number, more = {}) => planExample(price * 100, { ...plan, ...more } as Parameters<typeof planExample>[1], "NGN", "en-NG");

  it("says the deposit and each instalment", () => {
    expect(say(15_000_000)).toBe("On ₦15,000,000: ₦4,500,000 first, then 12 of ₦875,000");
  });
  it("says 'about' when it doesn't divide, and nothing when it isn't a plan", () => {
    expect(say(10_000_000, { months: "9" })).toContain("9 of about ₦777,778");
    expect(say(10_000_000, { months: "" })).toBeNull();
    expect(say(10_000_000, { deposit: "100" })).toBeNull();
  });
});
