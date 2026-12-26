#!/usr/bin/env node
/**
 * KlerkPH — Enterprise n8n Workflow Structural & Secret-Leak Validator
 * Checks all WF-01..WF-09 JSON files for valid structure, graph connectivity,
 * Asia/Manila timezone, WF-09 error wiring, and zero leaked secrets/SPI.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const WORKFLOWS_DIR = resolve('n8n/workflows');
const SECRET_PATTERNS = [
  { label: 'Google API Key (AIza...)', regex: /AIza[0-9A-Za-z_-]{35}/ },
  { label: 'Google OAuth Access Token (ya29...)', regex: /ya29\.[0-9A-Za-z_-]{20,}/ },
  { label: 'Slack Webhook Secret URL', regex: /hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+/ },
  { label: 'Discord Webhook Token URL', regex: /discord(?:app)?\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]{30,}/ },
  { label: 'Supabase JWT Secret', regex: /eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{20,}/ },
  { label: 'Raw Unmasked 14-digit BIR TIN', regex: /\b\d{3}-\d{3}-\d{3}-\d{5}\b/ }
];

const files = readdirSync(WORKFLOWS_DIR)
  .filter((f) => f.endsWith('.json'))
  .sort();

if (files.length !== 9) {
  console.error(`Expected 9 modular workflows (WF-01..WF-09), found ${files.length}.`);
  process.exit(1);
}

let failures = 0;

for (const file of files) {
  const fullPath = join(WORKFLOWS_DIR, file);
  const raw = readFileSync(fullPath, 'utf8');

  for (const pat of SECRET_PATTERNS) {
    if (pat.regex.test(raw)) {
      console.error(`[FAIL] ${file}: Potential secret/SPI leak detected (${pat.label})`);
      failures++;
    }
  }

  let wf;
  try {
    wf = JSON.parse(raw);
  } catch (err) {
    console.error(`[FAIL] ${file}: Invalid JSON (${err.message})`);
    failures++;
    continue;
  }

  if (!wf.name || !Array.isArray(wf.nodes) || wf.nodes.length < 3) {
    console.error(`[FAIL] ${file}: Missing workflow name or insufficient nodes.`);
    failures++;
  }

  if (wf.settings?.timezone !== 'Asia/Manila') {
    console.error(`[FAIL] ${file}: Timezone must be "Asia/Manila" (found "${wf.settings?.timezone}").`);
    failures++;
  }

  if (!file.startsWith('WF-08') && !file.startsWith('WF-09') && !wf.settings?.errorWorkflow) {
    console.error(`[FAIL] ${file}: Missing Global Error Workflow (WF-09) attachment.`);
    failures++;
  }

  const nodeNames = new Set(wf.nodes.map((n) => n.name));
  for (const [src, outputs] of Object.entries(wf.connections || {})) {
    if (!nodeNames.has(src)) {
      console.error(`[FAIL] ${file}: Connection source "${src}" does not exist in nodes.`);
      failures++;
    }
    for (const branchList of Object.values(outputs)) {
      for (const targets of branchList) {
        for (const t of targets) {
          if (!nodeNames.has(t.node)) {
            console.error(`[FAIL] ${file}: Connection target "${t.node}" does not exist in nodes.`);
            failures++;
          }
        }
      }
    }
  }

  console.log(`[PASS] ${file} (${wf.nodes.length} nodes, tz=${wf.settings?.timezone})`);
}

if (failures > 0) {
  console.error(`\nWorkflow validation failed with ${failures} error(s).`);
  process.exit(1);
}

console.log(`\nAll ${files.length} KlerkPH modular n8n workflows validated cleanly (0 secret leaks).`);
