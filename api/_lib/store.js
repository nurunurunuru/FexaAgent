// Order storage: a plain JSON file on your own server. No external database, no tokens.
// Location: <DATA_DIR>/orders.json  (DATA_DIR defaults to ./data)
import fs from "node:fs";
import path from "node:path";

const DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(process.cwd(), "data");
const FILE = path.join(DIR, "orders.json");

const readFile = () => {
  try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return []; }
};

// write to a temp file then rename, so a crash can never leave a half-written file
const writeFile = (rows) => {
  fs.mkdirSync(DIR, { recursive: true });
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(rows, null, 2));
  fs.renameSync(tmp, FILE);
};

export const store = {
  async create(order) {
    const rows = readFile();
    if (rows.some((o) => o.trxId === order.trxId)) return { duplicate: true };
    rows.push(order);
    writeFile(rows);
    return { order };
  },
  async list() { return readFile(); },
  async update(id, patch) {
    const rows = readFile();
    const i = rows.findIndex((o) => o.id === id);
    if (i === -1) return null;
    rows[i] = { ...rows[i], ...patch };
    writeFile(rows);
    return rows[i];
  },
  async remove(id) {
    const rows = readFile();
    const next = rows.filter((o) => o.id !== id);
    if (next.length === rows.length) return false;
    writeFile(next);
    return true;
  },
};

export const storeReady = () => true;
