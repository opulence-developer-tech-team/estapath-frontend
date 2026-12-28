import dynamic from "next/dynamic";
import FormError from "@/components/shared/FormError";
import { sharedContent } from "@/resources/shared";

// Said in its own place: a script that can't load must not take the page away.
const CouldNotLoad = () => <FormError message={sharedContent.networkError} hasOwnRetry />;

// Its scripts come only when there is a warning to show: the payment, the
// buyer and Today stay as light as they were (17 §C3).
export default dynamic(() => import("@/components/issuedReceipts/ReceiptWarnings").catch(() => ({ default: CouldNotLoad })));
