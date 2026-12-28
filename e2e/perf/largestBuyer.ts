import { lagosDay, letters, qaRecords } from "../walkthrough/today";

// Doc 17 §C3, the largest statement: one QA buyer with a sale of 60 instalments
// and 100 confirmed payments.
export const largestBuyer = async (make: ReturnType<typeof qaRecords>) => {
  const estateId = await make.estate(`perf papers ${letters()}`, 0);
  const { unit } = await make.write("post", "/units", { estateId, label: "P1", type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: 6_000_000_000 });
  const buyer = await make.buyer("Largest");
  const terms = { depositType: "fixed", depositMinor: 100_000_000, instalmentCount: 60, instalmentAmountRule: "equal_split" };
  const { sale } = await make.write("post", "/sales", { buyerId: buyer.id, unitId: unit.id, saleDate: lagosDay(-300), firstDueDate: lagosDay(-290), terms });
  let paymentId = "";
  for (let at = 0; at < 100; at++) {
    const { payment } = await make.write("post", "/payments", { saleId: sale.id, amountMinor: 10_000_000 + at * 100, paidAt: lagosDay(-200 + at), method: "bank_transfer", reference: `QA P ${letters()}`, confirmDuplicate: true });
    await make.write("post", `/payments/${payment.id}/confirm`, {});
    paymentId = payment.id;
  }
  return { estateId, buyer, paymentId };
};
