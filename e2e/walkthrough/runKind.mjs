// Which walkthrough runs count (doc 10 §8 testing rules). Only a full run,
// `npm run walkthrough` with at most a --project, writes the results that
// the pass tables and docs/qa reports come from; anything narrower (a grep,
// one file or line) writes under walkthrough-results/partial instead, so it
// never overwrites a full pass. No Playwright import: unit-tested.

// True when the run's extra arguments only pick projects.
export const isFullRun = (args) => {
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith("--project=")) continue;
    if (args[i] === "--project" && i + 1 < args.length) {
      i++;
      continue;
    }
    return false;
  }
  return true;
};

// The passes that make up a verified phase (RUNBOOK §14): the only ones a
// report prints. The development phone pass was dropped on 27 December 2026;
// its old results, or a run of it to look into something, are never printed.
export const reportedPasses = (production) => (production ? ["phone-production", "desktop-production"] : ["desktop"]);

const chosenProjects = (projects, args) => {
  const chosen = args.flatMap((arg, i) => (arg.startsWith("--project=") ? [arg.slice(10)] : arg === "--project" ? [args[i + 1]] : []));
  return chosen.length ? projects.filter((project) => chosen.includes(project)) : projects;
};

// The phases with a script here, in order: 7, 7b, 8 …
export const phasesIn = (names) =>
  names
    .map((name) => name.match(/^phase-(\d+[a-z]?)\.spec\.ts$/)?.[1])
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

// The results files an earlier run left for the projects this run covers:
// a full run removes them first, so no phase's old results stay behind.
export const staleResults = (names, projects, args) => {
  const covered = chosenProjects(projects, args);
  return names.filter((name) => {
    const match = name.match(/^(.+)-phase-\d+[a-z]?\.json$/);
    return Boolean(match && covered.includes(match[1]));
  });
};

// Where screenshots go: a full run's beside its report in docs/qa, a partial
// run's under the results' partial/ folder, so a check run after the passes
// (the Atlas check, a rerun of one scenario) never replaces a pass's shots.
export const screenshotsDir = (fullRun, qaDir, resultsRoot) =>
  fullRun ? `${qaDir}/screenshots` : `${resultsRoot}/partial/screenshots`;
