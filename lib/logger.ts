import fs from "fs";
import path from "path";

const LOG_DIR = path.join(process.cwd(), "logs");
const LOG_FILE = path.join(LOG_DIR, "app.log");
const MAX_LOG_SIZE = 5 * 1024 * 1024; // 5 MB — rotate after this

type Level = "INFO" | "WARN" | "ERROR";

function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function rotateIfNeeded() {
  try {
    if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > MAX_LOG_SIZE) {
      const backup = LOG_FILE + ".old";
      if (fs.existsSync(backup)) fs.unlinkSync(backup);
      fs.renameSync(LOG_FILE, backup);
    }
  } catch {
    // ignore rotation errors
  }
}

function write(level: Level, context: string, message: string, data?: unknown) {
  const timestamp = new Date().toISOString();
  const line = data
    ? `[${timestamp}] ${level} [${context}] ${message} ${JSON.stringify(data)}`
    : `[${timestamp}] ${level} [${context}] ${message}`;

  // Always console
  if (level === "ERROR") {
    console.error(line);
  } else if (level === "WARN") {
    console.warn(line);
  } else {
    console.log(line);
  }

  // Write to file
  try {
    ensureLogDir();
    rotateIfNeeded();
    fs.appendFileSync(LOG_FILE, line + "\n");
  } catch {
    // don't crash on file write failure
  }
}

/** Create a scoped logger for a specific module/route */
export function createLogger(context: string) {
  return {
    info: (msg: string, data?: unknown) => write("INFO", context, msg, data),
    warn: (msg: string, data?: unknown) => write("WARN", context, msg, data),
    error: (msg: string, data?: unknown) => write("ERROR", context, msg, data),
  };
}

/** Quick one-off log */
export const log = createLogger("app");
