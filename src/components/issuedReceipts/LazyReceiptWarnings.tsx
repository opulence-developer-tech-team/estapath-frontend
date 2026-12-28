import dynamic from "next/dynamic";

// Its scripts come only when there is a warning to show: the payment, the
// buyer and Today stay as light as they were (17 §C3).
export default dynamic(() => import("@/components/issuedReceipts/ReceiptWarnings"));
