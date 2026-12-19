import { cpSync, existsSync, rmSync } from "node:fs";
import { execSync } from "node:child_process";

const portalProject = "rushing-meteor-mg7zgju";
const gameProject = "speedy-summit-xs4ew2y";
const portalProjectId = "prj_JYnXVJD8Ol6CzsTBEApxUXEhsulx";
const gameProjectId = "prj_cLUFm0cTjqVPmNnUfI5Y2AzCjvZz";

function selectedApp() {
  const forced = process.env.POPIT_VERCEL_APP;
  if (forced === "portal" || forced === "pop-it") return forced;

  const hints = [
    process.env.VERCEL_PROJECT_NAME,
    process.env.VERCEL_PROJECT_ID,
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]
    .filter(Boolean)
    .join(" ");

  if (hints.includes(gameProject) || hints.includes(gameProjectId)) return "pop-it";
  if (hints.includes(portalProject) || hints.includes(portalProjectId)) return "portal";

  throw new Error(
    "Neviem, ktorý Vercel projekt sa stavia. Nastav POPIT_VERCEL_APP na portal alebo pop-it.",
  );
}

const app = selectedApp();
const workspace = app === "portal" ? "@games/portal" : "@games/pop-it";
const source = app === "portal" ? "apps/portal/dist" : "apps/pop-it/dist";

execSync(`npm run build -w ${workspace}`, { stdio: "inherit" });

if (!existsSync(`${source}/index.html`)) {
  throw new Error(`Chýba build ${source}/index.html`);
}

rmSync("dist", { recursive: true, force: true });
cpSync(source, "dist", { recursive: true });
console.log(`Vercel output: ${app} -> dist`);
