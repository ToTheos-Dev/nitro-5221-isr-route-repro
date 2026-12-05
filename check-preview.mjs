import process from "node:process";

const url = process.argv[2] || process.env.PREVIEW_URL;
if (!url) {
  console.error("usage: npm run check:preview -- https://<deployment>.vercel.app");
  process.exit(2);
}

const base = url.replace(/\/+$/, "");
const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

const get = async (path, headers = {}) => {
  const res = await fetch(base + path, {
    headers: {
      ...(bypass ? { "x-vercel-protection-bypass": bypass } : {}),
      ...headers,
    },
    redirect: "manual",
  });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text.replace(/\s+/g, " ").slice(0, 100);
  }
  return {
    status: res.status,
    body,
    route: body?.route,
    cache: res.headers.get("x-vercel-cache"),
    age: res.headers.get("age"),
  };
};

const line = (label, r) => {
  const cache = r.cache ? `cache=${r.cache}${r.age ? ` age=${r.age}` : ""}` : "cache=none";
  console.log(`${label}\n  -> ${r.status} ${JSON.stringify(r.body)} (${cache})`);
};

console.log(`preview: ${base}${bypass ? " (protection bypass header enabled)" : ""}`);

console.log("\n# query carrier: does a client value survive the rewrite?");
const plain1 = await get("/echo");
line("GET /echo", plain1);
const crafted = await get("/echo?__isr_route=/admin");
line("GET /echo?__isr_route=/admin", crafted);
const plain2 = await get("/echo");
line("GET /echo (after the crafted request)", plain2);

console.log("\n# ISR cache key: did the crafted render land under /echo?");
const sawCache = Boolean(plain1.cache || crafted.cache || plain2.cache);
if (plain2.route === "admin") {
  console.log("  -> /echo now serves the crafted route: the cache key ignores __isr_route");
} else if (crafted.cache === "HIT" && crafted.route === "echo") {
  console.log("  -> the crafted request read /echo's cache entry: keys collide");
} else if (!sawCache) {
  console.log("  -> no x-vercel-cache headers (local run or cache disabled) — rerun on Vercel");
} else if (crafted.route === "admin" && plain2.route === "echo") {
  console.log("  -> /echo stayed correct: __isr_route does not leak into its cache key");
} else {
  console.log("  -> inconclusive from cache headers; see the raw lines above");
}

console.log("\n# header carrier: can a client set x-now-route-matches?");
const headerRes = await get("/admin", { "x-now-route-matches": "__isr_route=/echo" });
line("GET /admin + x-now-route-matches: __isr_route=/echo", headerRes);

console.log("\n# summary");
console.log(
  `  query carrier: ${
    crafted.route === "admin"
      ? "SURVIVES (client value reaches the render)"
      : crafted.cache === "HIT"
        ? "INCONCLUSIVE (crafted request served from the ISR cache)"
        : "IGNORED"
  }`
);
console.log(
  `  header carrier: ${
    headerRes.route === "echo"
      ? "ACCEPTED (client header selected the route)"
      : headerRes.route === "admin"
        ? "IGNORED or overridden by the platform"
        : "inconclusive"
  }`
);

if ([plain1, crafted, plain2, headerRes].some((r) => r.status === 401 || r.status === 403)) {
  console.log(
    "\nnote: 401/403 responses usually mean deployment protection; set VERCEL_AUTOMATION_BYPASS_SECRET."
  );
}
