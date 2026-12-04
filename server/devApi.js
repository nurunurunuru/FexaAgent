// Vite plugin: serves /api/* during `npm run dev` using the same handlers Vercel runs in production.
export default function devApi() {
  return {
    name: "fexa-dev-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url, "http://localhost");
        const m = url.pathname.match(/^\/api\/([a-z0-9-]+)\/?$/i);
        if (!m) return next();
        try {
          const mod = await server.ssrLoadModule(`/api/${m[1]}.js`);
          await mod.default(req, res);
        } catch (e) {
          console.error(e);
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Dev API error: " + e.message }));
        }
      });
    },
  };
}
