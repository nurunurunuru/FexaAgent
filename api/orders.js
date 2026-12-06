import crypto from "node:crypto";
import { send, readBody } from "./_lib/http.js";
import { verifyRequest } from "./_lib/auth.js";
import { store, storeReady } from "./_lib/store.js";
import { PLANS } from "./_lib/plans.js";

const clean = (v, max = 200) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const GMAIL_RE = /^[a-z0-9](?:[a-z0-9._+-]*[a-z0-9])?@gmail\.com$/i;
const BD_MOBILE_RE = /^01[3-9]\d{8}$/; // exactly 11 digits
const TRX_RE = /^[A-Za-z0-9]{6,20}$/;
const METHODS = { bkash: "bKash", nagad: "Nagad", rocket: "Rocket" };

// "+8801712345678" / "8801712345678" / "01712-345678"  ->  "01712345678"
const normalizeBd = (v) => {
  const d = String(v ?? "").replace(/\D/g, "");
  return d.startsWith("880") && d.length === 13 ? `0${d.slice(3)}` : d;
};

const normalizeUrl = (v) => {
  if (!v) return "";
  const withProto = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withProto);
    if (!u.hostname.includes(".") || u.hostname.endsWith(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
};

const validate = (b) => {
  const errors = {};
  const type = b.type === "trial" ? "trial" : "paid";

  const plan = PLANS[clean(b.package, 20)];
  if (!plan) errors.package = "Invalid package.";

  const name = clean(b.name, 80);
  if (name.length < 2) errors.name = "Please enter your full name.";

  const email = clean(b.email, 120).toLowerCase();
  if (type === "trial") {
    if (!GMAIL_RE.test(email)) errors.email = "Enter a valid Gmail address (example@gmail.com).";
  } else if (!EMAIL_RE.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  const whatsapp = normalizeBd(clean(b.whatsapp, 20));
  if (!BD_MOBILE_RE.test(whatsapp)) errors.whatsapp = "Enter a valid 11-digit WhatsApp number (01XXXXXXXXX).";

  const rawSite = clean(b.website, 200);
  const website = normalizeUrl(rawSite);
  if (!rawSite) errors.website = "Website link is required.";
  else if (website === null) errors.website = "Enter a valid website link.";

  let paymentMethod = "";
  let senderNumber = "";
  let trxId = "";
  if (type === "paid") {
    paymentMethod = clean(b.paymentMethod, 10).toLowerCase();
    if (!METHODS[paymentMethod]) errors.paymentMethod = "Choose a payment method.";

    senderNumber = normalizeBd(clean(b.senderNumber, 20));
    if (!BD_MOBILE_RE.test(senderNumber)) errors.senderNumber = "Enter the 11-digit number you paid from (01XXXXXXXXX).";

    trxId = clean(b.trxId, 30).toUpperCase();
    if (!TRX_RE.test(trxId)) errors.trxId = "Transaction ID looks wrong (6–20 letters/numbers).";
  }

  return { errors, values: { type, plan, name, email, whatsapp, website: website || "", paymentMethod, senderNumber, trxId } };
};

const newId = (type) =>
  `${type === "trial" ? "TR" : "FX"}-${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

export default async function handler(req, res) {
  try {
    if (!storeReady()) return send(res, 500, { error: "Database is not configured." });

    /* ---------- public: submit an order / free-trial request ---------- */
    if (req.method === "POST") {
      const body = await readBody(req);
      if (body.company) return send(res, 200, { ok: true, id: "FX-OK" }); // honeypot: pretend success to bots

      const { errors, values } = validate(body);
      if (Object.keys(errors).length) return send(res, 400, { error: "Please fix the highlighted fields.", errors });

      const isTrial = values.type === "trial";
      const order = {
        id: newId(values.type),
        type: values.type,
        createdAt: new Date().toISOString(),
        status: "pending",
        package: values.plan.key,
        packageName: values.plan.name,
        leads: values.plan.leads,
        amount: isTrial ? 0 : values.plan.price,
        name: values.name,
        email: values.email,
        whatsapp: values.whatsapp,
        website: values.website,
        ...(isTrial ? {} : { paymentMethod: values.paymentMethod, senderNumber: values.senderNumber, trxId: values.trxId }),
      };

      // one free trial per Gmail / WhatsApp number
      if (isTrial) {
        const rows = await store.list();
        const used = rows.find((o) => o.type === "trial" && (o.email === order.email || o.whatsapp === order.whatsapp));
        if (used) {
          const errs = {};
          if (used.email === order.email) errs.email = "A free trial was already requested with this Gmail.";
          if (used.whatsapp === order.whatsapp) errs.whatsapp = "A free trial was already requested with this number.";
          return send(res, 409, { error: "You have already requested a free trial.", errors: errs });
        }
      }

      const result = await store.create(order);
      if (result.duplicate) {
        return send(res, 409, {
          error: "This Transaction ID has already been submitted.",
          errors: { trxId: "This Transaction ID was already used." },
        });
      }
      return send(res, 201, { ok: true, id: order.id, order });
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
