import assert from "node:assert/strict";
import http from "node:http";
import handler from "./.vercel/output/functions/__fallback.func/index.mjs";

const server = http.createServer((req, res) => handler(req, res));
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;

const cases = [
  ["baseline", "/echo", {}, { route: "echo" }],
  // The bug: this value is client input, but it still selects the route.
  ["query carrier", "/echo?__isr_route=/admin", {}, { route: "admin" }],
  ["header carrier", "/echo", { "x-now-route-matches": "__isr_route=/admin" }, { route: "admin" }],
];

let failed = 0;
for (const [name, path, headers, expected] of cases) {
  try {
    const res = await fetch(base + path, { headers, redirect: "manual" });
    const body = await res.json();
    assert.equal(res.status, 200, `${name}: expected 200, got ${res.status}`);
    assert.deepEqual(body, expected, `${name}: expected ${JSON.stringify(expected)}`);
    console.log(`ok   ${name}: ${JSON.stringify(body)}`);
  } catch (error) {
    failed++;
    console.error(`FAIL ${name}: ${error.message}`);
  }
}

await new Promise((resolve) => server.close(resolve));
if (failed > 0) {
  console.error(`\n${failed} of ${cases.length} cases failed.`);
  process.exitCode = 1;
} else {
  console.log(`\nAll ${cases.length} cases behaved as documented.`);
}
