export default defineNitroConfig({
  compatibilityDate: "2026-12-06",
  routeRules: {
    "/**": { isr: 60 },
  },
});
