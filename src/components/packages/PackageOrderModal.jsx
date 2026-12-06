import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  Check,
  Copy,
  Download,
  Gift,
  Globe,
  Hash,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  QrCode,
  ShieldCheck,
  TriangleAlert,
  User,
  X,
} from "lucide-react";
import { PAYMENT_ACCOUNT, PAYMENT_METHODS, methodByKey } from "../../config/payment";
import { downloadInvoice } from "./invoice";
import "./packages.css";

const EMPTY = {
  name: "",
  email: "",
  whatsapp: "",
  website: "",
  method: "bkash",
  senderNumber: "",
  trxId: "",
  company: "", // honeypot — must stay empty
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const GMAIL_RE = /^[a-z0-9](?:[a-z0-9._+-]*[a-z0-9])?@gmail\.com$/i;
const BD_MOBILE_RE = /^01[3-9]\d{8}$/;
const SITE_RE = /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?([/?#].*)?$/i;

const validate = (v, trial) => {
  const e = {};
  if (v.name.trim().length < 2) e.name = "Please enter your full name.";
  if (trial) {
    if (!GMAIL_RE.test(v.email.trim())) e.email = "Enter a valid Gmail address (example@gmail.com).";
  } else if (!EMAIL_RE.test(v.email.trim())) e.email = "Enter a valid email address.";
  if (!BD_MOBILE_RE.test(v.whatsapp)) e.whatsapp = "Enter a valid 11-digit WhatsApp number.";
  if (!v.website.trim()) e.website = "Website link is required.";
  else if (!SITE_RE.test(v.website.trim())) e.website = "Enter a valid website link.";
  if (!trial) {
    if (!BD_MOBILE_RE.test(v.senderNumber)) e.senderNumber = "Enter the 11-digit number you paid from.";
    if (!/^[A-Za-z0-9]{6,20}$/.test(v.trxId.trim())) e.trxId = "Transaction ID looks wrong (6–20 letters/numbers).";
  }
  return e;
};

const digits = (s) => s.replace(/\D/g, "").slice(0, 11);

/* ---------- small UI pieces ---------- */
const Field = ({ icon: Icon, label, hint, error, tag, prefix, children }) => (
  <label className={`fx-field ${error ? "has-error" : ""}`}>
    <span className="fx-label">
      {label}
      {tag && <em>{tag}</em>}
    </span>
    <span className={`fx-input-wrap ${prefix ? "has-prefix" : ""}`}>
      <Icon size={16} className="fx-input-icon" />
      {prefix && <b className="fx-prefix">{prefix}</b>}
      {children}
    </span>
    {error ? <span className="fx-error">{error}</span> : hint ? <span className="fx-hint">{hint}</span> : null}
  </label>
);

// official logo if the file exists in /public/images/payments, otherwise a brand-coloured badge
const PayLogo = ({ m, h = 30 }) => {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <span className="fx-logo-fallback" style={{ "--mc": m.color, width: h, height: h }}>
      {m.name.slice(0, 1)}
    </span>
  ) : (
    <img className="fx-logo-img" src={m.logo} alt={m.name} style={{ height: h, width: "auto" }} onError={() => setFailed(true)} draggable="false" />
  );
};

const Row = ({ label, children }) => (
  <div className="fx-rv-row">
    <span>{label}</span>
    <b>{children}</b>
  </div>
);

/* ---------- main ---------- */
const PackageOrderModal = ({ plan, mode = "paid", onClose }) => {
  const trial = mode === "trial";
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [step, setStep] = useState("form"); // form | review | done
  const [agree, setAgree] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [done, setDone] = useState(null); // order
  const [copied, setCopied] = useState("");
  const [qrOk, setQrOk] = useState({});
  const [showQr, setShowQr] = useState(false);
  const [invoiceBusy, setInvoiceBusy] = useState(false);
  const firstRef = useRef(null);
  const topRef = useRef(null);

  const method = methodByKey(values.method);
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

  // find out which QR images exist
  useEffect(() => {
    if (trial) return;
    PAYMENT_METHODS.forEach((m) => {
      const img = new Image();
      img.onload = () => setQrOk((s) => ({ ...s, [m.key]: true }));
      img.src = m.qr;
    });
  }, [trial]);

  useEffect(() => {
    topRef.current?.scrollIntoView({ block: "start" });
  }, [step]);

  const set = (k, fmt) => (e) => {
    const val = fmt ? fmt(e.target.value) : e.target.value;
    setValues((s) => ({ ...s, [k]: val }));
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

  const goReview = (e) => {
    e.preventDefault();
    setServerError("");
    const errs = validate(values, trial);
    setErrors(errs);
    if (Object.keys(errs).length) {
      setTimeout(() => document.querySelector(".fx-field.has-error input")?.focus(), 30);
      return;
    }
    setAgree(false);
    setStep("review");
  };

  const submit = async () => {
    if (!agree) return;
    setServerError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: trial ? "trial" : "paid",
          package: plan.key,
          name: values.name,
          email: values.email,
          whatsapp: values.whatsapp,
          website: values.website,
          paymentMethod: trial ? undefined : values.method,
          senderNumber: trial ? undefined : values.senderNumber,
          trxId: trial ? undefined : values.trxId,
          company: values.company,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.errors) setErrors(data.errors);
        setServerError(data.error || "Something went wrong. Please try again.");
        setStep("form");
      } else {
        setDone(data.order || { id: data.id });
        setStep("done");
      }
    } catch {
      setServerError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const getInvoice = async () => {
    setInvoiceBusy(true);
    try {
      await downloadInvoice(done);
    } finally {
      setInvoiceBusy(false);
    }
  };

  const title = trial ? `Free Trial · ${plan.name}` : `Get ${plan.name} Package`;

  const modal = (
    <div className="fx-overlay" onMouseDown={(e) => e.target === e.currentTarget && !submitting && onClose()}>
      <div className="fx-modal" role="dialog" aria-modal="true" aria-label={title}>
        <span ref={topRef} />
        <button className="fx-close" onClick={onClose} aria-label="Close" disabled={submitting}>
          <X size={18} />
        </button>

        {/* ================= SUCCESS ================= */}
        {step === "done" && done && (
          <div className="fx-success">
            <div className="fx-success-ring">
              <CheckCircle2 size={44} />
            </div>
            <h3>{trial ? "Free trial requested!" : "Payment submitted!"}</h3>
            <p>
              Thank you, <b>{values.name.split(" ")[0]}</b>.{" "}
              {trial ? (
                <>
                  We received your <b>{plan.name}</b> free trial request. Our team will review it and contact you on
                  WhatsApp to activate your agent.
                </>
              ) : (
                <>
                  We received your <b>{plan.name}</b> package request and will verify your {method.name} payment shortly.
                  We'll contact you on WhatsApp once it's confirmed.
                </>
              )}
            </p>

            <div className="fx-ticket">
              <span>{trial ? "Request ID" : "Your order ID"}</span>
              <strong>{done.id}</strong>
              <button type="button" onClick={() => copy(done.id, "id")}>
                {copied === "id" ? <Check size={14} /> : <Copy size={14} />}
                {copied === "id" ? "Copied" : "Copy"}
              </button>
            </div>

            {!trial && (
              <button type="button" className="fx-invoice" onClick={getInvoice} disabled={invoiceBusy || !done.createdAt}>
                {invoiceBusy ? <Loader2 size={18} className="fx-spin" /> : <Download size={18} />}
                {invoiceBusy ? "Preparing invoice…" : "Download Invoice"}
              </button>
            )}
            <button className="fx-submit fx-submit-sm" onClick={onClose}>
              Done
            </button>
          </div>
        )}

        {/* ================= HEADER (form + review) ================= */}
        {step !== "done" && (
          <header className="fx-header">
            <span className="fx-chip">
              {trial ? <Gift size={13} /> : <ShieldCheck size={13} />}
              {trial ? "Free trial · No payment needed" : "Secure order form"}
            </span>
            <h3>{trial ? `Try ${plan.name} for Free` : `Get ${plan.name} Package`}</h3>
            <p>
              {step === "review"
                ? "Check everything below. Confirm when it's all correct."
                : trial
                ? "Fill in your real details to start your free trial."
                : "Fill in your details, pay, and submit. That's it."}
            </p>

            <div className="fx-summary">
              <div>
                <small>Package</small>
                <b>{plan.name}</b>
              </div>
              <div>
                <small>{trial ? "Plan" : "Leads"}</small>
                <b>{trial ? "Free Trial" : plan.leads.toLocaleString("en-US")}</b>
              </div>
              <div className="fx-summary-total">
                <small>{trial ? "Cost" : "Total"}</small>
                <b>{trial ? "Free" : priceLabel}</b>
              </div>
            </div>
          </header>
        )}

        {/* ================= FORM ================= */}
        {step === "form" && (
          <form className="fx-form" onSubmit={goReview} noValidate>
            <div className="fx-notice">
              <span className="fx-notice-ic">
                <TriangleAlert size={18} />
              </span>
              <div>
                <b>Please give real &amp; active information</b>
                <p>
                  Our team will officially contact you on your WhatsApp number and email to activate your agent. Wrong or
                  inactive details will delay your activation.
                </p>
              </div>
            </div>

            <div className="fx-section-title">
              <span>1</span> Your details
            </div>

            <div className="fx-grid">
              <Field icon={User} label="Full name" tag="Must" error={errors.name}>
                <input ref={firstRef} value={values.name} onChange={set("name")} placeholder="Your name" autoComplete="name" />
              </Field>
              <Field
                icon={Mail}
                label={trial ? "Gmail" : "Email"}
                tag="Must"
                error={errors.email}
                hint={trial ? "A valid @gmail.com address" : undefined}
              >
                <input
                  type="email"
                  value={values.email}
                  onChange={set("email")}
                  placeholder={trial ? "yourname@gmail.com" : "you@company.com"}
                  autoComplete="email"
                />
              </Field>
              <Field icon={MessageCircle} label="WhatsApp number" tag="Must" prefix="+88" error={errors.whatsapp} hint="11-digit number, e.g. 01712345678">
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  value={values.whatsapp}
                  onChange={set("whatsapp", digits)}
                  placeholder="01XXXXXXXXX"
                  autoComplete="tel-national"
                />
              </Field>
              <Field icon={Globe} label="Website link" tag="Must" error={errors.website}>
                <input value={values.website} onChange={set("website")} placeholder="https://yourwebsite.com" autoComplete="url" />
              </Field>
            </div>

            {!trial && (
              <>
                <div className="fx-section-title">
                  <span>2</span> Choose payment method
                </div>

                <div className="fx-methods" role="radiogroup" aria-label="Payment method">
                  {PAYMENT_METHODS.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      role="radio"
                      aria-checked={values.method === m.key}
                      className={`fx-method ${values.method === m.key ? "is-on" : ""}`}
                      style={{ "--mc": m.color }}
                      onClick={() => {
                        setValues((s) => ({ ...s, method: m.key }));
                        setShowQr(false);
                      }}
                    >
                      <span className="fx-method-logo"><PayLogo m={m} h={m.key === "nagad" ? 44 : 36} /></span>
                      <span>{m.name}</span>
                      {values.method === m.key && (
                        <i>
                          <Check size={12} strokeWidth={3.5} />
                        </i>
                      )}
                    </button>
                  ))}
                </div>

                <div className="fx-pay" style={{ "--mc": method.color }}>
                  <div className="fx-pay-top">
                    <span className="fx-pay-logo"><PayLogo m={method} h={method.key === "nagad" ? 50 : 40} /></span>
                    <div>
                      <small>
                        {PAYMENT_ACCOUNT.method} · {PAYMENT_ACCOUNT.accountType} number
                      </small>
                      <strong>{method.number}</strong>
                    </div>
                    <div className="fx-pay-btns">
                      <button type="button" className="fx-copy" onClick={() => copy(method.number, "num")}>
                        {copied === "num" ? <Check size={14} /> : <Copy size={14} />}
                        {copied === "num" ? "Copied" : "Copy"}
                      </button>
                      {qrOk[method.key] && (
                        <button type="button" className={`fx-copy ${showQr ? "is-active" : ""}`} onClick={() => setShowQr((v) => !v)}>
                          <QrCode size={14} /> QR
                        </button>
                      )}
                    </div>
                  </div>

                  {showQr && qrOk[method.key] && (
                    <div className="fx-qr">
                      <img src={method.qr} alt={`${method.name} QR code`} />
                      <span>Scan with the {method.name} app</span>
                    </div>
                  )}

                  <div className="fx-pay-amount">
                    <span>Amount to send</span>
                    <b>{priceLabel}</b>
                  </div>
                  <ol className="fx-steps">
                    <li>
                      Open your <b>{method.name}</b> app and choose <b>{PAYMENT_ACCOUNT.method}</b>.
                    </li>
                    <li>
                      Send <b>{priceLabel}</b> to <b>{method.number}</b>.
                    </li>
                    <li>
                      Copy the <b>Transaction ID</b> from the confirmation and enter it below.
                    </li>
                  </ol>
                </div>

                <div className="fx-grid">
                  <Field
                    icon={Phone}
                    label="Paid from your number"
                    prefix="+88"
                    hint={`The ${method.name} number you sent the money from`}
                    error={errors.senderNumber}
                  >
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={11}
                      value={values.senderNumber}
                      onChange={set("senderNumber", digits)}
                      placeholder="01XXXXXXXXX"
                    />
                  </Field>
                  <Field icon={Hash} label="Transaction ID" hint="Example: 9K7A1B2C3D" error={errors.trxId}>
                    <input
                      value={values.trxId}
                      onChange={set("trxId", (v) => v.replace(/[^A-Za-z0-9]/g, "").slice(0, 20))}
                      placeholder="TrxID"
                      style={{ textTransform: "uppercase" }}
                      autoCapitalize="characters"
                    />
                  </Field>
                </div>
              </>
            )}

            {/* honeypot (hidden from humans) */}
            <input className="fx-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={values.company} onChange={set("company")} name="company" />

            {serverError && (
              <div className="fx-alert">
                <AlertCircle size={16} /> {serverError}
              </div>
            )}

            <button type="submit" className="fx-submit">
              Review &amp; confirm
              <BadgeCheck size={18} />
            </button>
            <p className="fx-foot">You'll get one last look at everything before it's submitted.</p>
          </form>
        )}

        {/* ================= REVIEW ================= */}
        {step === "review" && (
          <div className="fx-form fx-review">
            <div className="fx-section-title">
              <span>
                <BadgeCheck size={14} />
              </span>{" "}
              Final confirmation
            </div>

            <div className="fx-rv-card">
              <h5>Your details</h5>
              <Row label="Full name">{values.name}</Row>
              <Row label={trial ? "Gmail" : "Email"}>{values.email}</Row>
              <Row label="WhatsApp">+88 {values.whatsapp}</Row>
              <Row label="Website">{values.website}</Row>
            </div>

            <div className="fx-rv-card">
              <h5>{trial ? "Free trial" : "Payment"}</h5>
              <Row label="Package">
                {plan.name} {trial ? "· Free Trial" : `· ${plan.leads.toLocaleString("en-US")} leads`}
              </Row>
              {trial ? (
                <Row label="Cost">Free · no payment</Row>
              ) : (
                <>
                  <Row label="Method">
                    <span className="fx-rv-method" style={{ "--mc": method.color }}>
                      <PayLogo m={method} h={22} /> {method.name}
                    </span>
                  </Row>
                  <Row label="Sent to">{method.number}</Row>
                  <Row label="Paid from">+88 {values.senderNumber}</Row>
                  <Row label="Transaction ID">{values.trxId.toUpperCase()}</Row>
                  <div className="fx-rv-total">
                    <span>Total paid</span>
                    <b>{priceLabel}</b>
                  </div>
                </>
              )}
            </div>

            <label className="fx-agree">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>I confirm that this information is real and active, and I can be contacted on this WhatsApp number.</span>
            </label>

            {serverError && (
              <div className="fx-alert">
                <AlertCircle size={16} /> {serverError}
              </div>
            )}

            <div className="fx-rv-actions">
              <button type="button" className="fx-back" onClick={() => setStep("form")} disabled={submitting}>
                <ArrowLeft size={16} /> Edit
              </button>
              <button type="button" className="fx-submit" onClick={submit} disabled={!agree || submitting}>
                {submitting ? (
                  <>
                    <Loader2 size={18} className="fx-spin" /> Submitting…
                  </>
                ) : trial ? (
                  <>Confirm &amp; start free trial</>
                ) : (
                  <>Confirm &amp; submit · {priceLabel}</>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};

export default PackageOrderModal;
