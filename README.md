# Minimal repro — nitrojs/nitro#5221

A client-supplied `__isr_route` query param rewrites the request path in the
Vercel ISR function (`.vercel/output/functions/__fallback.func`).

## Setup

```sh
npm install
npm run build   # nitro build --preset vercel
node repro.mjs   # serves __fallback.func on http://127.0.0.1:3000
```

Config is intentionally minimal: catch-all ISR (`routeRules: { "/**": { isr: 60 } }`)
and two routes, `echo` and `admin`.

## Cases

```sh
curl -s 'http://127.0.0.1:3000/echo'                       # {"route":"echo"}
curl -s 'http://127.0.0.1:3000/echo?__isr_route=/admin'    # {"route":"admin"}   <- bug (query carrier)
curl -s -H 'x-now-route-matches: __isr_route=/admin' \
     'http://127.0.0.1:3000/echo'                           # {"route":"admin"}   platform header carrier
```

The second call should render `/echo`; the routing param is only a platform
carrier (`x-now-route-matches`) and is not client input the function should
trust from the request URL.

## Verify

```sh
npm run verify
```

Builds the app, boots the emitted `__fallback.func` and asserts the three
cases above; exits non-zero if any of them changes.

## Preview checks

```sh
npm run check:preview -- https://<deployment>.vercel.app
```

Probes a deployed preview for the three platform questions: whether a
client-supplied `__isr_route` survives the rewrite, whether it leaks into the
`/echo` ISR cache key, and whether a client can set `x-now-route-matches`. If
the deployment is protected, set `VERCEL_AUTOMATION_BYPASS_SECRET`.

## Versions

- nitropack 2.14.0
- Node 22+ (verified on 26.13.1)
