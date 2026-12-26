#!/usr/bin/env node
/**
 * KlerkPH — Idempotent n8n Workflow Importer
 * Imports WF-01..WF-09 into your running n8n instance via REST API.
 * Requires N8N_API_URL (default http://127.0.0.1:5678) and N8N_API_KEY in env.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

function loadInfraEnvFallback() {
  const envPath = resolve('infra/.env');
  if (!existsSync(envPath)) return;
  for (const rawLine of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key] && val) {
      process.env[key] = val;
    }
  }
}

loadInfraEnvFallback();

const apiUrl = (process.env.N8N_API_URL || 'http://127.0.0.1:5678').replace(/\/$/, '');
const apiKey = process.env.N8N_API_KEY || '';

if (!apiKey) {
  console.error(
    'Missing N8N_API_KEY.\n' +
    '1. Start Docker stack: npm run infra:up\n' +
    '2. Open http://localhost:5678 and complete local n8n owner setup\n' +
    '3. Go to Settings (bottom-left avatar) -> n8n API -> Create an API key\n' +
    '4. Paste it as N8N_API_KEY=<your-key> inside infra/.env, then re-run: npm run workflows:import'
  );
  process.exit(1);
}

const headers = {
  'X-N8N-API-KEY': apiKey,
  'Content-Type': 'application/json'
};

async function n8nFetch(path, init = {}) {
  const res = await fetch(`${apiUrl}/api/v1${path}`, { ...init, headers: { ...headers, ...(init.headers || {}) } });
  if (!res.ok) {
    throw new Error(`n8n API ${init.method || 'GET'} ${path} failed (${res.status}): ${await res.text()}`);
  }
  return res.json();
}

const existingRes = await n8nFetch('/workflows?limit=250');
const existingByName = new Map((existingRes.data || []).map((w) => [w.name, w]));

const dir = resolve('n8n/workflows');
// Import WF-09 & WF-08 first so downstream errorWorkflow references can resolve cleanly
const files = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .sort((a, b) => {
    if (a.startsWith('WF-09')) return -1;
    if (b.startsWith('WF-09')) return 1;
    if (a.startsWith('WF-08')) return -1;
    if (b.startsWith('WF-08')) return 1;
    return a.localeCompare(b);
  });

let wf09Id = null;

for (const file of files) {
  const wf = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  if (wf09Id && wf.settings?.errorWorkflow) {
    wf.settings.errorWorkflow = wf09Id;
  }

  const payload = {
    name: wf.name,
    nodes: wf.nodes,
    connections: wf.connections,
    settings: wf.settings
  };

  const existing = existingByName.get(wf.name);
  let saved;
  if (existing) {
    saved = await n8nFetch(`/workflows/${existing.id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
    console.log(`[UPDATED] ${wf.name} (id=${saved.id})`);
  } else {
    saved = await n8nFetch('/workflows', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    console.log(`[CREATED] ${wf.name} (id=${saved.id})`);
  }

  if (file.startsWith('WF-09')) {
    wf09Id = saved.id;
  }
}

console.log('\nDone! Bind your Google Drive, Gmail, Docs, and Sheets OAuth2 credentials in n8n UI, then activate WF-01..WF-09.');
