// Builds data/projects.json for the Field index from GitHub.
//
// A repo is listed only when ALL of these hold:
//   • it is public, owned by OWNER, not a fork and not archived
//   • it opts in: either the GitHub topic "portfolio", or a ".portfolio.json" file in its root
//   • its .portfolio.json (if any) doesn't say {"hidden": true}
// …plus any entry marked "manual": true in data/details.json (e.g. private repos).
//
// Text for each entry comes from, in order: the repo's .portfolio.json,
// then data/details.json (curated copy kept in this repo), then the repo's GitHub metadata.
//
// Runs in .github/workflows/pages.yml before every deploy (and daily).
// Local run: GITHUB_TOKEN=... node scripts/sync-projects.mjs

import { readFile, writeFile } from 'node:fs/promises';

const OWNER = process.env.PORTFOLIO_OWNER || 'jpat-12';
const TOPIC = 'portfolio';
const OPT_IN_FILE = '.portfolio.json';
const API = 'https://api.github.com';
const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'portfolio-sync',
  ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
};

async function gh(path) {
  const res = await fetch(API + path, { headers });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${res.status} ${path}: ${await res.text()}`);
  return res.json();
}

async function listRepos() {
  const all = [];
  for (let page = 1; ; page++) {
    const batch = await gh(`/users/${OWNER}/repos?type=owner&per_page=100&page=${page}`);
    if (!batch || batch.length === 0) break;
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

async function optInFile(repo) {
  const f = await gh(`/repos/${repo.full_name}/contents/${OPT_IN_FILE}?ref=${repo.default_branch}`);
  if (!f || !f.content) return null;
  try {
    return JSON.parse(Buffer.from(f.content, 'base64').toString('utf8'));
  } catch (e) {
    console.warn(`! ${repo.name}: ${OPT_IN_FILE} is not valid JSON, using defaults`);
    return {};
  }
}

const details = JSON.parse(await readFile('data/details.json', 'utf8').catch(() => '{}'));
const repos = await listRepos();
const out = [];
let optedIn = 0;

for (const r of repos) {
  if (r.private || r.fork) continue;
  if (r.archived) { console.log(`- skip ${r.name} (archived)`); continue; }
  const file = await optInFile(r);
  const tagged = (r.topics || []).includes(TOPIC);
  if (!file && !tagged) continue;
  if (file && file.hidden) { console.log(`- skip ${r.name} (hidden)`); continue; }

  const cur = details[r.name] || {};
  const pick = (k, fallback) => (file && file[k] !== undefined ? file[k] : cur[k] !== undefined ? cur[k] : fallback);
  const topics = (r.topics || []).filter(t => t !== TOPIC);
  out.push({
    id: pick('id', r.name.toLowerCase()),
    name: pick('name', r.name),
    description: pick('description', r.description || ''),
    highlight: pick('highlight', r.description || ''),
    context: pick('context', 'personal'),
    role: pick('role', 'Developer'),
    year: String(pick('year', (r.pushed_at || r.created_at || '').slice(0, 4))),
    status: pick('status', 'active'),
    url: r.html_url,
    demo: pick('demo', r.homepage || ''),
    platforms: pick('platforms', []),
    tags: pick('tags', [r.language, ...topics].filter(Boolean)),
    order: Number(pick('order', 999)),
    precursor_of: pick('precursor_of', undefined),
  });
  optedIn++;
  console.log(`+ ${r.name}${file ? ' (file)' : ''}${tagged ? ' (topic)' : ''}`);
}

// Manual entries: projects whose repo is private (or not on GitHub) but should still be listed.
// Mark them "manual": true in data/details.json; they are shown without a source link.
for (const [key, d] of Object.entries(details)) {
  if (!d.manual || out.some(p => p.id === (d.id || key.toLowerCase()))) continue;
  const { manual, ...rest } = d;
  out.push({ id: key.toLowerCase(), name: key, url: '', demo: '', platforms: [], tags: [], status: 'active', ...rest, order: Number(d.order ?? 999), year: String(d.year ?? '') });
  console.log(`+ ${key} (manual)`);
}

const order = { active: 0, wip: 1, legacy: 2, docs: 3, archived: 4 };
// Pinned first (lower "order" wins), then status, newest year, name.
out.sort((a, b) => a.order - b.order || (order[a.status] ?? 3) - (order[b.status] ?? 3) || b.year.localeCompare(a.year) || a.name.localeCompare(b.name));

if (optedIn === 0) {
  // Nothing has opted in yet (manual entries alone don't count): keep the committed list.
  console.log('No opted-in repos found; leaving data/projects.json unchanged.');
} else {
  await writeFile('data/projects.json', JSON.stringify(out, null, 2) + '\n');
  console.log(`Wrote ${out.length} projects.`);
}
