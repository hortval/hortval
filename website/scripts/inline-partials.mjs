// Replaces each imported Markdown partial with its text, in an exported copy of the
// docs, then removes the partials themselves.
//
// The command reference is generated into docs/reference/_cli/ and included where a
// page needs it (`import X from '../reference/_cli/x.md';` then `<X />`). The site
// renders that; the raw export under /markdown/ and llms-full.txt would show the
// import line instead of the text. Run on the export directory, never on docs/.
//
//   node website/scripts/inline-partials.mjs website/build/markdown
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
if (!root || !fs.existsSync(root)) {
  console.error('usage: inline-partials.mjs <exported markdown directory>');
  process.exit(1);
}

const isPartial = (p) => path.relative(root, p).split(path.sep).some((s) => s.startsWith('_'));
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.mdx?$/.test(e.name)) files.push(p);
  }
})(root);

const importRe = /^import (\w+) from '(\.{1,2}\/[^']+\.mdx?)';\n/gm;
let inlined = 0;
for (const f of files.filter((p) => !isPartial(p))) {
  let src = fs.readFileSync(f, 'utf8');
  const parts = new Map();
  for (const [, name, rel] of src.matchAll(importRe)) {
    const target = path.resolve(path.dirname(f), rel);
    if (!fs.existsSync(target)) {
      console.error(`${f}: ${rel} not found`);
      process.exit(1);
    }
    parts.set(name, fs.readFileSync(target, 'utf8').trimEnd());
  }
  if (parts.size === 0) continue;
  src = src.replace(importRe, '');
  // MDX comments are for whoever edits the source, not for a reader of the export.
  src = src.replace(/^\{\/\*[\s\S]*?\*\/\}\n+/gm, '');
  for (const [name, text] of parts) {
    const use = new RegExp(`^<${name} />$`, 'gm');
    src = src.replace(use, () => text);
  }
  const left = src.match(/^<[A-Z]\w* \/>$/m);
  if (left) {
    console.error(`${f}: ${left[0]} has no import`);
    process.exit(1);
  }
  fs.writeFileSync(f, src);
  inlined += parts.size;
}

// The partials are not pages: drop them from the export.
for (const f of files.filter(isPartial)) fs.rmSync(f);
for (const d of fs.readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((e) => e.isDirectory() && e.name.startsWith('_'))
  .map((e) => path.join(e.parentPath ?? e.path, e.name))) {
  fs.rmSync(d, { recursive: true, force: true });
}
console.log(`inline-partials: ${inlined} inclusion(s) replaced, partials removed`);
