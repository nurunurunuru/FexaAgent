// Server-side source of truth for package prices.
// (The browser never decides the amount — the server looks it up from the package key.)
export const PLANS = {
  basic: { key: "basic", name: "Basic", price: 500, leads: 500 },
  premium: { key: "premium", name: "Premium", price: 1000, leads: 1000 },
  platinum: { key: "platinum", name: "Platinum", price: 1500, leads: 1500 },
};
