export default defineNitroConfig({
  routeRules: {
    "/**": { isr: 60 },
  },
});
