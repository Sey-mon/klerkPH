#!/usr/bin/env node
/**
 * KlerkPH — Sanitized n8n Workflow Exporter
 * Pulls live KlerkPH workflows from n8n REST API, strips instance/credential IDs
 * and secrets, and writes clean Git-safe JSON back to n8n/workflows/.
 */
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const apiUrl = (process.env.N8N_API_URL || 'http://127.0.0.1:5678').replace(/\/$/, '');
const apiKey = process.env.N8N_API_KEY || '';

if (!apiKey) {
  console.error('Missing N8N_API_KEY.');
  process.exit(1);
}

const res = await fetch(`${apiUrl}/api/v1/workflows?limit=250`, {
  headers: { 'X-N8N-API-KEY': apiKey }
});
if (!res.ok) {
  throw new Error(`Failed to list workflows (${res.status}): ${await res.text()}`);
}

const { data = [] } = await res.json();
const dir = resolve('n8n/workflows');

for (const wf of data) {
  if (!/^WF-0[1-9]\s/.test(wf.name || '')) continue;
  const slug = wf.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .replace(/^wf-0([1-9])/, 'WF-0$1');

  const sanitizedNodes = (wf.nodes || []).map((n) => {
    const copy = { ...n };
    delete copy.webhookId;
    if (copy.credentials) {
      const cleanCreds = {};
      for (const [k, v] of Object.entries(copy.credentials)) {
        cleanCreds[k] = { id: `KLERKPH_${k.toUpperCase()}`, name: v?.name || k };
      }
      copy.credentials = cleanCreds;
    }
    return copy;
  });

  const clean = {
    name: wf.name,
    nodes: sanitizedNodes,
    connections: wf.connections || {},
    active: false,
    settings: {
      executionOrder: wf.settings?.executionOrder || 'v1',
      timezone: 'Asia/Manila',
      ...(wf.settings?.errorWorkflow ? { errorWorkflow: 'WF-09 Global Error Handler & DLQ Replay' } : {})
    },
    tags: [{ name: 'KlerkPH' }]
  };

  writeFileSync(join(dir, `${slug}.json`), `${JSON.stringify(clean, null, 2)}\n`, 'utf8');
  console.log(`[EXPORTED & SANITIZED] ${slug}.json`);
}
