import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";

const dataDir = process.env.T3CODE_HOME ?? "/data";
const logDir = `${dataDir}/logs`;
const pidPath = `${dataDir}/t3.pid`;

await Promise.all([
  mkdir(logDir, { recursive: true }),
  mkdir(`${dataDir}/providers/codex`, { recursive: true }),
  mkdir(`${dataDir}/providers/claude`, { recursive: true }),
  mkdir(`${dataDir}/providers/grok`, { recursive: true }),
  mkdir(`${dataDir}/providers/opencode`, { recursive: true }),
  mkdir(`${dataDir}/providers/antigravity`, { recursive: true }),
  mkdir(`${dataDir}/providers/pi/sessions`, { recursive: true }),
  mkdir(`${dataDir}/providers/xdg`, { recursive: true }),
]);

const manager = spawn(process.execPath, ["/opt/manager/server.mjs"], { stdio: "inherit" });
let stopping = false;
let child;

const start = () => {
  child = spawn("node", ["/opt/t3/dist/bin.mjs", "serve", "--host", "0.0.0.0", "--port", "3773"], {
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  writeFile(pidPath, `${child.pid}\n`).catch(() => {});
  const file = createWriteStream(`${logDir}/t3.log`, { flags: "a" });
  const log = (chunk) => {
    process.stdout.write(`[t3] ${chunk}`);
    file.write(chunk);
  };
  child.stdout.on("data", log);
  child.stderr.on("data", log);
  child.once("exit", (code, signal) => {
    file.end();
    process.stdout.write(`[t3] exited (${code ?? signal ?? "unknown"})\n`);
    if (!stopping) setTimeout(start, 1000);
  });
};

const stop = () => {
  stopping = true;
  child?.kill("SIGTERM");
  manager.kill("SIGTERM");
};

process.on("SIGTERM", stop);
process.on("SIGINT", stop);
manager.once("exit", () => {
  stopping = true;
  child?.kill("SIGTERM");
  process.exitCode = 1;
});
start();
