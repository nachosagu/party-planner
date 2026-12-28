// Starts Vitest from the folder's real path. On Windows, VS Code can open the folder as "c:" instead of
// "C:", which makes Vitest load itself twice and fail with "failed to find the runner".
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { join } from "node:path";

const root = realpathSync.native(process.cwd());
const vitest = join(root, "node_modules/vitest/vitest.mjs");
const { status } = spawnSync(process.execPath, [vitest, "run", ...process.argv.slice(2)], { cwd: root, stdio: "inherit" });
process.exit(status ?? 1);
