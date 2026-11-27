import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import { promisify } from "node:util";

const exec = promisify(execFile);
const port = Number(process.env.T3_MANAGER_PORT ?? "8080");
const baseDir = process.env.T3CODE_HOME ?? "/data";
const origin = process.env.T3_PUBLIC_ORIGIN ?? "http://localhost:3773";
const t3 = "/opt/t3/dist/bin.mjs";
const settingsPath = `${baseDir}/manager.json`;

const json = (response, status, value) => {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  response.end(JSON.stringify(value));
};

async function command(args) {
  const { stdout } = await exec("node", [t3, ...args, "--base-dir", baseDir], {
    env: process.env,
    timeout: 15_000,
    maxBuffer: 1_000_000,
  });
  const output = stdout.trim();
  if (!output) return null;
  try {
    return JSON.parse(output);
  } catch {
    return { output };
  }
}

async function status() {
  let processState = "stopped";
  let pid;
  try {
    pid = Number((await readFile(`${baseDir}/t3.pid`, "utf8")).trim());
    process.kill(pid, 0);
    processState = "running";
  } catch {}
  let rss = 0;
  if (pid) {
    try {
      const fields = (await readFile(`/proc/${pid}/statm`, "utf8")).trim().split(/\s+/);
      rss = Number(fields[1]) * 4096;
    } catch {}
  }
  return {
    processState,
    load: os.loadavg(),
    memory: { used: rss, total: os.totalmem() },
    cpuCount: os.cpus().length,
    uptime: os.uptime(),
    origin,
  };
}

async function logs() {
  try {
    const file = await readFile(`${baseDir}/logs/t3.log`, "utf8");
    return file.slice(-100_000);
  } catch {
    return "The server has not written a log file yet.";
  }
}

async function settings() {
  try {
    const value = JSON.parse(await readFile(settingsPath, "utf8"));
    return { serverName: typeof value.serverName === "string" && value.serverName.trim() ? value.serverName.trim() : "Umbrel OS" };
  } catch {
    return { serverName: "Umbrel OS" };
  }
}

async function requestBody(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 8_192) throw new Error("The request body is too large.");
  }
  return JSON.parse(body || "{}");
}

const app = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
  try {
    if (request.method === "GET" && url.pathname === "/api/status") return json(response, 200, await status());
    if (request.method === "GET" && url.pathname === "/api/settings") return json(response, 200, await settings());
    if (request.method === "GET" && url.pathname === "/api/logs") return json(response, 200, { logs: await logs() });
    if (request.method === "GET" && url.pathname === "/api/sessions") return json(response, 200, await command(["auth", "session", "list", "--json"]));
    if (request.method === "GET" && url.pathname === "/api/pairing-links") return json(response, 200, await command(["auth", "pairing", "list", "--json"]));
    if (request.method === "GET" && url.pathname === "/api/connect-devices") return json(response, 200, await command(["auth", "connect-device", "list", "--json"]));
    if (request.method === "POST" && url.pathname === "/api/restart") {
      const pid = Number((await readFile(`${baseDir}/t3.pid`, "utf8")).trim());
      process.kill(pid, "SIGTERM");
      return json(response, 202, { accepted: true });
    }
    if (request.method === "PUT" && url.pathname === "/api/settings/server-name") {
      const { serverName } = await requestBody(request);
      if (typeof serverName !== "string") return json(response, 400, { error: "The server name must be text." });
      const name = serverName.trim();
      if (!name || name.length > 80) return json(response, 400, { error: "Use a server name from 1 to 80 characters." });
      await writeFile(settingsPath, `${JSON.stringify({ serverName: name }, null, 2)}\n`, "utf8");
      const pid = Number((await readFile(`${baseDir}/t3.pid`, "utf8")).trim());
      process.kill(pid, "SIGTERM");
      return json(response, 202, { serverName: name, restarting: true });
    }
    if (request.method === "POST" && url.pathname === "/api/pairing-links") {
      const label = url.searchParams.get("label") ?? "Umbrel client";
      return json(response, 201, await command(["auth", "pairing", "create", "--json", "--label", label, "--base-url", origin]));
    }
    if (request.method === "POST" && url.pathname.startsWith("/api/pairing-links/") && url.pathname.endsWith("/revoke")) {
      return json(response, 200, await command(["auth", "pairing", "revoke", decodeURIComponent(url.pathname.split("/")[3])]));
    }
    if (request.method === "POST" && url.pathname.startsWith("/api/sessions/") && url.pathname.endsWith("/revoke")) {
      return json(response, 200, await command(["auth", "session", "revoke", decodeURIComponent(url.pathname.split("/")[3])]));
    }
    if (request.method === "POST" && url.pathname.startsWith("/api/connect-devices/") && url.pathname.endsWith("/approve")) {
      return json(response, 200, await command(["auth", "connect-device", "approve", decodeURIComponent(url.pathname.split("/")[3])]));
    }
    if (request.method === "POST" && url.pathname.startsWith("/api/connect-devices/") && url.pathname.endsWith("/revoke")) {
      return json(response, 200, await command(["auth", "connect-device", "revoke", decodeURIComponent(url.pathname.split("/")[3])]));
    }
    if (request.method === "GET" && url.pathname === "/") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return response.end(await readFile("/opt/manager/index.html"));
    }
    json(response, 404, { error: "Not found" });
  } catch (error) {
    json(response, 500, { error: error instanceof Error ? error.message : "Command failed" });
  }
});

app.listen(port, "0.0.0.0");
