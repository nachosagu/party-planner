// Starts the development server against the hosted Supabase, with the values in .env.hosted.
// They win over .env.local, because Next.js never replaces variables that are already set.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

const FILE = ".env.hosted";
const REQUIRED = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"];

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (!existsSync(FILE)) fail(`${FILE} is missing. Copy .env.hosted.example to ${FILE} and fill it in. See README.md.`);

// Otherwise values already set in the terminal would win over the file.
for (const name of REQUIRED) delete process.env[name];
process.loadEnvFile(FILE);

const missing = REQUIRED.filter((name) => !process.env[name]);
if (missing.length > 0) fail(`Fill in ${missing.join(" and ")} in ${FILE}. See README.md.`);

console.warn(`\nWARNING: using the hosted Supabase at ${process.env.NEXT_PUBLIC_SUPABASE_URL}. Every change affects real data.\n`);

// Not port 3200: the browser tests use whatever app is running there.
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", "3300"], {
  stdio: "inherit",
  env: { ...process.env, SUPABASE_TARGET: "hosted" },
});
// Ctrl+C also reaches Next.js, so wait for it to finish.
process.on("SIGINT", () => {});
process.on("SIGTERM", () => next.kill("SIGTERM"));
next.on("exit", (code) => process.exit(code ?? 1));
