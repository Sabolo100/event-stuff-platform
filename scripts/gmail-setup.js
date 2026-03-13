/**
 * Gmail OAuth2 egyszeri setup script.
 *
 * Futtatás: node scripts/gmail-setup.js
 *
 * Előfeltételek:
 *   1. Google Cloud Console → Gmail API engedélyezve
 *   2. OAuth2 credentials (Web application típus)
 *      Authorized redirect URIs tartalmazza: http://localhost:3001/oauth2callback
 *   3. .env.local fájlban beállítva:
 *      GMAIL_CLIENT_ID=...
 *      GMAIL_CLIENT_SECRET=...
 *
 * A script:
 *   1. Elindít egy ideiglenes HTTP szervert a 3001-es porton
 *   2. Megnyitja az auth URL-t a böngészőben
 *   3. Automatikusan fogja az auth code-ot a callbackből
 *   4. Kicseréli refresh tokenre
 *   5. Kiírja a refresh tokent → másold be .env.local-ba
 */

const { google } = require("googleapis");
const http = require("http");
const fs = require("fs");
const path = require("path");

// Load .env.local
const envPath = path.resolve(__dirname, "../.env.local");
try {
  fs.readFileSync(envPath, "utf8")
    .split("\n")
    .forEach((line) => {
      const eqIdx = line.indexOf("=");
      if (eqIdx > 0) {
        const key = line.slice(0, eqIdx).trim();
        const val = line.slice(eqIdx + 1).trim();
        if (key && val && !process.env[key]) process.env[key] = val;
      }
    });
  console.log(`[setup] Loaded .env.local from ${envPath}`);
} catch {
  console.log("[setup] No .env.local found, reading from existing env");
}

const CLIENT_ID = process.env.GMAIL_CLIENT_ID;
const CLIENT_SECRET = process.env.GMAIL_CLIENT_SECRET;

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error(
    "\n[setup] ERROR: GMAIL_CLIENT_ID or GMAIL_CLIENT_SECRET is missing.\n" +
      "  Add them to .env.local first, then re-run this script.\n"
  );
  process.exit(1);
}

const CALLBACK_PORT = 3001;
const REDIRECT_URI = `http://localhost:${CALLBACK_PORT}/oauth2callback`;

const SCOPES = [
  "https://www.googleapis.com/auth/gmail.modify",
  "https://www.googleapis.com/auth/gmail.send",
];

const oauth2Client = new google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET, REDIRECT_URI);

const authUrl = oauth2Client.generateAuthUrl({
  access_type: "offline",
  scope: SCOPES,
  prompt: "consent",
});

console.log("\n" + "─".repeat(60));
console.log("Gmail OAuth2 Setup — Event Stuff Platform");
console.log("─".repeat(60));

// Start local callback server
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${CALLBACK_PORT}`);

  if (url.pathname !== "/oauth2callback") {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");

  if (error) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(`<h2>Hiba: ${error}</h2><p>Zárd be ezt az ablakot és próbáld újra.</p>`);
    console.error(`\n[setup] Auth hiba: ${error}`);
    server.close();
    process.exit(1);
  }

  if (!code) {
    res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
    res.end("<h2>Hiányzó code paraméter.</h2>");
    server.close();
    return;
  }

  // Success page
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(`
    <html><body style="font-family:sans-serif;padding:40px;max-width:500px">
      <h2 style="color:green">✓ Sikeres authentikáció!</h2>
      <p>Zárd be ezt az ablakot és nézd meg a terminált — ott látod a refresh tokent.</p>
    </body></html>
  `);

  server.close();

  // Exchange code for tokens
  try {
    const { tokens } = await oauth2Client.getToken(code);

    if (!tokens.refresh_token) {
      console.error(
        "\n[setup] ERROR: Nem érkezett refresh_token.\n" +
          "  Megoldás: A Google fiókban visszavond az app engedélyét\n" +
          "  (myaccount.google.com → Biztonság → Harmadik féltől származó appok),\n" +
          "  majd futtasd újra a scriptet.\n"
      );
      process.exit(1);
    }

    console.log("\n" + "─".repeat(60));
    console.log("Sikeres authentikáció!");
    console.log("─".repeat(60));
    console.log("\nMásold be ezt az értéket a .env.local fájlba:\n");
    console.log(`GMAIL_REFRESH_TOKEN=${tokens.refresh_token}`);
    console.log("\n" + "─".repeat(60));
    console.log("Kész! Az app mostantól automatikusan megújítja az access tokent.");
    console.log("─".repeat(60) + "\n");
  } catch (err) {
    console.error("\n[setup] Token csere sikertelen:", err.message);
    process.exit(1);
  }
});

server.listen(CALLBACK_PORT, () => {
  console.log(`\n[setup] Callback szerver elindult: http://localhost:${CALLBACK_PORT}`);
  console.log("\nMegnyitom a böngészőt...\n");

  // Open browser
  try {
    const { execSync } = require("child_process");
    const platform = process.platform;
    if (platform === "win32") {
      execSync(`start "" "${authUrl}"`, { stdio: "ignore" });
    } else if (platform === "darwin") {
      execSync(`open "${authUrl}"`, { stdio: "ignore" });
    } else {
      execSync(`xdg-open "${authUrl}"`, { stdio: "ignore" });
    }
  } catch {
    console.log("Nyisd meg kézzel ezt az URL-t:\n");
    console.log(authUrl + "\n");
  }

  console.log("Várom az authentikációt a böngészőben...");
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(
      `\n[setup] ERROR: A ${CALLBACK_PORT}-es port foglalt.\n` +
        "  Zárj be minden más alkalmazást, ami ezen a porton fut, majd próbáld újra.\n"
    );
  } else {
    console.error("\n[setup] Szerver hiba:", err.message);
  }
  process.exit(1);
});
