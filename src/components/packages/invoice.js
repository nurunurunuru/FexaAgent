// Draws the invoice on a canvas (so Bengali names, ৳ etc. render correctly) and saves it as an A4 PDF.
import { methodByKey } from "../../config/payment";

const W = 794; // A4 @ 96dpi
const H = 1123;
const S = 2.5; // render scale
const FONT = `Inter, "Segoe UI", "Nirmala UI", "Noto Sans Bengali", system-ui, sans-serif`;
const GREEN = "#059669";
const INK = "#0f172a";
const MUT = "#64748b";

const loadImage = (src) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

const rr = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

const fmtDate = (iso) =>
  new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export async function downloadInvoice(order) {
  try { await document.fonts?.ready; } catch { /* ignore */ }

  const canvas = document.createElement("canvas");
  canvas.width = W * S;
  canvas.height = H * S;
  const ctx = canvas.getContext("2d");
  ctx.scale(S, S);

  const text = (t, x, y, { size = 13, weight = 400, color = INK, align = "left", max } = {}) => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    let out = String(t ?? "");
    if (max) while (ctx.measureText(out).width > max && out.length > 1) out = out.slice(0, -2) + "…";
    ctx.fillText(out, x, y);
  };
  const wrap = (t, x, y, maxW, lh, opts) => {
    ctx.font = `${opts.weight || 400} ${opts.size}px ${FONT}`;
    let line = "";
    for (const word of String(t).split(" ")) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) {
        text(line, x, y, opts);
        line = word;
        y += lh;
      } else line = test;
    }
    text(line, x, y, opts);
    return y;
  };

  const method = methodByKey(order.paymentMethod || "bkash");
  const amount = `৳${Number(order.amount).toLocaleString("en-US")}`;

  // page
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  const band = ctx.createLinearGradient(0, 0, W, 0);
  band.addColorStop(0, "#04261c");
  band.addColorStop(1, "#09dc9a");
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, W, 9);

  // soft glow
  const glow = ctx.createRadialGradient(W - 80, 60, 10, W - 80, 60, 360);
  glow.addColorStop(0, "rgba(9,220,154,0.14)");
  glow.addColorStop(1, "rgba(9,220,154,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 420);

  // header
  const logo = await loadImage("/images/logo.png");
  const payLogo = await loadImage(method.logo);
  // draws the payment logo scaled to a given height; returns its width
  const drawPayLogo = (x, y, h, alignRight = false) => {
    if (!payLogo) return 0;
    const w = h * (payLogo.width / payLogo.height);
    ctx.drawImage(payLogo, alignRight ? x - w : x, y, w, h);
    return w;
  };
  if (logo) ctx.drawImage(logo, 50, 40, 40 * (logo.width / logo.height), 40);
  else text("Fexa Agents", 56, 70, { size: 24, weight: 800 });
  text("INVOICE", W - 56, 68, { size: 34, weight: 800, align: "right" });
  text(`#${order.id}`, W - 56, 94, { size: 14, weight: 600, color: MUT, align: "right" });
  ctx.fillStyle = "rgba(15,23,42,0.1)";
  ctx.fillRect(56, 124, W - 112, 1);

  // billed to
  text("BILLED TO", 56, 166, { size: 11, weight: 800, color: GREEN });
  text(order.name, 56, 196, { size: 21, weight: 800, max: 340 });
  text(order.email, 56, 222, { size: 13, color: MUT, max: 340 });
  text(`+88 ${order.whatsapp}  (WhatsApp)`, 56, 244, { size: 13, color: MUT });
  text(order.website, 56, 266, { size: 13, color: MUT, max: 340 });

  // invoice details
  text("INVOICE DETAILS", 450, 166, { size: 11, weight: 800, color: GREEN });
  const row = (label, value, y) => {
    text(label, 450, y, { size: 13, color: MUT });
    text(value, W - 56, y, { size: 13, weight: 600, align: "right" });
  };
  row("Date", fmtDate(order.createdAt), 196);
  text("Payment method", 450, 222, { size: 13, color: MUT });
  text(method.name, W - 56, 222, { size: 13, weight: 700, align: "right" });
  if (payLogo) {
    ctx.font = `700 13px ${FONT}`;
    const tw = ctx.measureText(method.name).width;
    const lh = 26;
    const lw = lh * (payLogo.width / payLogo.height);
    ctx.drawImage(payLogo, W - 56 - tw - 10 - lw, 222 - 19, lw, lh);
  }
  row("Currency", "BDT (৳)", 248);
  // status pill
  rr(ctx, 450, 262, W - 56 - 450, 30, 15);
  ctx.fillStyle = "#fef3c7";
  ctx.fill();
  ctx.strokeStyle = "#fde68a";
  ctx.lineWidth = 1;
  ctx.stroke();
  text("PAYMENT SUBMITTED · VERIFICATION PENDING", (450 + W - 56) / 2, 282, { size: 11, weight: 800, color: "#b45309", align: "center" });

  // table
  rr(ctx, 56, 336, W - 112, 40, 12);
  ctx.fillStyle = "#eaf6f1";
  ctx.fill();
  text("DESCRIPTION", 78, 361, { size: 11, weight: 800, color: "#047857" });
  text("LEADS", 520, 361, { size: 11, weight: 800, color: "#047857", align: "right" });
  text("AMOUNT", W - 78, 361, { size: 11, weight: 800, color: "#047857", align: "right" });

  text(`${order.packageName} Package`, 78, 412, { size: 17, weight: 800 });
  text("Verified lead package · one-time", 78, 434, { size: 12, color: MUT });
  text(Number(order.leads).toLocaleString("en-US"), 520, 412, { size: 15, weight: 600, align: "right" });
  text(amount, W - 78, 412, { size: 15, weight: 700, align: "right" });
  ctx.fillStyle = "rgba(15,23,42,0.09)";
  ctx.fillRect(56, 456, W - 112, 1);

  // totals
  text("Subtotal", 470, 494, { size: 13, color: MUT });
  text(amount, W - 78, 494, { size: 13, weight: 600, align: "right" });
  text("Discount", 470, 518, { size: 13, color: MUT });
  text("৳0", W - 78, 518, { size: 13, weight: 600, align: "right" });
  rr(ctx, 456, 540, W - 56 - 456, 54, 14);
  const tot = ctx.createLinearGradient(456, 0, W - 56, 0);
  tot.addColorStop(0, "#04261c");
  tot.addColorStop(1, "#067a56");
  ctx.fillStyle = tot;
  ctx.fill();
  text("TOTAL", 476, 573, { size: 12, weight: 800, color: "#7ee7c1" });
  text(amount, W - 78, 575, { size: 24, weight: 800, color: "#ffffff", align: "right" });

  // payment details card
  rr(ctx, 56, 640, W - 112, 130, 18);
  ctx.fillStyle = "#f6faf8";
  ctx.fill();
  ctx.strokeStyle = "rgba(5,150,105,0.25)";
  ctx.stroke();
  text("PAYMENT DETAILS", 78, 676, { size: 11, weight: 800, color: GREEN });
  const col = (label, value, x) => {
    text(label, x, 712, { size: 11, color: MUT });
    text(value, x, 738, { size: 15, weight: 700, max: 200 });
  };
  text("Method", 78, 712, { size: 11, color: MUT });
  let mx = 78;
  if (payLogo) mx += drawPayLogo(78, 716, 32) + 10;
  text(method.name, mx, 738, { size: 15, weight: 700 });
  col("Paid from", order.senderNumber, 282);
  col("Transaction ID", order.trxId, 500);

  // note
  text("NOTE", 56, 818, { size: 11, weight: 800, color: GREEN });
  wrap(
    "Your payment has been submitted and is waiting for verification. Once confirmed, our team will contact you officially on your WhatsApp number to activate your package and agent. Please keep this invoice for your records.",
    56, 842, W - 112, 22, { size: 13, color: MUT }
  );

  // footer
  ctx.fillStyle = "rgba(15,23,42,0.1)";
  ctx.fillRect(56, 1040, W - 112, 1);
  text("Thank you for choosing Fexa Agents", W / 2, 1070, { size: 14, weight: 700, align: "center" });
  text("This is a system-generated invoice and does not require a signature.", W / 2, 1090, { size: 11, color: MUT, align: "center" });

  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 210, 297);
  pdf.save(`Fexa-Invoice-${order.id}.pdf`);
}
