// Order storage.
//  - MONGODB_URI set  -> MongoDB (use this on Vercel).
//  - MONGODB_URI empty -> JSON file at <DATA_DIR>/orders.json (own server / local dev, nothing to set up).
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

const fileStore = {
  async create(order) {
    const rows = readFile();
    if (order.trxId && rows.some((o) => o.trxId === order.trxId)) return { duplicate: true };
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

/* ---------------- MongoDB ---------------- */
let colPromise;
const getCollection = () => {
  if (!colPromise) {
    colPromise = (async () => {
      const { MongoClient } = await import("mongodb"); // only loaded when MONGODB_URI is set
      const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000, maxPoolSize: 5 });
      await client.connect();
      const col = client.db(process.env.MONGODB_DB || "fexa").collection("orders");
      // TrxID must be unique, but free-trial requests have no TrxID -> partial index
      try { await col.dropIndex("trxId_1"); } catch { /* old index not present */ }
      await col.createIndex({ trxId: 1 }, { unique: true, name: "trxId_unique", partialFilterExpression: { trxId: { $type: "string" } } });
      return col;
    })().catch((e) => { colPromise = undefined; throw e; }); // retry on next request
  }
  return colPromise;
};

const out = (doc) => {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return { id: _id, ...rest };
};

const mongoStore = {
  async create(order) {
    const col = await getCollection();
    const { id, ...rest } = order;
    try {
      await col.insertOne({ _id: id, ...rest });
    } catch (e) {
      if (e && e.code === 11000) return { duplicate: true };
      throw e;
    }
    return { order };
  },
  async list() {
    const col = await getCollection();
    return (await col.find({}).sort({ createdAt: -1 }).toArray()).map(out);
  },
  async update(id, patch) {
    const col = await getCollection();
    return out(await col.findOneAndUpdate({ _id: id }, { $set: patch }, { returnDocument: "after" }));
  },
  async remove(id) {
    const col = await getCollection();
    return (await col.deleteOne({ _id: id })).deletedCount > 0;
  },
};

export const store = process.env.MONGODB_URI ? mongoStore : fileStore;
export const storeReady = () => true;
