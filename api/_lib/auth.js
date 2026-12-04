import crypto from "node:crypto";

const isProd = !!process.env.VERCEL || process.env.NODE_ENV === "production";
const TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export const getAdminConfig = () => {
  const username = process.env.ADMIN_USERNAME || (isProd ? "" : "admin");
  const password = process.env.ADMIN_PASSWORD || (isProd ? "" : "admin123");
  if (!username || !password) return null;
  const secret = process.env.ADMIN_SECRET || crypto.createHash("sha256").update(`fexa|${username}|${password}`).digest("hex");
  return { username, password, secret };
};

const b64 = (buf) => Buffer.from(buf).toString("base64url");
const sign = (data, secret) => crypto.createHmac("sha256", secret).update(data).digest("base64url");

const safeEqual = (a, b) => {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
};

export const checkCredentials = (cfg, username, password) =>
  safeEqual(username, cfg.username) & safeEqual(password, cfg.password) ? true : false;

export const createToken = (cfg) => {
  const payload = b64(JSON.stringify({ u: cfg.username, exp: Date.now() + TTL_MS }));
  return { token: `${payload}.${sign(payload, cfg.secret)}`, expiresAt: Date.now() + TTL_MS };
};

export const verifyRequest = (req) => {
  const cfg = getAdminConfig();
  if (!cfg) return false;
  const header = req.headers["authorization"] || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  if (!safeEqual(sig, sign(payload, cfg.secret))) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof data.exp === "number" && data.exp > Date.now();
  } catch {
    return false;
  }
};
