// Payment details shown to customers in the package form.
// Change the number here OR set VITE_BKASH_NUMBER in your .env / Vercel env vars.
export const PAYMENT = {
  bkashNumber: import.meta.env.VITE_BKASH_NUMBER || "01XXXXXXXXX",
  accountType: "Personal",
  method: "Send Money",
};
