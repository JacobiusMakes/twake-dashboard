# twake-dashboard

> Unified search dashboard for [Twake Workplace](https://linagora.com/en/twake-workplace) — because search results should be visible, not just JSON.

A lightweight web UI on top of [twake-search](https://github.com/JacobiusMakes/twake-search). Search across Chat, Mail, Drive, and LinShare from a single search bar with source filtering, BM25 ranking scores, and query timing.

## Quick start (demo mode)

```bash
npm install
npm run dev
# → http://localhost:3300
```

Demo mode seeds 14 realistic documents (chat messages, emails, drive files, shared docs) so you can try the search immediately — no Twake instance needed.

## Production mode

Point it at a running twake-search instance:

```bash
TWAKE_SEARCH_URL=http://localhost:3200 DEMO=0 npm start
```

## Architecture

```
Browser
  ↓ fetch /api/search?q=kubernetes
twake-dashboard (Fastify, port 3300)
  ↓ proxy or demo engine
twake-search API (Fastify, port 3200)
  ↓ FTS5 query
SQLite (BM25 ranked results)
```

## Stack

- **Server:** Fastify + @fastify/static
- **Frontend:** Vanilla JS, no framework, no build step
- **Search engine:** SQLite FTS5 via better-sqlite3 (reused from twake-search)
