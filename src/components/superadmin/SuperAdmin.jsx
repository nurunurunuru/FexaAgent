import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  Check,
  Clock,
  Copy,
  Download,
  Eye,
  Gift,
  EyeOff,
  Globe,
  Inbox,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  User,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import "./superadmin.css";

const TOKEN_KEY = "fexa_superadmin_token";

const loadToken = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(TOKEN_KEY) || "null");
    if (raw && raw.expiresAt > Date.now()) return raw.token;
  } catch { /* ignore */ }
  return "";
};

const PAY_NAMES = { bkash: "bKash", nagad: "Nagad", rocket: "Rocket" };
const isTrial = (o) => o.type === "trial";
const payName = (o) => PAY_NAMES[o.paymentMethod] || "bKash"; // older orders were bKash only

const money = (n) => `৳${Number(n || 0).toLocaleString("en-US")}`;
const fmtDate = (iso) =>
  new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const STATUS = {
  pending: { label: "Pending", icon: Clock },
  approved: { label: "Approved", icon: BadgeCheck },
  rejected: { label: "Rejected", icon: XCircle },
};

const StatusPill = ({ status }) => {
  const s = STATUS[status] || STATUS.pending;
  const Icon = s.icon;
  return (
    <span className={`sa-pill is-${status}`}>
      <Icon size={12} /> {s.label}
    </span>
  );
};

/* ------------------------------ login ------------------------------ */
const Login = ({ onLogin }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Login failed");
      localStorage.setItem(TOKEN_KEY, JSON.stringify({ token: data.token, expiresAt: data.expiresAt }));
      onLogin(data.token);
    } catch (err) {
      setError(err.message || "Login failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sa-login-wrap">
      <form className="sa-login" onSubmit={submit}>
        <div className="sa-logo">
          <ShieldCheck size={26} />
        </div>
        <h1>Super Admin</h1>
        <p>Sign in to manage package orders and payments.</p>

        <label>
          <span>Username</span>
          <div className="sa-input">
            <User size={16} />
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus required />
          </div>
        </label>

        <label>
          <span>Password</span>
          <div className="sa-input">
            <Lock size={16} />
            <input
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <button type="button" className="sa-eye" onClick={() => setShow((v) => !v)} aria-label="Toggle password">
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </label>

        {error && <div className="sa-error">{error}</div>}

        <button className="sa-btn-primary" disabled={busy}>
          {busy ? <Loader2 size={17} className="sa-spin" /> : null} {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
};

/* ------------------------------ detail drawer ------------------------------ */
const CopyBtn = ({ text }) => {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="sa-copy"
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); } catch { /* ignore */ }
        setOk(true);
        setTimeout(() => setOk(false), 1300);
      }}
      title="Copy"
    >
      {ok ? <Check size={13} /> : <Copy size={13} />}
    </button>
  );
};

const Row = ({ label, children, copy }) => (
  <div className="sa-row">
    <span>{label}</span>
    <div>
      {children}
      {copy ? <CopyBtn text={copy} /> : null}
    </div>
  </div>
);

const waLink = (num) => {
  let n = String(num).replace(/\D/g, "");
  if (n.startsWith("01") && n.length === 11) n = `88${n}`;
  return `https://wa.me/${n}`;
};

const Drawer = ({ order, onClose, onStatus, onDelete, busy }) => {
  const [confirmDel, setConfirmDel] = useState(false);
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  return (
    <div className="sa-drawer-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="sa-drawer">
        <div className="sa-drawer-head">
          <div>
            <small>{order.id}</small>
            <h3>{order.name}</h3>
            <StatusPill status={order.status} />
          </div>
          <button className="sa-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="sa-drawer-body">
          <div className={`sa-amount ${isTrial(order) ? "is-trial" : ""}`}>
            <div>
              <small>{order.packageName} package</small>
              <b>{isTrial(order) ? "Free trial request" : `${order.leads.toLocaleString("en-US")} leads`}</b>
            </div>
            <strong>{isTrial(order) ? "FREE" : money(order.amount)}</strong>
          </div>

          <h4>Customer</h4>
          <Row label="Name" copy={order.name}>{order.name}</Row>
          <Row label="Email" copy={order.email}>
            <a href={`mailto:${order.email}`}>{order.email}</a>
          </Row>
          <Row label="WhatsApp" copy={order.whatsapp}>
            <a href={waLink(order.whatsapp)} target="_blank" rel="noreferrer">+88 {order.whatsapp}</a>
          </Row>
          <Row label="Website" copy={order.website || undefined}>
            {order.website ? (
              <a href={order.website} target="_blank" rel="noreferrer">{order.website}</a>
            ) : (
              <em>Not provided</em>
            )}
          </Row>

          {isTrial(order) ? (
            <>
              <h4>Free trial</h4>
              <Row label="Payment">No payment · trial request</Row>
              <Row label="Submitted">{fmtDate(order.createdAt)}</Row>
            </>
          ) : (
            <>
              <h4>{payName(order)} payment</h4>
              <Row label="Method"><span className={`sa-method is-${order.paymentMethod || "bkash"}`}>{payName(order)}</span></Row>
              <Row label="Paid from" copy={order.senderNumber}>{order.senderNumber}</Row>
              <Row label="Transaction ID" copy={order.trxId}><code>{order.trxId}</code></Row>
              <Row label="Amount">{money(order.amount)}</Row>
              <Row label="Submitted">{fmtDate(order.createdAt)}</Row>
            </>
          )}
          {order.statusUpdatedAt && <Row label="Status changed">{fmtDate(order.statusUpdatedAt)}</Row>}

          <div className="sa-quick">
            <a href={waLink(order.whatsapp)} target="_blank" rel="noreferrer" className="sa-btn-ghost">
              <MessageCircle size={15} /> WhatsApp
            </a>
            <a href={`mailto:${order.email}`} className="sa-btn-ghost">
              <Mail size={15} /> Email
            </a>
            {order.website && (
              <a href={order.website} target="_blank" rel="noreferrer" className="sa-btn-ghost">
                <Globe size={15} /> Website
              </a>
            )}
          </div>
        </div>

        <div className="sa-drawer-foot">
          <div className="sa-actions">
            <button className="sa-btn-approve" disabled={busy || order.status === "approved"} onClick={() => onStatus(order.id, "approved")}>
              <BadgeCheck size={16} /> {isTrial(order) ? "Activate trial" : "Approve"}
            </button>
            <button className="sa-btn-reject" disabled={busy || order.status === "rejected"} onClick={() => onStatus(order.id, "rejected")}>
              <XCircle size={16} /> Reject
            </button>
            {order.status !== "pending" && (
              <button className="sa-btn-ghost" disabled={busy} onClick={() => onStatus(order.id, "pending")}>
                <Clock size={15} /> Mark pending
              </button>
            )}
          </div>
          {confirmDel ? (
            <div className="sa-confirm">
              <span>Delete this order permanently?</span>
              <button className="sa-btn-danger" onClick={() => onDelete(order.id)} disabled={busy}>Yes, delete</button>
              <button className="sa-btn-ghost" onClick={() => setConfirmDel(false)}>Cancel</button>
            </div>
          ) : (
            <button className="sa-link-danger" onClick={() => setConfirmDel(true)}>
              <Trash2 size={14} /> Delete order
            </button>
          )}
        </div>
      </aside>
    </div>
  );
};

/* ------------------------------ dashboard ------------------------------ */
const Dashboard = ({ token, onLogout }) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("all");
  const [pkg, setPkg] = useState("all");
  const [kind, setKind] = useState("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState(null);
  const [busy, setBusy] = useState(false);

  const api = useCallback(
    async (method, body) => {
      const res = await fetch("/api/orders", {
        method,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (res.status === 401) {
        onLogout();
        throw new Error("Session expired");
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Request failed");
      return data;
    },
    [token, onLogout]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api("GET");
      setOrders(data.orders);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => { load(); }, [load]);

  const setStatus = async (id, status) => {
    setBusy(true);
    try {
      const { order } = await api("PATCH", { id, status });
      setOrders((list) => list.map((o) => (o.id === id ? order : o)));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    setBusy(true);
    try {
      await api("DELETE", { id });
      setOrders((list) => list.filter((o) => o.id !== id));
      setOpenId(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const stats = useMemo(() => {
    const by = (s) => orders.filter((o) => o.status === s);
    const sum = (arr) => arr.filter((o) => !isTrial(o)).reduce((t, o) => t + o.amount, 0);
    return {
      trials: orders.filter(isTrial).length,
      total: orders.length,
      pending: by("pending").length,
      approved: by("approved").length,
      revenue: sum(by("approved")),
      awaiting: sum(by("pending")),
    };
  }, [orders]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return orders.filter((o) => {
      if (tab !== "all" && o.status !== tab) return false;
      if (pkg !== "all" && o.package !== pkg) return false;
      if (kind === "trial" && !isTrial(o)) return false;
      if (kind === "paid" && isTrial(o)) return false;
      if (!term) return true;
      return [o.id, o.name, o.email, o.whatsapp, o.website, o.senderNumber, o.trxId, o.paymentMethod]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [orders, tab, pkg, kind, q]);

  const exportCsv = () => {
    const cols = ["id", "type", "createdAt", "status", "packageName", "leads", "amount", "name", "email", "whatsapp", "website", "paymentMethod", "senderNumber", "trxId"];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [cols.join(","), ...filtered.map((o) => cols.map((c) => esc(o[c])).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `fexa-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const open = orders.find((o) => o.id === openId);

  const TABS = [
    ["all", "All", stats.total],
    ["pending", "Pending", stats.pending],
    ["approved", "Approved", stats.approved],
    ["rejected", "Rejected", stats.total - stats.pending - stats.approved],
  ];

  return (
    <div className="sa-shell">
      <header className="sa-top">
        <div className="sa-brand">
          <div className="sa-logo sm"><ShieldCheck size={18} /></div>
          <div>
            <b>Fexa Agent</b>
            <span>Super Admin</span>
          </div>
        </div>
        <div className="sa-top-actions">
          <button className="sa-btn-ghost" onClick={load} disabled={loading}>
            <RefreshCw size={15} className={loading ? "sa-spin" : ""} /> <span>Refresh</span>
          </button>
          <button className="sa-btn-ghost" onClick={onLogout}>
            <LogOut size={15} /> <span>Logout</span>
          </button>
        </div>
      </header>

      <main className="sa-main">
        <div className="sa-stats">
          <div className="sa-stat">
            <span className="sa-stat-ic"><Inbox size={18} /></span>
            <small>Total orders</small>
            <b>{stats.total}</b>
            <em className="is-trial-note">{stats.trials} free trial{stats.trials === 1 ? "" : "s"}</em>
          </div>
          <div className="sa-stat is-amber">
            <span className="sa-stat-ic"><Clock size={18} /></span>
            <small>Pending review</small>
            <b>{stats.pending}</b>
            <em>{money(stats.awaiting)} awaiting</em>
          </div>
          <div className="sa-stat is-green">
            <span className="sa-stat-ic"><BadgeCheck size={18} /></span>
            <small>Approved</small>
            <b>{stats.approved}</b>
          </div>
          <div className="sa-stat is-brand">
            <span className="sa-stat-ic"><Wallet size={18} /></span>
            <small>Confirmed revenue</small>
            <b>{money(stats.revenue)}</b>
          </div>
        </div>

        <section className="sa-panel">
          <div className="sa-toolbar">
            <div className="sa-tabs">
              {TABS.map(([k, label, n]) => (
                <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
                  {label} <i>{n}</i>
                </button>
              ))}
            </div>
            <div className="sa-tools-right">
              <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Type">
                <option value="all">Paid + Trials</option>
                <option value="paid">Paid only</option>
                <option value="trial">Free trials</option>
              </select>
              <select value={pkg} onChange={(e) => setPkg(e.target.value)} aria-label="Package">
                <option value="all">All packages</option>
                <option value="basic">Basic</option>
                <option value="premium">Premium</option>
                <option value="platinum">Platinum</option>
              </select>
              <div className="sa-search">
                <Search size={15} />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, TrxID, phone…" />
              </div>
              <button className="sa-btn-ghost" onClick={exportCsv} disabled={!filtered.length}>
                <Download size={15} /> <span>CSV</span>
              </button>
            </div>
          </div>

          {error && <div className="sa-error wide">{error}</div>}

          {loading && !orders.length ? (
            <div className="sa-empty"><Loader2 size={26} className="sa-spin" /> Loading orders…</div>
          ) : !filtered.length ? (
            <div className="sa-empty">
              <Inbox size={30} />
              <b>{orders.length ? "No orders match your filters" : "No orders yet"}</b>
              <span>{orders.length ? "Try a different search or tab." : "New package orders will show up here the moment someone submits payment."}</span>
            </div>
          ) : (
            <>
              <div className="sa-table-wrap">
                <table className="sa-table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Customer</th>
                      <th>Package</th>
                      <th>Payment</th>
                      <th>Status</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((o) => (
                      <tr key={o.id} onClick={() => setOpenId(o.id)}>
                        <td><code>{o.id}</code></td>
                        <td>
                          <b>{o.name}</b>
                          <small>{o.whatsapp} · {o.email}</small>
                        </td>
                        <td>
                          <span className={`sa-pkg is-${o.package}`}>{o.packageName}</span>
                          {isTrial(o) ? <span className="sa-trial-tag"><Gift size={11} /> Free trial</span> : <small>{money(o.amount)}</small>}
                        </td>
                        <td>
                          {isTrial(o) ? (
                            <small className="sa-none">No payment</small>
                          ) : (
                            <>
                              <span className={`sa-method is-${o.paymentMethod || "bkash"}`}>{payName(o)}</span>
                              <code>{o.trxId}</code>
                              <small>from {o.senderNumber}</small>
                            </>
                          )}
                        </td>
                        <td><StatusPill status={o.status} /></td>
                        <td className="nowrap">{fmtDate(o.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="sa-cards">
                {filtered.map((o) => (
                  <button key={o.id} className="sa-card" onClick={() => setOpenId(o.id)}>
                    <div className="sa-card-top">
                      <b>{o.name}</b>
                      <StatusPill status={o.status} />
                    </div>
                    <div className="sa-card-mid">
                      <span className={`sa-pkg is-${o.package}`}>{o.packageName}</span>
                      {isTrial(o) ? <span className="sa-trial-tag"><Gift size={11} /> Free trial</span> : <strong>{money(o.amount)}</strong>}
                    </div>
                    {isTrial(o) ? (
                      <small>No payment · {o.whatsapp}</small>
                    ) : (
                      <small><span className={`sa-method is-${o.paymentMethod || "bkash"}`}>{payName(o)}</span> TrxID <code>{o.trxId}</code> · from {o.senderNumber}</small>
                    )}
                    <small>{fmtDate(o.createdAt)}</small>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      </main>

      {open && (
        <Drawer order={open} busy={busy} onClose={() => setOpenId(null)} onStatus={setStatus} onDelete={remove} />
      )}
    </div>
  );
};

/* ------------------------------ entry ------------------------------ */
const SuperAdmin = () => {
  const [token, setToken] = useState(loadToken);

  useEffect(() => {
    document.title = "Super Admin · Fexa Agent";
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken("");
  }, []);

  return <div className="sa-root">{token ? <Dashboard token={token} onLogout={logout} /> : <Login onLogin={setToken} />}</div>;
};

export default SuperAdmin;
