import crypto from "node:crypto";
import { send, readBody } from "./_lib/http.js";
import { verifyRequest } from "./_lib/auth.js";
import { store, storeReady } from "./_lib/store.js";
import { PLANS } from "./_lib/plans.js";

const clean = (v, max = 200) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BD_MOBILE_RE = /^(?:\+?88)?01[3-9]\d{8}$/;
const TRX_RE = /^[A-Za-z0-9]{6,20}$/;

const normalizeUrl = (v) => {
  if (!v) return "";
  const withProto = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withProto);
    if (!u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
};

const validate = (b) => {
  const errors = {};
  const plan = PLANS[clean(b.package, 20)];
  if (!plan) errors.package = "Invalid package.";

  const name = clean(b.name, 80);
  if (name.length < 2) errors.name = "Please enter your full name.";

  const email = clean(b.email, 120).toLowerCase();
  if (!EMAIL_RE.test(email)) errors.email = "Enter a valid email address.";

  const whatsapp = clean(b.whatsapp, 20).replace(/[\s-]/g, "");
  if (!/^\+?\d{8,15}$/.test(whatsapp)) errors.whatsapp = "Enter a valid WhatsApp number.";

  const rawSite = clean(b.website, 200);
  const website = normalizeUrl(rawSite);
  if (rawSite && website === null) errors.website = "Enter a valid website link.";

  const senderNumber = clean(b.senderNumber, 20).replace(/[\s-]/g, "");
  if (!BD_MOBILE_RE.test(senderNumber)) errors.senderNumber = "Enter the bKash number you paid from (01XXXXXXXXX).";

  const trxId = clean(b.trxId, 30).toUpperCase();
  if (!TRX_RE.test(trxId)) errors.trxId = "Transaction ID looks wrong (6–20 letters/numbers).";

  return { errors, values: { plan, name, email, whatsapp, website: website || "", senderNumber, trxId } };
};

const newId = () => `FX-${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

export default async function handler(req, res) {
  try {
    if (!storeReady()) {
      return send(res, 500, { error: "Database is not configured (Upstash Redis env vars missing)." });
    }

    /* ---------- public: submit an order ---------- */
    if (req.method === "POST") {
      const body = await readBody(req);
      if (body.company) return send(res, 200, { ok: true, id: "FX-OK" }); // honeypot: pretend success to bots

      const { errors, values } = validate(body);
      if (Object.keys(errors).length) return send(res, 400, { error: "Please fix the highlighted fields.", errors });

      const order = {
        id: newId(),
        createdAt: new Date().toISOString(),
        status: "pending",
        package: values.plan.key,
        packageName: values.plan.name,
        leads: values.plan.leads,
        amount: values.plan.price,
        name: values.name,
        email: values.email,
        whatsapp: values.whatsapp,
        website: values.website,
        senderNumber: values.senderNumber,
        trxId: values.trxId,
      };

      const result = await store.create(order);
      if (result.duplicate) {
        return send(res, 409, {
          error: "This Transaction ID has already been submitted.",
          errors: { trxId: "This Transaction ID was already used." },
        });
      }
      return send(res, 201, { ok: true, id: order.id });
    }

    /* ---------- everything below is superadmin only ---------- */
    if (!verifyRequest(req)) return send(res, 401, { error: "Unauthorized" });

    if (req.method === "GET") {
      const rows = await store.list();
      rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      return send(res, 200, { orders: rows });
    }

    if (req.method === "PATCH") {
      const { id, status } = await readBody(req);
      if (!["pending", "approved", "rejected"].includes(status)) return send(res, 400, { error: "Invalid status" });
      const next = await store.update(String(id), { status, statusUpdatedAt: new Date().toISOString() });
      return next ? send(res, 200, { order: next }) : send(res, 404, { error: "Order not found" });
    }

    if (req.method === "DELETE") {
      const { id } = await readBody(req);
      const ok = await store.remove(String(id));
      return ok ? send(res, 200, { ok: true }) : send(res, 404, { error: "Order not found" });
    }

    return send(res, 405, { error: "Method not allowed" });
  } catch (err) {
    console.error(err);
    return send(res, 500, { error: "Server error. Please try again." });
  }
}
