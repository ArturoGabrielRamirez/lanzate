/**
 * Cold-load measurement of production builds, with Lighthouse-like mobile throttling.
 *
 * Used by the next-pipeline measurement step (agent-os/standards/next-pipeline.md) to compare a base
 * build and a branch build served with `next start` on different ports.
 *
 * Usage:
 *   PW_PATH=<repo>/node_modules/playwright node scripts/perf/measure-cold-loads.mjs \
 *     <auth-state.json> <runs> <out.json> base=http://localhost:3101 branch=http://localhost:3102
 *
 * - <auth-state.json>: storage state saved with `agent-browser state save` (only localhost cookies are
 *   used). Private routes load with it; public routes load in an empty context.
 * - ONLY=<regex> limits the routes; ROUTES='[{"path":"/es/x","auth":true}]' replaces the default list;
 *   STORE=<subdomain> sets the store used by the default list (default: optimization-store).
 *
 * Per route and target it reports the median of <runs> cold loads (cache disabled): script bytes
 * transferred, FCP, LCP, TBT (sum of long-task time over 50 ms after FCP, until 4 s after load) and
 * loadEventEnd.
 */
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const pw = process.env.PW_PATH ? pathToFileURL(`${process.env.PW_PATH}/index.mjs`).href : 'playwright';
const { chromium } = await import(pw);

const [stateFile, runsArg, outFile, ...targets] = process.argv.slice(2);
const RUNS = Number(runsArg || 3);
const STORE = process.env.STORE || 'optimization-store';
const DEFAULT_ROUTES = [
  { path: '/es/login', auth: false },
  { path: '/es/dashboard', auth: true },
  { path: `/es/stores/${STORE}/orders`, auth: true },
  { path: `/es/stores/${STORE}/products`, auth: true },
  { path: '/es/profile/account', auth: true },
];
const ROUTES = process.env.ROUTES ? JSON.parse(process.env.ROUTES) : DEFAULT_ROUTES;
// Lighthouse "Slow 4G" mobile: 150 ms RTT, 1.6 Mbps down, 750 Kbps up, 4x CPU slowdown
const NET = { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 };
const CPU = 4;

const OBSERVER = () => {
  window.__m = { lcp: 0, longTasks: [], fcp: 0 };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.lcp = e.renderTime || e.loadTime || e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.longTasks.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') window.__m.fcp = e.startTime; }).observe({ type: 'paint', buffered: true });
};

async function measureOnce(context, url) {
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.clearBrowserCache');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', NET);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await page.addInitScript(OBSERVER);
  const resp = await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForTimeout(4000); // let LCP and late long tasks settle
  const r = await page.evaluate(() => {
    const res = performance.getEntriesByType('resource');
    const size = (e) => e.transferSize || e.encodedBodySize || 0;
    const js = res.filter((e) => e.initiatorType === 'script' || /\.js(\?|$)/.test(e.name));
    const nav = performance.getEntriesByType('navigation')[0];
    const fcp = window.__m.fcp;
    const tbt = window.__m.longTasks.filter(([s]) => s >= fcp).reduce((a, [, d]) => a + Math.max(0, d - 50), 0);
    return {
      finalUrl: location.pathname,
      jsKB: js.reduce((a, e) => a + size(e), 0) / 1024,
      jsCount: js.length,
      totalKB: (res.reduce((a, e) => a + size(e), 0) + (nav ? size(nav) : 0)) / 1024,
      fcp,
      lcp: window.__m.lcp,
      tbt,
      domContentLoaded: nav ? nav.domContentLoadedEventEnd : 0,
      load: nav ? nav.loadEventEnd : 0,
    };
  });
  await page.close();
  return { status: resp ? resp.status() : 0, ...r };
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

(async () => {
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  state.cookies = state.cookies.filter((c) => c.domain === 'localhost');
  state.origins = (state.origins || []).filter((o) => o.origin.startsWith('http://localhost'));
  const browser = await chromium.launch({ headless: true });
  const authed = await browser.newContext({ storageState: state });
  const anon = await browser.newContext();
  const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
  const results = [];
  for (const route of ROUTES.filter((r) => !only || only.test(r.path))) {
    for (const t of targets) {
      const [label, base] = t.split('=');
      const runs = [];
      for (let i = 0; i < RUNS; i++) runs.push(await measureOnce(route.auth ? authed : anon, base + route.path));
      const keys = ['jsKB', 'jsCount', 'totalKB', 'fcp', 'lcp', 'tbt', 'domContentLoaded', 'load'];
      const med = Object.fromEntries(keys.map((k) => [k, median(runs.map((r) => r[k]))]));
      results.push({ route: route.path, label, finalUrl: runs[0].finalUrl, status: runs[0].status, runs: runs.length, ...med });
      console.log(
        `${label.padEnd(7)} ${route.path.padEnd(42)} -> ${runs[0].finalUrl.padEnd(40)} ` +
          `JS ${med.jsKB.toFixed(0).padStart(5)} KB (${med.jsCount}) | FCP ${med.fcp.toFixed(0).padStart(5)} | ` +
          `LCP ${med.lcp.toFixed(0).padStart(5)} | TBT ${med.tbt.toFixed(0).padStart(5)} | load ${med.load.toFixed(0).padStart(6)} ms`
      );
    }
  }
  fs.writeFileSync(outFile, JSON.stringify(results, null, 1));
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
