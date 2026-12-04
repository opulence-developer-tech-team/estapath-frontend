export enum StepStatus {
  Pass = "pass",
  Fail = "fail",
  // Can't be done through the screens: no screen exists (see Questions).
  Gap = "gap",
}

export interface StepRecord {
  phase: number;
  project: string;
  scenario: string;
  scenarioTitle: string;
  ref: string;
  step: string;
  expected: string;
  actual: string;
  status: StepStatus;
  seconds: number;
  screenshot?: string;
}

// Labels, button names and focus styles on one screen (accessibility checks).
export interface A11yReport {
  unlabeled: string[];
  unnamedButtons: string[];
  noFocusStyle: string[];
}
