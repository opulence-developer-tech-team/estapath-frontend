import { WALKTHROUGH } from "./walkthrough.config";
import { phasesWithResults, writePhaseReport } from "./phaseReport";

// The walkthrough's global teardown: writes docs/qa/phase-<N>-walkthrough.md
// for every phase with results (phaseReport.ts).
// A partial run writes no report: its results are under partial/.
export default async function report() {
  if (!WALKTHROUGH.fullRun) return;
  const options = {
    production: WALKTHROUGH.production,
    projects: WALKTHROUGH.projects,
    resultsDir: WALKTHROUGH.resultsDir,
    qaDir: WALKTHROUGH.qaDir,
  };
  for (const phase of phasesWithResults(options)) writePhaseReport(phase, options);
}
