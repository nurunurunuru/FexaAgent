import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Check,
  Globe,
  Hash,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { PAYMENT } from "../../config/payment";
import "./packages.css";

const EMPTY = {
  name: "",
  email: "",
  whatsapp: "",
  website: "",
  senderNumber: "",
  trxId: "",
  company: "", // honeypot — must stay empty
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BD_MOBILE_RE = /^(?:\+?88)?01[3-9]\d{8}$/;

const validate = (v) => {
  const e = {};
  if (v.name.trim().length < 2) e.name = "Please enter your full name.";
  if (!EMAIL_RE.test(v.email.trim())) e.email = "Enter a valid email address.";
  if (!/^\+?\d{8,15}$/.test(v.whatsapp.replace(/[\s-]/g, ""))) e.whatsapp = "Enter a valid WhatsApp number.";
  if (v.website.trim() && !/^(https?:\/\/)?[^\s/]+\.[^\s/]{2,}.*$/i.test(v.website.trim()))
    e.website = "Enter a valid website link.";
  if (!BD_MOBILE_RE.test(v.senderNumber.replace(/[\s-]/g, "")))
    e.senderNumber = "Enter the bKash number you paid from (01XXXXXXXXX).";
  if (!/^[A-Za-z0-9]{6,20}$/.test(v.trxId.trim())) e.trxId = "Transaction ID looks wrong (6–20 letters/numbers).";
  return e;
};

const Field = ({ icon: Icon, label, hint, error, optional, children }) => (
  <label className={`fx-field ${error ? "has-error" : ""}`}>
    <span className="fx-label">
      {label}
      {optional && <em>optional</em>}
    </span>
    <span className="fx-input-wrap">
      <Icon size={16} className="fx-input-icon" />
      {children}
    </span>
    {error ? <span className="fx-error">{error}</span> : hint ? <span className="fx-hint">{hint}</span> : null}
  </label>
);

const PackageOrderModal = ({ plan, onClose }) => {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [done, setDone] = useState(null); // { id }
  const [copied, setCopied] = useState("");
  const firstRef = useRef(null);

  const priceLabel = useMemo(() => `৳${plan.price.toLocaleString("en-US")}`, [plan.price]);

  // lock scroll, ESC to close, focus first field
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && !submitting && onClose();
    window.addEventListener("keydown", onKey);
    const t = setTimeout(() => firstRef.current?.focus(), 120);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
  }, [onClose, submitting]);

  const set = (k) => (e) => {
    setValues((s) => ({ ...s, [k]: e.target.value }));
    if (errors[k]) setErrors((s) => ({ ...s, [k]: undefined }));
  };

  const copy = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(key);
    setTimeout(() => setCopied(""), 1600);
  };

  const submit = async (e) => {
    e.preventDefault();
    setServerError("");
    const errs = validate(values);
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.querySelector(".fx-field.has-error input")?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, package: plan.key }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.errors) setErrors(data.errors);
        setServerError(data.error || "Something went wrong. Please try again.");
      } else {
        setDone({ id: data.id });
      }
    } catch {
      setServerError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const modal = (
    <div className="fx-overlay" onMouseDown={(e) => e.target === e.currentTarget && !submitting && onClose()}>
      <div className="fx-modal" role="dialog" aria-modal="true" aria-label={`${plan.name} package order`}>
        <button className="fx-close" onClick={onClose} aria-label="Close" disabled={submitting}>
          <X size={18} />
        </button>

        {done ? (
          <div className="fx-success">
            <div className="fx-success-ring">
              <CheckCircle2 size={44} />
            </div>
            <h3>Payment submitted!</h3>
            <p>
              Thank you, <b>{values.name.split(" ")[0]}</b>. We received your <b>{plan.name}</b> package request and
              will verify your bKash payment shortly. We'll contact you on WhatsApp once it's confirmed.
            </p>
            <div className="fx-ticket">
              <span>Your order ID</span>
              <strong>{done.id}</strong>
              <button type="button" onClick={() => copy(done.id, "id")}>
                {copied === "id" ? <Check size={14} /> : <Copy size={14} />}
                {copied === "id" ? "Copied" : "Copy"}
              </button>
            </div>
            <button className="fx-submit" onClick={onClose}>
              Done
            </button>
          </div>
        ) : (
          <>
            <header className="fx-header">
              <span className="fx-chip">
                <ShieldCheck size={13} /> Secure order form
              </span>
              <h3>Get {plan.name} Package</h3>
              <p>Fill in your details, pay with bKash, and submit. That's it.</p>

              <div className="fx-summary">
                <div>
                  <small>Package</small>
                  <b>{plan.name}</b>
                </div>
                <div>
                  <small>Leads</small>
                  <b>{plan.leads.toLocaleString("en-US")}</b>
                </div>
                <div className="fx-summary-total">
                  <small>Total</small>
                  <b>{priceLabel}</b>
                </div>
              </div>
            </header>

            <form className="fx-form" onSubmit={submit} noValidate>
              <div className="fx-section-title">
                <span>1</span> Your details
              </div>

              <div className="fx-grid">
                <Field icon={User} label="Full name" error={errors.name}>
                  <input ref={firstRef} value={values.name} onChange={set("name")} placeholder="Your name" autoComplete="name" />
                </Field>
                <Field icon={Mail} label="Email" error={errors.email}>
                  <input type="email" value={values.email} onChange={set("email")} placeholder="you@company.com" autoComplete="email" />
                </Field>
                <Field icon={MessageCircle} label="WhatsApp number" error={errors.whatsapp}>
                  <input type="tel" value={values.whatsapp} onChange={set("whatsapp")} placeholder="01XXXXXXXXX" autoComplete="tel" />
                </Field>
                <Field icon={Globe} label="Website link" optional error={errors.website}>
                  <input value={values.website} onChange={set("website")} placeholder="https://yourwebsite.com" autoComplete="url" />
                </Field>
              </div>

              <div className="fx-section-title">
                <span>2</span> Pay with bKash
              </div>

              <div className="fx-pay">
                <div className="fx-pay-top">
                  <div className="fx-bkash-logo">bKash</div>
                  <div>
                    <small>{PAYMENT.method} · {PAYMENT.accountType} number</small>
                    <strong>{PAYMENT.bkashNumber}</strong>
                  </div>
                  <button type="button" className="fx-copy" onClick={() => copy(PAYMENT.bkashNumber, "num")}>
                    {copied === "num" ? <Check size={14} /> : <Copy size={14} />}
                    {copied === "num" ? "Copied" : "Copy"}
                  </button>
                </div>
                <div className="fx-pay-amount">
                  <span>Amount to send</span>
                  <b>{priceLabel}</b>
                </div>
                <ol className="fx-steps">
                  <li>Open your bKash app and choose <b>{PAYMENT.method}</b>.</li>
                  <li>Send <b>{priceLabel}</b> to <b>{PAYMENT.bkashNumber}</b>.</li>
                  <li>Copy the <b>Transaction ID</b> from the confirmation and enter it below.</li>
                </ol>
              </div>

              <div className="fx-grid">
                <Field
                  icon={Phone}
                  label="Paid from your number"
                  hint="The bKash number you sent the money from"
                  error={errors.senderNumber}
                >
                  <input type="tel" value={values.senderNumber} onChange={set("senderNumber")} placeholder="01XXXXXXXXX" />
                </Field>
                <Field icon={Hash} label="Transaction ID" hint="Example: 9K7A1B2C3D" error={errors.trxId}>
                  <input value={values.trxId} onChange={set("trxId")} placeholder="TrxID" style={{ textTransform: "uppercase" }} autoCapitalize="characters" />
                </Field>
              </div>

              {/* honeypot (hidden from humans) */}
              <input
                className="fx-hp"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={values.company}
                onChange={set("company")}
                name="company"
              />

              {serverError && (
                <div className="fx-alert">
                  <AlertCircle size={16} /> {serverError}
                </div>
              )}

              <button type="submit" className="fx-submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 size={18} className="fx-spin" /> Submitting…
                  </>
                ) : (
                  <>Submit payment · {priceLabel}</>
                )}
              </button>
              <p className="fx-foot">Your details are only used to verify your payment and deliver your leads.</p>
            </form>
          </>
        )}
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};

export default PackageOrderModal;
