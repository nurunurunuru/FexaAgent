// Production server: serves the built site (dist/) + the /api handlers.
//   npm run build && npm start
import loadEnv from "./loadEnv.js";
loadEnv(); // read .env before the API modules load

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const PORT = Number(process.env.PORT) || 3000;

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".gif": "image/gif", ".ico": "image/x-icon", ".mp3": "audio/mpeg", ".wav": "audio/wav",
  ".mp4": "video/mp4", ".webm": "video/webm", ".woff": "font/woff", ".woff2": "font/woff2", ".txt": "text/plain",
};

const { default: ordersHandler } = await import("../api/orders.js");
const { default: loginHandler } = await import("../api/admin-login.js");
const { getAdminConfig } = await import("../api/_lib/auth.js");
const API = { orders: ordersHandler, "admin-login": loginHandler };

const serveFile = (req, res, file) => {
  const stat = fs.statSync(file);
  const ext = path.extname(file).toLowerCase();
  const headers = {
    "Content-Type": TYPES[ext] || "application/octet-stream",
    "Cache-Control": file.includes(`${path.sep}assets${path.sep}`) ? "public, max-age=31536000, immutable" : "no-cache",
  };
  // range support (audio/video seeking)
  const range = req.headers.range;
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    const start = m && m[1] ? parseInt(m[1], 10) : 0;
    const end = m && m[2] ? parseInt(m[2], 10) : stat.size - 1;
    res.writeHead(206, { ...headers, "Content-Range": `bytes ${start}-${end}/${stat.size}`, "Accept-Ranges": "bytes", "Content-Length": end - start + 1 });
    return fs.createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { ...headers, "Accept-Ranges": "bytes", "Content-Length": stat.size });
  fs.createReadStream(file).pipe(res);
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const pathname = decodeURIComponent(url.pathname);

    const m = pathname.match(/^\/api\/([a-z0-9-]+)\/?$/i);
    if (m) {
      const h = API[m[1]];
      if (!h) { res.statusCode = 404; return res.end("Not found"); }
      return await h(req, res);
    }

    const file = path.join(dist, pathname);
    if (file.startsWith(dist) && fs.existsSync(file) && fs.statSync(file).isFile()) return serveFile(req, res, file);

    // SPA fallback (/ai-voice, /superadmin, ...)
    return serveFile(req, res, path.join(dist, "index.html"));
  } catch (e) {
    console.error(e);
    res.statusCode = 500;
    res.end("Server error");
  }
});

server.listen(PORT, () => {
  console.log(`Fexa Agent running on http://localhost:${PORT}`);
  if (!getAdminConfig()) console.warn("⚠  ADMIN_USERNAME / ADMIN_PASSWORD not set — /superadmin login will not work.");
});
