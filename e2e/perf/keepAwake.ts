import { spawn } from "node:child_process";

// A Mac that is left alone goes to sleep in the middle of a check, and
// everything stands still with it: on 30 December 2026 two checks ended in
// "the page's scripts never ran". The walkthrough's runner does the same.
const keepAwake = () => {
  if (process.platform === "darwin") spawn("caffeinate", ["-i", "-s", "-w", String(process.pid)], { stdio: "ignore", detached: true }).unref();
};

export default keepAwake;
