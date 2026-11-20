import { ident, qualified, run } from "@/db.js";
import { safe } from "@/tools/result.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp";
import { z } from "zod";

const schema = z.string().default("public").describe("Schema name");
const table = z.string().describe("Table name");

export function registerWriteTools(server: McpServer) {
  server.registerTool(
    "execute-sql",
    {
      description:
        "Run any SQL statement (DDL or DML: CREATE, ALTER, INSERT, UPDATE, DELETE, DROP...). Not read-only: use with care.",
      inputSchema: {
        sql: z.string().describe("SQL to run"),
        params: z.array(z.unknown()).default([]).describe("Positional parameters for $1, $2, ...")
      }
    },
    safe(async ({ sql, params }: { sql: string; params: unknown[] }) => {
      const r = await run(sql, params);
      return { command: r.command, rowCount: r.rowCount, rows: r.rows.slice(0, 200) };
    })
  );

  server.registerTool(
    "create-schema",
    { description: "Create a schema.", inputSchema: { name: z.string(), ifNotExists: z.boolean().default(true) } },
    safe(async ({ name, ifNotExists }: { name: string; ifNotExists: boolean }) => {
      await run(`CREATE SCHEMA ${ifNotExists ? "IF NOT EXISTS " : ""}${ident(name)}`);
      return { created: name };
    })
  );

  server.registerTool(
    "drop-schema",
    {
      description: "Drop a schema. With cascade=true it also drops every object inside it.",
      inputSchema: { name: z.string(), cascade: z.boolean().default(false), ifExists: z.boolean().default(true) }
    },
    safe(async ({ name, cascade, ifExists }: { name: string; cascade: boolean; ifExists: boolean }) => {
      await run(`DROP SCHEMA ${ifExists ? "IF EXISTS " : ""}${ident(name)}${cascade ? " CASCADE" : ""}`);
      return { dropped: name };
    })
  );

  server.registerTool(
    "create-table",
    {
      description:
        "Create a table. Column `type` and `constraints` are raw SQL (e.g. type 'uuid', constraints 'PRIMARY KEY DEFAULT gen_random_uuid()'). Names are quoted safely.",
      inputSchema: {
        schema,
        table,
        columns: z
          .array(
            z.object({
              name: z.string(),
              type: z.string().describe("Postgres type, e.g. text, integer, timestamptz"),
              constraints: z.string().optional().describe("e.g. NOT NULL, PRIMARY KEY, DEFAULT now()")
            })
          )
          .min(1),
        ifNotExists: z.boolean().default(false)
      }
    },
    safe(
      async (a: {
        schema: string;
        table: string;
        columns: { name: string; type: string; constraints?: string }[];
        ifNotExists: boolean;
      }) => {
        const cols = a.columns.map(c => `${ident(c.name)} ${c.type}${c.constraints ? " " + c.constraints : ""}`);
        await run(`CREATE TABLE ${a.ifNotExists ? "IF NOT EXISTS " : ""}${qualified(a.schema, a.table)} (${cols.join(", ")})`);
        return { created: `${a.schema}.${a.table}` };
      }
    )
  );

  server.registerTool(
    "drop-table",
    {
      description: "Drop a table. With cascade=true it also drops dependent objects (views, foreign keys).",
      inputSchema: { schema, table, cascade: z.boolean().default(false), ifExists: z.boolean().default(true) }
    },
    safe(async (a: { schema: string; table: string; cascade: boolean; ifExists: boolean }) => {
      await run(`DROP TABLE ${a.ifExists ? "IF EXISTS " : ""}${qualified(a.schema, a.table)}${a.cascade ? " CASCADE" : ""}`);
      return { dropped: `${a.schema}.${a.table}` };
    })
  );

  server.registerTool(
    "insert-rows",
    {
      description: "Insert one or more rows (objects of column -> value) using parameterized values. Returns inserted rows.",
      inputSchema: {
        schema,
        table,
        rows: z.array(z.record(z.string(), z.unknown())).min(1).max(1000)
      }
    },
    safe(async (a: { schema: string; table: string; rows: Record<string, unknown>[] }) => {
      const cols = Object.keys(a.rows[0]!);
      if (cols.length === 0) throw new Error("Rows must have at least one column");
      const params: unknown[] = [];
      const tuples = a.rows.map(row => {
        const keys = Object.keys(row);
        if (keys.length !== cols.length || !cols.every(c => c in row)) {
          throw new Error("All rows must have the same columns");
        }
        return `(${cols.map(c => `$${params.push(row[c])}`).join(", ")})`;
      });
      const r = await run(
        `INSERT INTO ${qualified(a.schema, a.table)} (${cols.map(ident).join(", ")}) VALUES ${tuples.join(", ")} RETURNING *`,
        params
      );
      return { inserted: r.rowCount, rows: r.rows.slice(0, 200) };
    })
  );
}
