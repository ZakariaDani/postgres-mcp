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
claude mcp add postgres -- npx tsx --env-file=/abs/path/postgres-mcp/.env /abs/path/postgres-mcp/src/index.ts
```

## Tools

| Tool | Purpose |
|------|---------|
| `list-schemas`, `list-tables`, `describe-table` | Inspect the database |
| `query` | Read-only SQL (runs in a READ ONLY transaction) |
| `insert-rows` | Parameterized insert |
| `create-schema`, `create-table` | Create objects |
| `drop-schema`, `drop-table` | Drop objects (optional `cascade`) |
| `execute-sql` | Any DDL/DML statement |

**Warning:** write tools run with the full privileges of the configured DB user. Use a
dedicated, least-privileged role, and never point this at production data you can't lose.
