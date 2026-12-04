import { send, readBody } from "./_lib/http.js";
import { getAdminConfig, checkCredentials, createToken } from "./_lib/auth.js";

// naive per-instance brute-force brake
const fails = new Map();
const LIMIT = 8;
const WINDOW = 10 * 60 * 1000;

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });

  const cfg = getAdminConfig();
  if (!cfg) return send(res, 500, { error: "Admin is not configured. Set ADMIN_USERNAME and ADMIN_PASSWORD." });

  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "x").split(",")[0].trim();
  const now = Date.now();
  const rec = fails.get(ip);
  if (rec && rec.count >= LIMIT && now - rec.first < WINDOW) {
    return send(res, 429, { error: "Too many attempts. Try again in a few minutes." });
  }

  const { username = "", password = "" } = await readBody(req);
  if (!checkCredentials(cfg, String(username), String(password))) {
    const r = rec && now - rec.first < WINDOW ? rec : { count: 0, first: now };
    r.count += 1;
    fails.set(ip, r);
    return send(res, 401, { error: "Wrong username or password." });
  }

  fails.delete(ip);
  return send(res, 200, createToken(cfg));
}
