import { execFile } from "node:child_process";
import os from "node:os";
import { promisify } from "node:util";

// What the machine was doing just before a screen was timed (doc 10 §8.14,
// 26 December 2026), so "the machine was slow" can be shown and not guessed.
export interface Machine {
  // Load average over the last minute, and the number of cores to read it by.
  load1: number;
  cores: number;
  freeMb: number;
  // Free plus what macOS can hand back at once (inactive, speculative and
  // purgeable pages): its "free" alone is always near nothing. The same as
  // freeMb where vm_stat doesn't exist.
  availableMb: number;
}

const run = promisify(execFile);
const MB = 1024 * 1024;

// vm_stat's output → free and available megabytes; null when it can't be read.
export const readVmStat = (text: string): { freeMb: number; availableMb: number } | null => {
  const pageSize = Number(text.match(/page size of (\d+) bytes/)?.[1]);
  const pages = (name: string) => Number(text.match(new RegExp(`^Pages ${name}:\\s+(\\d+)\\.`, "m"))?.[1]);
  const free = pages("free");
  const others = [pages("inactive"), pages("speculative"), pages("purgeable")];
  if (![pageSize, free, ...others].every(Number.isFinite)) return null;
  const mb = (count: number) => Math.round((count * pageSize) / MB);
  return { freeMb: mb(free), availableMb: mb(others.reduce((sum, count) => sum + count, free)) };
};

export const machineNow = async (): Promise<Machine> => {
  const fallback = Math.round(os.freemem() / MB);
  const memory = (process.platform === "darwin" && (await run("vm_stat").then(({ stdout }) => readVmStat(stdout), () => null))) || { freeMb: fallback, availableMb: fallback };
  return { load1: Math.round(os.loadavg()[0] * 100) / 100, cores: os.cpus().length, ...memory };
};
