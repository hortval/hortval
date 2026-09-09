// URLs that must resolve, checked against the generated files.
//
// Three things no build pass covers, each of which leaves a reader stranded
// while the build prints SUCCESS:
//
//   1. `/` is served by the entry document itself, which carries `slug: /`.
//      Nothing else asserts that the root produced a page: broken-link
//      checking reads markdown, and the redirect plugin only validates its own
//      table. A `lastVersion` swap whose new entry document forgot the slug
//      builds green and serves a 404 at the root.
//
//   2. The paths search engines already hold — scripts/indexed-paths.txt.
//      Changing which version sits at the root swaps the content behind those
//      URLs, which is intended, but a page renamed between versions stops
//      existing unless a redirect carries it.
//
//   3. Every doc is reachable from a sidebar. The sidebars here are written by
//      hand, so `sidebar_position` in the front matter decides nothing on its
//      own: a page added without its line in sidebars.ts builds, renders, and
//      is linked from nowhere. Nothing 404s — the page simply cannot be found,
//      which is why no other check notices. Measured 2026-09-09: three pages
//      were in that state, one of them in the current version.

import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const site = dirname(dirname(fileURLToPath(import.meta.url)));
const build = join(site, 'build');

// trailingSlash: false — a route renders as PATH.html, and `/` as index.html.
// The redirect plugin emits real files too, so a redirected path counts: either
// way the visitor is not sent to a 404.
const resolves = (path) => {
  const clean = path.replace(/^\//, '').replace(/\/$/, '');
  return clean === ''
    ? existsSync(join(build, 'index.html'))
    : existsSync(join(build, clean + '.html')) ||
      existsSync(join(build, clean, 'index.html'));
};

let failed = false;

// 1. The front door. Read from the config Docusaurus resolved, not the source
// file, so this never becomes a second copy of the rule.
const resolved = join(site, '.docusaurus', 'docusaurus.config.mjs');
if (!existsSync(resolved)) {
  console.error('\n  ✗ No resolved config found. Run this after `docusaurus build`.');
  process.exit(1);
}
const home = (await import(pathToFileURL(resolved).href)).default?.customFields?.docsHome;

if (typeof home !== 'string') {
  console.error('\n  ✗ customFields.docsHome is missing from docusaurus.config.ts.');
  console.error('    It names the page expected at the site root.');
  failed = true;
} else if (!resolves(home)) {
  console.error(`\n  ✗ The site root (${home}) was not produced by the build.`);
  console.error('    Every visitor landing on / would get a 404.');
  console.error('    The entry document of the version served at the root');
  console.error('    (`lastVersion`) must carry `slug: /`.');
  failed = true;
} else {
  console.log(`  ✓ site root (${home}) is served by the build`);
}

// 2. The URLs already out there.
const listed = readFileSync(join(site, 'scripts', 'indexed-paths.txt'), 'utf8')
  .split('\n')
  .map((l) => l.trim())
  .filter((l) => l.startsWith('/'));

const gone = listed.filter((p) => !resolves(p));

if (gone.length) {
  console.error(`\n  ✗ ${gone.length} indexed URL(s) no longer resolve:`);
  gone.forEach((p) => console.error(`      ${p}`));
  console.error('    Anyone reaching these from a search result gets a 404.');
  console.error('    Add a redirect in docusaurus.config.ts (plugin-client-redirects),');
  console.error('    or drop the line from scripts/indexed-paths.txt if losing the');
  console.error('    URL is a decision you are making on purpose.');
  failed = true;
} else {
  console.log(`  ✓ all ${listed.length} indexed URLs still resolve`);
}

// 3. Every doc reachable from a sidebar.
//
// Read from globalData.json — Docusaurus's own resolution, after it has applied
// the sidebar files. A doc that lands in no sidebar simply has no `sidebar`
// key. Parsing sidebars.ts here instead would be a second implementation of
// the rule, free to disagree with the first.
const globalData = join(site, '.docusaurus', 'globalData.json');
if (!existsSync(globalData)) {
  console.error('\n  ✗ No globalData.json. Run this after `docusaurus build`.');
  process.exit(1);
}
const versions =
  JSON.parse(readFileSync(globalData, 'utf8'))['docusaurus-plugin-content-docs']
    ?.default?.versions ?? [];

const orphans = versions.flatMap((v) =>
  v.docs.filter((d) => !d.sidebar).map((d) => `${v.name}: ${d.id}`),
);
const totalDocs = versions.reduce((n, v) => n + v.docs.length, 0);

if (orphans.length) {
  console.error(`\n  ✗ ${orphans.length} doc(s) belong to no sidebar:`);
  orphans.forEach((d) => console.error(`      ${d}`));
  console.error('    They build and render, but nothing links to them: a reader');
  console.error('    only reaches them by knowing the URL already.');
  console.error('    Add each to sidebars.ts (or the matching');
  console.error('    versioned_sidebars/*.json), next to its section.');
  console.error('    `sidebar_position` alone does nothing — these sidebars are');
  console.error('    hand-written, not autogenerated.');
  failed = true;
} else {
  console.log(`  ✓ all ${totalDocs} docs are reachable from a sidebar`);
}

process.exit(failed ? 1 : 0);
