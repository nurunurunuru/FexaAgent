// Payment methods shown in the package form.
//
// 1) Numbers: set VITE_BKASH_NUMBER / VITE_NAGAD_NUMBER / VITE_ROCKET_NUMBER in .env (or edit below).
// 2) Logos: embedded in ./paymentLogos.js (nothing to upload).
// 3) QR codes (optional): put them in the same folder as
//        bkash-qr.png   nagad-qr.png   rocket-qr.png
//    The "Show QR" button appears automatically when the file exists.
import { BKASH_LOGO, NAGAD_LOGO, ROCKET_LOGO } from "./paymentLogos";

const env = import.meta.env;

export const PAYMENT_METHODS = [
  { key: "bkash", name: "bKash", number: env.VITE_BKASH_NUMBER || "01XXXXXXXXX", color: "#e2136e", logo: BKASH_LOGO, qr: "/images/payments/bkash-qr.png" },
  { key: "nagad", name: "Nagad", number: env.VITE_NAGAD_NUMBER || "01XXXXXXXXX", color: "#f26a21", logo: NAGAD_LOGO, qr: "/images/payments/nagad-qr.png" },
  { key: "rocket", name: "Rocket", number: env.VITE_ROCKET_NUMBER || "01XXXXXXXXX", color: "#8c3494", logo: ROCKET_LOGO, qr: "/images/payments/rocket-qr.png" },
];

export const PAYMENT_ACCOUNT = { accountType: "Personal", method: "Send Money" };

export const methodByKey = (key) => PAYMENT_METHODS.find((m) => m.key === key) || PAYMENT_METHODS[0];
