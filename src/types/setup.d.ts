import { SetupStep, SetupStepState } from "@/utils/enum";
import { ServerData } from "@/types/serverData";
import { OrganizationMarket } from "@/types/estate";

// Mirrors ISetup in estapath-backend/src/setup/interface.ts.
export interface SetupEstate {
  id: string;
  name: string;
  examplePriceMinor: number | null;
}

export interface FirstPaymentAt {
  buyer: { id: string; name: string } | null;
  sale: { id: string; buyerId: string } | null;
}

export interface Setup {
  finished: boolean;
  steps: { step: SetupStep; state: SetupStepState }[];
  next: SetupStep | null;
  allSet: boolean;
  estate: SetupEstate | null;
  firstPayment: FirstPaymentAt | null;
}

export interface SetupAnswer {
  setup: Setup | null;
}

export type SetupScreenData = [SetupAnswer, { market: OrganizationMarket }];

export interface SetupPanelProps {
  pending?: boolean;
  initial?: ServerData<SetupScreenData> | null;
}

// What a form is given when it is a step of setup (19 §A4): the same fields
// and the same request, with its words kept on this phone until it is saved.
export interface InSetup<Words> {
  kept: Words | null;
  onKeep: (words: Words) => void;
  onSaved: () => void;
  // Refused, or no answer in time: somebody else, or this very tap, may have
  // saved the step already, so setup looks again.
  onUnsure: () => void;
}

export interface SetupStepProps {
  setup: Setup;
  market: OrganizationMarket;
  userId: string;
  organizationId: string;
  onDone: () => void;
  onUnsure: () => void;
}

export interface SetupReadyProps {
  setup: Setup;
}

// The checklist on Home (19 §B).
export interface ChecklistProps {
  setup: Setup;
  // Once a payment exists it is one line, opened with a tap.
  asLine: boolean;
  // Opened from the menu, by a person who had hidden it.
  opened?: boolean;
  onChanged: () => void;
}

export interface ChecklistRowProps {
  step: SetupStep;
  state: SetupStepState;
  label?: string;
  href?: string;
  busy?: boolean;
  onSkip: (step: SetupStep, skipped: boolean) => void;
}

export interface SetupProgressProps {
  done: number;
  total: number;
}
