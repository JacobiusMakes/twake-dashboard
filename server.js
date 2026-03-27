#!/usr/bin/env node

/**
 * twake-dashboard — Unified search dashboard for Twake Workplace
 *
 * A lightweight Fastify server that serves a single-page search UI
 * and proxies queries to the twake-search API. Works standalone with
 * a built-in demo mode (seeded SQLite data) so recruiters can see it
 * without needing a running Twake instance.
 *
 * Architecture:
 *   Browser → this server (port 3300)
 *     └→ twake-search API (port 3200)  [or built-in demo engine]
 */

import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { tmpdir } from 'os';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = parseInt(process.env.PORT || '3300');
const SEARCH_API = process.env.TWAKE_SEARCH_URL || 'http://127.0.0.1:3200';
const DEMO_MODE = process.env.DEMO !== '0';

const app = Fastify({ logger: false });

// ── Static files ─────────────────────────────────────────────────
app.register(fastifyStatic, {
  root: join(__dirname, 'public'),
  prefix: '/',
});

// ── Demo engine (self-contained SQLite for demos) ────────────────
let demoEngine = null;

async function initDemoEngine() {
  try {
    // Import the search engine from sibling project
    const searchPath = join(__dirname, '..', 'twake-search', 'src', 'engine', 'search-engine.js');
    if (!existsSync(searchPath)) {
      console.log('  twake-search not found, demo mode disabled');
      return null;
    }

    const { SearchEngine } = await import(searchPath);
    const dbDir = join(tmpdir(), 'twake-dashboard-demo');
    if (!existsSync(dbDir)) mkdirSync(dbDir, { recursive: true });

    const engine = new SearchEngine(join(dbDir, 'demo.db'));

    // Seed with realistic sample data
    engine.indexBatch([
      // Chat messages
      { source: 'chat', sourceId: 'chat-001', title: '#engineering', body: 'Hey team, the new Matrix sync endpoint is live. We should update the client to use v3 instead of the deprecated v2.', author: 'alice', timestamp: Date.now() - 3600000, metadata: { room: '!eng:twake.app' } },
      { source: 'chat', sourceId: 'chat-002', title: '#engineering', body: 'I noticed the JMAP accountId computation is wrong for some email addresses. It should use SHA-256 hash, not the raw email.', author: 'bob', timestamp: Date.now() - 3000000, metadata: { room: '!eng:twake.app' } },
      { source: 'chat', sourceId: 'chat-003', title: '#devops', body: 'PostgreSQL connection pool is exhausted again. We need auto-reconnect with exponential backoff.', author: 'carol', timestamp: Date.now() - 2400000, metadata: { room: '!devops:twake.app' } },
      { source: 'chat', sourceId: 'chat-004', title: '#general', body: 'Reminder: tech talk on LUCIE LLM integration at 3pm tomorrow. We will cover RAG and vector embeddings.', author: 'dave', timestamp: Date.now() - 1800000, metadata: { room: '!general:twake.app' } },
      { source: 'chat', sourceId: 'chat-005', title: '#frontend', body: 'The Cozy Drive OAuth2 flow is finally working. Had to use PKCE because the server doesnt support plain authorization code.', author: 'eve', timestamp: Date.now() - 1200000, metadata: { room: '!frontend:twake.app' } },

      // Emails
      { source: 'mail', sourceId: 'mail-001', title: 'Q1 Architecture Review', body: 'Summary of our migration from monolith to microservices. Key decisions: Matrix for chat, JMAP for mail, Cozy for drive. LinShare for external sharing. All behind LemonLDAP SSO.', author: 'cto@linagora.com', timestamp: Date.now() - 86400000, url: 'https://mail.twake.app/mail-001' },
      { source: 'mail', sourceId: 'mail-002', title: 'Security Audit Results', body: 'All CVEs in axios and node-fetch have been patched. We also fixed the plaintext password display on shared links and added timing-safe comparison for token validation.', author: 'security@linagora.com', timestamp: Date.now() - 172800000, url: 'https://mail.twake.app/mail-002' },
      { source: 'mail', sourceId: 'mail-003', title: 'LUCIE LLM Update', body: 'LUCIE 7B parameter model is now available for on-premise deployment. Supports French and English. We are integrating it with Twake Drive for document Q&A via RAG pipeline.', author: 'ai-team@linagora.com', timestamp: Date.now() - 259200000, url: 'https://mail.twake.app/mail-003' },
      { source: 'mail', sourceId: 'mail-004', title: 'Hiring: Node.js R&D Engineer', body: 'We are looking for a Node.js developer with experience in Matrix protocol, OAuth2/OIDC, and real-time systems. Knowledge of JMAP (RFC 8621) and open-source collaboration tools is a plus.', author: 'hr@linagora.com', timestamp: Date.now() - 345600000, url: 'https://mail.twake.app/mail-004' },

      // Drive files
      { source: 'drive', sourceId: 'drive-001', title: 'architecture-diagram.svg', body: 'Twake Workplace architecture: Matrix homeserver, JMAP TMail, Cozy stack, LinShare, LemonLDAP SSO. All services communicate via REST APIs with Bearer token authentication.', author: 'alice', timestamp: Date.now() - 432000000, url: 'https://drive.twake.app/drive-001' },
      { source: 'drive', sourceId: 'drive-002', title: 'onboarding-guide.md', body: 'Welcome to Linagora! Getting started: 1) Set up Twake Chat account 2) Configure JMAP email client 3) Install Cozy Drive sync 4) Join the #engineering Matrix room 5) Read the API documentation.', author: 'bob', timestamp: Date.now() - 518400000, url: 'https://drive.twake.app/drive-002' },
      { source: 'drive', sourceId: 'drive-003', title: 'api-specification.yaml', body: 'OpenAPI spec for twake-search REST API. Endpoints: GET /search?q=&sources=&limit=&offset=, GET /stats, POST /index, DELETE /documents/:id. Authentication via Bearer token.', author: 'carol', timestamp: Date.now() - 604800000, url: 'https://drive.twake.app/drive-003' },
      { source: 'drive', sourceId: 'drive-004', title: 'quarterly-report-Q1.pdf', body: 'Twake Workplace adoption: 2400 users, 150K messages/month, 45TB stored in Drive. Key metrics: 99.7% uptime, average search latency 12ms. Migration from proprietary tools complete.', author: 'dave', timestamp: Date.now() - 691200000, url: 'https://drive.twake.app/drive-004' },

      // LinShare
      { source: 'share', sourceId: 'share-001', title: 'NDA-vendor-2024.pdf', body: 'Non-disclosure agreement for vendor collaboration. Covers API access, data processing terms, and intellectual property clauses. Valid until December 2025.', author: 'legal@linagora.com', timestamp: Date.now() - 777600000, url: 'https://linshare.twake.app/share-001' },
    ]);

    console.log('  Demo engine seeded with 14 sample documents');
    return engine;
  } catch (err) {
    console.log(`  Demo engine init failed: ${err.message}`);
    return null;
  }
}

// ── Search API proxy / demo endpoint ─────────────────────────────
app.get('/api/search', async (req, reply) => {
  const { q, sources, limit = 20, offset = 0 } = req.query;

  if (!q) {
    return reply.code(400).send({ error: 'Missing query parameter "q"' });
  }

  // If demo engine is available, use it directly
  if (demoEngine) {
    const parsedSources = sources ? sources.split(',') : undefined;
    const result = demoEngine.search(q, {
      sources: parsedSources,
      limit: parseInt(limit),
      offset: parseInt(offset),
    });
    return reply.send(result);
  }

  // Otherwise proxy to twake-search API
  try {
    const url = new URL('/api/search', SEARCH_API);
    url.searchParams.set('q', q);
    if (sources) url.searchParams.set('sources', sources);
    url.searchParams.set('limit', limit);
    url.searchParams.set('offset', offset);

    const res = await fetch(url.toString());
    if (!res.ok) throw new Error(`upstream ${res.status}`);
    return reply.send(await res.json());
  } catch (err) {
    return reply.code(502).send({ error: `Search API unavailable: ${err.message}` });
  }
});

app.get('/api/stats', async (req, reply) => {
  if (demoEngine) return reply.send(demoEngine.getStats());

  try {
    const res = await fetch(`${SEARCH_API}/api/stats`);
    return reply.send(await res.json());
  } catch (err) {
    return reply.code(502).send({ error: `Stats unavailable: ${err.message}` });
  }
});

// ── Start ────────────────────────────────────────────────────────
async function start() {
  console.log('twake-dashboard starting...');

  if (DEMO_MODE) {
    demoEngine = await initDemoEngine();
  }

  await app.listen({ port: PORT, host: '0.0.0.0' });
  console.log(`\n  Dashboard: http://localhost:${PORT}`);
  console.log(`  Mode: ${demoEngine ? 'demo (built-in data)' : `proxy → ${SEARCH_API}`}`);
}

start().catch(err => {
  console.error('Failed to start:', err);
  process.exit(1);
});
