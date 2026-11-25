/**
 * Write dist/health so GET /health matches the Firebase config used for this build.
 * Vite inlines VITE_* values at build time; this script must read the same files
 * and env so a configured build does not ship the committed mock public/health.
 * It never prints secret values. The committed public/health file stays mock for
 * local dev without a .env.local file.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function present(value) {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;
  const folded = trimmed.toLowerCase();
  if (folded.startsWith("your-") || folded.includes("changeme") || folded.includes("replace-me")) {
    return null;
  }
  return trimmed;
}

function parseEnvFile(text) {
  const out = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const cut = line.startsWith("export ") ? line.slice(7) : line;
    const eq = cut.indexOf("=");
    if (eq <= 0) continue;
    let val = cut.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[cut.slice(0, eq).trim()] = val;
  }
  return out;
}

function loadEnvFile(name, into) {
  try {
    const parsed = parseEnvFile(readFileSync(resolve(appRoot, name), "utf8"));
    for (const [key, value] of Object.entries(parsed)) {
      if (into[key] === undefined) into[key] = value;
    }
  } catch (err) {
    if (err && err.code === "ENOENT") return;
    throw err;
  }
}

export function resolveHealthMode(env) {
  const configured = Boolean(
    present(env.VITE_FIREBASE_API_KEY) &&
      present(env.VITE_FIREBASE_AUTH_DOMAIN) &&
      present(env.VITE_FIREBASE_PROJECT_ID) &&
      present(env.VITE_FIREBASE_APP_ID),
  );
  return configured ? "firebase" : "mock";
}

export function healthBody(mode) {
  return `${JSON.stringify({ status: "ok", service: "nextshift-ledger", mode })}\n`;
}

export function collectBuildEnv(processEnv, { loadFiles } = { loadFiles: true }) {
  const env = { ...processEnv };
  if (loadFiles) {
    // Same precedence as Vite: .env then .env.local, then the real environment.
    const merged = {};
    loadEnvFile(".env", merged);
    loadEnvFile(".env.local", merged);
    for (const [key, value] of Object.entries(merged)) {
      if (env[key] === undefined) env[key] = value;
    }
  }
  return env;
}

function main() {
  const mode = resolveHealthMode(collectBuildEnv(process.env));
  const out = resolve(process.argv[2] ?? resolve(appRoot, "dist/health"));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, healthBody(mode));
  console.log(`wrote ${out} mode=${mode}`);
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main();
}
