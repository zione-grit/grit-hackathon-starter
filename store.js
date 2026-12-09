// Shared data: posts, help requests and their messages.
// With DATABASE_URL set (a free Postgres database, for example Neon), everything is kept safely.
// Without it, a file on the server is used: fine on a laptop, but Render's free plan
// wipes that file whenever the app restarts or sleeps.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.join(here, "data", "store.json");

let pool = null;   // Postgres
let mem = null;    // file mode: { posts: {id: obj}, cases: {id: obj} }
let writing = Promise.resolve();

export let storeKind = "file";

export async function initStore({ Pool } = {}) {
  const url = process.env.DATABASE_URL;
  if (url || Pool) {
    if (!Pool) ({ Pool } = (await import("pg")).default);
    pool = new Pool(url ? { connectionString: url, max: 5 } : undefined);
    await pool.query(`create table if not exists records (
      kind text not null,
      id text not null,
      data jsonb not null,
      updated timestamptz not null default now(),
      primary key (kind, id))`);
    storeKind = "database";
    return;
  }
  try { mem = JSON.parse(await fs.readFile(FILE, "utf8")); } catch { mem = {}; }
  mem.posts ||= {}; mem.cases ||= {};
}

function flush() {
  const text = JSON.stringify(mem);
  writing = writing.then(async () => {
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.writeFile(FILE + ".tmp", text);
    await fs.rename(FILE + ".tmp", FILE);
  }).catch((e) => console.error("Could not save data:", e.message));
  return writing;
}

export async function all(kind) {
  if (pool) return (await pool.query("select data from records where kind = $1", [kind])).rows.map((r) => r.data);
  return Object.values(mem[kind] || {}).map((x) => structuredClone(x));
}

export async function get(kind, id) {
  if (pool) return (await pool.query("select data from records where kind = $1 and id = $2", [kind, id])).rows[0]?.data || null;
  const x = mem[kind]?.[id];
  return x ? structuredClone(x) : null;
}

export async function put(kind, obj) {
  if (pool) {
    await pool.query(
      `insert into records (kind, id, data, updated) values ($1, $2, $3, now())
       on conflict (kind, id) do update set data = excluded.data, updated = now()`,
      [kind, obj.id, JSON.stringify(obj)]);
    return obj;
  }
  (mem[kind] ||= {})[obj.id] = structuredClone(obj);
  await flush();
  return obj;
}

export async function remove(kind, id) {
  if (pool) { await pool.query("delete from records where kind = $1 and id = $2", [kind, id]); return; }
  delete mem[kind]?.[id];
  await flush();
}

// Change one record safely: read it, change it, save it.
// In database mode a row lock stops two adults overwriting each other's changes.
export async function update(kind, id, change) {
  if (pool) {
    const c = await pool.connect();
    try {
      await c.query("begin");
      const row = (await c.query("select data from records where kind = $1 and id = $2 for update", [kind, id])).rows[0];
      if (!row) { await c.query("rollback"); return null; }
      const next = change(row.data) || row.data;
      await c.query("update records set data = $3, updated = now() where kind = $1 and id = $2", [kind, id, JSON.stringify(next)]);
      await c.query("commit");
      return next;
    } catch (e) { await c.query("rollback").catch(() => {}); throw e; }
    finally { c.release(); }
  }
  const x = mem[kind]?.[id];
  if (!x) return null;
  const copy = structuredClone(x);
  const next = change(copy) || copy;
  mem[kind][id] = structuredClone(next);
  await flush();
  return next;
}
