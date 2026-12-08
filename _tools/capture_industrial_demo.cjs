/* Capture an already bootstrapped and licensed industrial asset sandbox. */
"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const ffmpeg = promisify(execFile);

const frontend = "http://127.0.0.1:19880";
const backend = "http://127.0.0.1:19881";

async function capture() {
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright-core");
  const config = JSON.parse(await fs.readFile(process.argv[2], "utf8"));
  const output = path.resolve(process.argv[3]);
  const root = path.resolve(__dirname, "..");
  if (output === root || output.startsWith(root + path.sep)) throw new Error("Output must stay outside the website repository.");
  if (!config.version || !config.routes?.length || !process.env.LIGNOX_DEMO_LOGIN || !process.env.LIGNOX_DEMO_PASSWORD) {
    throw new Error("Use a private plan containing version and routes plus demo login credentials.");
  }
  const health = await fetch(backend + "/health/ready");
  if (!health.ok || (await health.json()).status !== "ready") throw new Error("Demo application is not ready.");
  const login = await fetch(backend + "/auth/login", {method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({username:process.env.LIGNOX_DEMO_LOGIN,password:process.env.LIGNOX_DEMO_PASSWORD})});
  const identity = await login.json();
  if (!login.ok || typeof identity.token !== "string") throw new Error("Demo account was not authenticated.");
  const license = await fetch(backend + "/api/license", {headers:{Authorization:"Bearer "+identity.token}});
  const entitlement = await license.json();
  if (!license.ok || entitlement.status !== "active" || entitlement.factory_id !== "website-asset-demo") {
    throw new Error("The isolated asset-demo installation needs its own active license.");
  }
  await fs.mkdir(output,{recursive:true});
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
  const assets = [];
  const skipped = [];
  try {
    for (const [width,height] of [[1920,1080],[2560,1440]]) {
      const ctx = await browser.newContext({viewport:{width,height},deviceScaleFactor:1,reducedMotion:"reduce"});
      await ctx.route("**/*",route => {
        const url = new URL(route.request().url());
        return [frontend,backend].includes(url.origin) || url.protocol === "data:" || url.protocol === "blob:"
          ? route.continue() : route.abort();
      });
      await ctx.addInitScript(token => localStorage.setItem("lignox_token",token),identity.token);
      const page = await ctx.newPage();
      for (const target of config.routes) {
        if (!/^[a-z0-9][a-z0-9-]*$/.test(target.id) || !/^\/(?!\/)/.test(target.route) || !target.visibleText) {
          throw new Error("Each shot requires an ID, a loopback route and a nonempty verified demo marker.");
        }
        if (target.containsModel && target.publicationApproved !== true) { skipped.push({id:target.id,reason:"model_rights"}); continue; }
        try {
          const response = await page.goto(frontend+target.route,{waitUntil:"domcontentloaded"});
          if (!response.ok() || page.url().includes("/login")) throw new Error("unavailable");
          await page.getByText(target.visibleText,{exact:false}).first().waitFor({timeout:10000});
          await page.evaluate(() => document.fonts.ready);
          const base = target.id+"-"+width+"x"+height;
          const original = base+".png";
          const optimized = base+".webp";
          await page.screenshot({path:path.join(output,original),animations:"disabled"});
          await ffmpeg(process.env.FFMPEG_PATH || "ffmpeg",["-nostdin","-v","error","-n","-i",path.join(output,original),"-frames:v","1","-c:v","libwebp","-quality","88",path.join(output,optimized)]);
          assets.push({original,optimized,source:target.route,version:config.version,width,height,use:target.use || [],
            publicReview:"pending"});
        } catch { skipped.push({id:target.id,width,reason:"view_not_verified"}); }
      }
      await ctx.close();
    }
  } finally { await browser.close(); }
  await fs.writeFile(path.join(output,"manifest.json"),JSON.stringify({assets,skipped},null,2)+"\n");
  if (new Set(assets.filter(row => row.width === 1920 && assets.some(other => other.width === 2560 && other.source === row.source)).map(row => row.source)).size < 30) throw new Error("Fewer than 30 distinct routes were verified at both resolutions.");
}
capture().catch(error=>{console.error(error.message);process.exitCode=1;});
