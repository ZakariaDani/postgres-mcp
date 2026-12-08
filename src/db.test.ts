// Needs a disposable database in DATABASE_URL; skipped without one.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

const skip = process.env.DATABASE_URL ? false : "set DATABASE_URL to a disposable database";
const TABLE = "mcp_read_only_probe";

let run: typeof import("./db.js").run;

before(async () => {
  if (skip) return;
  ({ run } = await import("./db.js"));
  await run(`DROP TABLE IF EXISTS ${TABLE}`);
  await run(`CREATE TABLE ${TABLE} (id integer)`);
});

after(async () => {
  if (skip) return;
  await run(`DROP TABLE IF EXISTS ${TABLE}`);
});

const count = async () => Number((await run(`SELECT count(*) FROM ${TABLE}`)).rows[0].count);

test("a read-only query reads, with and without parameters", { skip }, async () => {
  assert.equal((await run("SELECT current_setting('transaction_read_only') AS mode", [], true)).rows[0].mode, "on");
  assert.equal((await run("SELECT $1::int AS value", [7], true)).rows[0].value, 7);
});

test("a read-only query cannot write", { skip }, async () => {
  await assert.rejects(run(`INSERT INTO ${TABLE} VALUES (1)`, [], true), /read-only transaction/);
  assert.equal(await count(), 0);
});

test("a read-only query cannot leave its transaction with a second statement", { skip }, async () => {
  for (const sql of [
    `COMMIT; INSERT INTO ${TABLE} VALUES (1)`,
    `ROLLBACK; INSERT INTO ${TABLE} VALUES (1)`,
    `END; DROP TABLE ${TABLE}`,
  ]) {
    await assert.rejects(run(sql, [], true), /multiple commands/, sql);
  }
  assert.equal(await count(), 0);
});

test("a lone COMMIT does not make the next read-only query writable", { skip }, async () => {
  await run("COMMIT", [], true);
  await assert.rejects(run(`INSERT INTO ${TABLE} VALUES (1)`, [], true), /read-only transaction/);
  assert.equal(await count(), 0);
});

test("write statements may still hold several commands", { skip }, async () => {
  await run(`INSERT INTO ${TABLE} VALUES (1); INSERT INTO ${TABLE} VALUES (2)`);
  assert.equal(await count(), 2);
});
