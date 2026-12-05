import http from "node:http";
import handler from "./.vercel/output/functions/__fallback.func/index.mjs";

const port = Number(process.env.PORT ?? 3000);
http.createServer((req, res) => handler(req, res)).listen(port, "127.0.0.1", () => {
  console.log(`ISR function on http://127.0.0.1:${port}`);
});
