import { useSelector } from "react-redux";
import { RootState } from "@/store/redux";

// UI-M B4: the organisation's example phone number (from its market file),
// for phone fields' "e.g." placeholder.
export const usePhoneExample = () => useSelector((state: RootState) => state.auth.organization?.phoneExample);
