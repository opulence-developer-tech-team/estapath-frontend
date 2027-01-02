import { ChildProcess, spawn } from "node:child_process";
import http from "node:http";
import path from "node:path";
import { E2E } from "../playwright.config";

// Doc 10 §8.11: extra servers for the tests that need their own set-up: an
// API with a low rate limit, a web server pointed at it (or at nothing), and
// the trusted proxy that stands in front of the web server in production.

const BACKEND_PATH = path.resolve(__dirname, "..", process.env.BACKEND_PATH || "../estapath-backend");
const FRONTEND_PATH = path.resolve(__dirname, "..");

export interface RunningServer {
  // Everything the process printed, line by line (the web server's
  // "[server data]" lines are read from here).
  lines: string[];
  stop: () => Promise<void>;
}

const waitFor = async (url: string, timeoutMs: number) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ok = await fetch(url, { redirect: "manual" }).then(
      (res) => res.status < 500,
      () => false
    );
    if (ok) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`${url} never answered`);
};

const run = async (command: string, args: string[], cwd: string, env: Record<string, string>, readyUrl: string, timeoutMs: number): Promise<RunningServer> => {
  const child: ChildProcess = spawn(command, args, { cwd, env: { ...process.env, ...env }, detached: true, stdio: ["ignore", "pipe", "pipe"] });
  const lines: string[] = [];
  const collect = (chunk: Buffer) => lines.push(...chunk.toString().split("\n").filter(Boolean));
  child.stdout?.on("data", collect);
  child.stderr?.on("data", collect);
  const stop = async () => {
    if (child.exitCode !== null || !child.pid) return;
    const exited = new Promise((resolve) => child.once("exit", resolve));
    // The whole group: npm starts the server as its child.
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      return;
    }
    await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 10_000))]);
  };
  try {
    await waitFor(readyUrl, timeoutMs);
  } catch (error) {
    await stop();
    throw error;
  }
  return { lines, stop };
};

// The backend's in-memory API (demo data seeded) on its own port.
export const startApi = (port: number, env: Record<string, string> = {}) =>
  run(
    "npm",
    ["--prefix", BACKEND_PATH, "run", "dev:memory"],
    BACKEND_PATH,
    {
      PORT: String(port),
      APP_URL: `http://localhost:${port - 1000}`,
      CORS_ORIGIN: `http://localhost:${port - 1000},${E2E.appUrl}`,
      API_URL: `http://localhost:${port}`,
      SHORT_LINK_URL: `http://localhost:${port}/l`,
      SEED_PASSWORD: E2E.seedPassword,
      LOG_LEVEL: "warn",
      // Each API starts a test Google service of its own: the e2e run's has 4300.
      GOOGLE_TEST_PORT: String(port + 200),
      ...env,
    },
    `http://localhost:${port}/api/v1/health`,
    180_000
  );

// The production build the e2e run made, served again on its own port with
// its own API address for the web server (the browser's API address is
// built in: E2E.apiUrl).
export const startWeb = (port: number, apiInternalUrl: string) =>
  run("npx", ["next", "start", "-p", String(port)], FRONTEND_PATH, { API_INTERNAL_URL: apiInternalUrl, NODE_ENV: "production" }, `http://localhost:${port}/sign-in`, 120_000);

// The trusted proxy in front of the web server: it adds the address it saw
// the visitor connect from to X-Forwarded-For, after whatever the browser
// sent. Each port here stands for one visitor's public address (a test
// machine has only one), as a real proxy would report it.
export const startProxy = async (port: number, targetPort: number, visitorAddress: string) => {
  const server = http.createServer((req, res) => {
    const sent = req.headers["x-forwarded-for"];
    const headers = { ...req.headers, "x-forwarded-for": sent ? `${sent}, ${visitorAddress}` : visitorAddress, "x-forwarded-proto": "http" };
    const upstream = http.request({ host: "127.0.0.1", port: targetPort, path: req.url, method: req.method, headers }, (answer) => {
      res.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(res);
    });
    upstream.on("error", () => {
      res.writeHead(502);
      res.end();
    });
    req.pipe(upstream);
  });
  await new Promise<void>((resolve) => server.listen(port, resolve));
  return { stop: () => new Promise<void>((resolve) => server.close(() => resolve())) };
};

// The web server's "[server data]" lines printed since `from`.
export const serverDataLines = (web: RunningServer, from = 0) => web.lines.slice(from).filter((line) => line.includes("[server data]"));
