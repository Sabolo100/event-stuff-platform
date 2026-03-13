/**
 * Clean dev startup script.
 *   1. Kills anything on port 3000
 *   2. Removes .next cache
 *   3. Starts next dev
 *
 * Usage:  node scripts/dev.js
 *         npm run dev        (calls this)
 */

const { execSync, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const ROOT = path.resolve(__dirname, "..");
const NEXT_DIR = path.join(ROOT, ".next");

// ── 1. Kill processes on the port ──────────────────────────────

function killPort(port) {
  console.log(`[startup] Checking port ${port}...`);
  try {
    // Windows: find PID listening on port, then kill it
    const result = execSync(
      `netstat -ano | findstr :${port} | findstr LISTENING`,
      { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }
    );
    const lines = result.trim().split("\n");
    const pids = new Set();
    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      const pid = parts[parts.length - 1];
      if (pid && pid !== "0") pids.add(pid);
    }
    for (const pid of pids) {
      console.log(`[startup] Killing PID ${pid} on port ${port}`);
      try {
        execSync(`taskkill /F /PID ${pid}`, { stdio: "pipe" });
      } catch {
        // process may already be gone
      }
    }
    if (pids.size > 0) {
      console.log(`[startup] Cleared ${pids.size} process(es) from port ${port}`);
    }
  } catch {
    console.log(`[startup] Port ${port} is free`);
  }
}

// ── 2. Clear .next cache ───────────────────────────────────────

function clearCache() {
  if (fs.existsSync(NEXT_DIR)) {
    console.log("[startup] Clearing .next cache...");
    fs.rmSync(NEXT_DIR, { recursive: true, force: true });
    console.log("[startup] Cache cleared");
  } else {
    console.log("[startup] No .next cache to clear");
  }
}

// ── 3. Start Next.js ──────────────────────────────────────────

function startNext() {
  console.log("[startup] Starting Next.js dev server...");
  console.log("─".repeat(50));

  const child = spawn("npx", ["next", "dev", "-p", String(PORT)], {
    cwd: ROOT,
    stdio: "inherit",
    shell: true,
    env: { ...process.env },
  });

  child.on("error", (err) => {
    console.error("[startup] Failed to start:", err.message);
    process.exit(1);
  });

  child.on("exit", (code) => {
    console.log(`[startup] Next.js exited with code ${code}`);
    process.exit(code ?? 0);
  });

  // Forward signals to child
  for (const sig of ["SIGINT", "SIGTERM"]) {
    process.on(sig, () => {
      child.kill(sig);
    });
  }

  return child;
}

// ── 4. Email polling timer (every 5 minutes) ──────────────────

function startEmailPoller(port) {
  // Only start if Gmail is configured
  if (!process.env.GMAIL_REFRESH_TOKEN) {
    console.log("[startup] Gmail not configured — email polling disabled");
    return;
  }

  const secret = process.env.GMAIL_POLL_SECRET;
  const POLL_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

  // Wait for Next.js to be ready before first poll
  const INITIAL_DELAY_MS = 15 * 1000; // 15 seconds

  console.log("[startup] Email polling enabled (every 5 min, first poll in 15s)");

  let pollTimer;

  function poll() {
    const http = require("http");
    const options = {
      hostname: "localhost",
      port: port,
      path: "/api/email/poll",
      method: "GET",
      headers: secret ? { Authorization: `Bearer ${secret}` } : {},
    };

    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => { data += chunk; });
      res.on("end", () => {
        try {
          const json = JSON.parse(data);
          console.log(`[email-poll] ${new Date().toISOString()} — processed: ${json.processed ?? 0}/${json.total ?? 0}`);
        } catch {
          console.log(`[email-poll] Poll complete (status ${res.statusCode})`);
        }
      });
    });

    req.on("error", (err) => {
      console.warn(`[email-poll] Poll request failed: ${err.message}`);
    });

    req.end();
  }

  setTimeout(() => {
    poll();
    pollTimer = setInterval(poll, POLL_INTERVAL_MS);
  }, INITIAL_DELAY_MS);

  // Clean up on exit
  process.on("exit", () => {
    if (pollTimer) clearInterval(pollTimer);
  });
}

// ── Run ───────────────────────────────────────────────────────

// Load .env.local so we can check GMAIL_REFRESH_TOKEN
const envPath = path.join(ROOT, ".env.local");
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, "utf8")
    .split("\n")
    .forEach((line) => {
      const eqIdx = line.indexOf("=");
      if (eqIdx > 0) {
        const key = line.slice(0, eqIdx).trim();
        const val = line.slice(eqIdx + 1).trim();
        if (key && !process.env[key]) process.env[key] = val;
      }
    });
}

killPort(PORT);
clearCache();
startNext();
startEmailPoller(PORT);
