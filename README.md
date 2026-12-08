# Postgres MCP Server

An MCP server (stdio) to read, create, insert into and drop PostgreSQL tables and schemas.

## Setup

```bash
npm install
cp .env.example .env   # set PGDATABASE / PGUSER / PGPASSWORD (or DATABASE_URL)
npm run inspect        # try it in the MCP Inspector
```

## Claude Code

```bash
claude mcp add postgres -- npx tsx --tsconfig /abs/path/postgres-mcp/tsconfig.json --env-file=/abs/path/postgres-mcp/.env /abs/path/postgres-mcp/src/index.ts
```

`--tsconfig` is required: the sources import `@/…` aliases, and without it `tsx` looks for `tsconfig.json` in the folder the client starts from.

## Tools

| Tool | Purpose |
|------|---------|
| `list-schemas`, `list-tables`, `describe-table` | Inspect the database |
| `query` | One read-only statement (runs in a READ ONLY transaction) |
| `insert-rows` | Parameterized insert |
| `create-schema`, `create-table` | Create objects |
| `drop-schema`, `drop-table` | Drop objects (optional `cascade`) |
| `execute-sql` | Any DDL/DML statement |

**Warning:** write tools run with the full privileges of the configured DB user. Use a
dedicated, least-privileged role, and never point this at production data you can't lose.

## What read-only does and does not protect

`query` accepts a single statement inside a READ ONLY transaction, so Postgres rejects writes to the
database. It is **not a sandbox**: a superuser can still run server commands from a read-only
transaction (`COPY ... TO PROGRAM`), and some functions act outside the database. If a client may run
`query` without asking you, connect with a role that only has the rights you are happy to give it, and
never a superuser. For example:

```sql
CREATE ROLE mcp_reader LOGIN PASSWORD 'choose-one';
GRANT pg_read_all_data TO mcp_reader;  -- PostgreSQL 14 or later
```

## Tests

The tests create and drop a table, so point them at a disposable database. Without `DATABASE_URL` they are skipped.

```bash
DATABASE_URL=postgresql://postgres:password@localhost:5432/scratch npm test
```

## License

[ISC](LICENSE)
