import { ROUTES } from "@/constants/auth";
import { estateAiPage, estateInfoPage } from "@/constants/estate";
import { newImportPage } from "@/constants/import";
import { Setup } from "@/types/setup";
import { SetupStep, SetupStepState } from "@/utils/enum";
import { firstPaymentAction, missingStep } from "@/utils/setup";

// How many steps after "Next" are listed before "Show all".
const COMING = 3;

// Where each step is done: always the normal screen for it.
export const stepHref = (step: SetupStep, setup: Setup): string => {
  const estate = setup.estate?.id;
  switch (step) {
    case SetupStep.FirstPayment:
      return firstPaymentAction(setup.firstPayment).href;
    case SetupStep.Team:
      return ROUTES.SETTINGS_TEAM;
    case SetupStep.PropertyInfo:
      return estate ? estateInfoPage(estate) : ROUTES.SETUP;
    case SetupStep.SalesAi:
      return estate ? estateAiPage(estate) : ROUTES.SETUP;
    case SetupStep.Campaign:
      return ROUTES.CAMPAIGN_NEW;
    case SetupStep.ReceiptDetails:
      return ROUTES.SETTINGS_ORGANIZATION;
    case SetupStep.Password:
      return ROUTES.SETTINGS_SECURITY;
    case SetupStep.Import:
      return newImportPage(estate);
    default:
      return ROUTES.SETUP;
  }
};

export const checklistView = (setup: Setup) => {
  const required = missingStep(setup);
  const after = setup.steps.findIndex(({ step }) => step === setup.next) + 1;
  return {
    done: setup.steps.filter(({ state }) => state === SetupStepState.Done).length,
    total: setup.steps.length,
    // Nobody can hide it while the company can't sell yet.
    canHide: required === null,
    coming: setup.steps.slice(after).filter(({ state }) => state === SetupStepState.Open || state === SetupStepState.Later).slice(0, COMING),
  };
};
