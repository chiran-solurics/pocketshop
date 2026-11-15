// Checks the built site (dist/) for broken internal links, missing images,
// missing anchors and the SEO tags CW1 asks for. Run after `pnpm build`.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
if (!existsSync(dist)) {
  console.error('dist/ not found. Run `pnpm build` first.');
  process.exit(1);
}

const pages = [];
const walk = (d) => readdirSync(d).forEach((f) => {
  const p = join(d, f);
  if (statSync(p).isDirectory()) walk(p);
  else if (p.endsWith('.html')) pages.push(p);
});
walk(dist);

const ids = new Map();
for (const p of pages) {
  const html = readFileSync(p, 'utf8');
  ids.set(p, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
}

const pageFor = (path) => {
  const clean = path.replace(/^\//, '');
  const options = [join(dist, clean), join(dist, clean, 'index.html'), join(dist, `${clean}.html`)];
  return options.find((o) => existsSync(o) && statSync(o).isFile());
};

const errors = [];
for (const p of pages) {
  const html = readFileSync(p, 'utf8');
  const rel = p.slice(dist.length);
  const refs = [...html.matchAll(/\s(?:href|src)="([^"]+)"/g), ...html.matchAll(/\ssrcset="([^"]+)"/g)]
    .flatMap((m) => (m[0].includes('srcset') ? m[1].split(',').map((s) => s.trim().split(' ')[0]) : [m[1]]));

  for (const ref of refs) {
    if (/^(https?:|mailto:|tel:|data:)/.test(ref)) continue;
    const [path, hash] = ref.split('#');
    const target = path === '' ? p : pageFor(path);
    if (!target) { errors.push(`${rel}: missing file ${ref}`); continue; }
    if (hash && target.endsWith('.html') && !ids.get(target)?.has(hash)) errors.push(`${rel}: missing anchor ${ref}`);
  }

  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\salt(=|[\s>/])/.test(m[0])) errors.push(`${rel}: image without alt text: ${m[0].slice(0, 80)}`);
  }
  for (const [label, re] of [
    ['title', /<title>[^<]+<\/title>/],
    ['meta description', /<meta name="description" content="[^"]{50,}"/],
    ['favicon', /<link rel="icon"/],
    ['social preview image', /<meta property="og:image" content="[^"]+"/],
    ['lang attribute', /<html lang="en"/],
  ]) {
    if (!re.test(html)) errors.push(`${rel}: no ${label}`);
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`OK: ${pages.length} pages, no broken links, every image has alt text, SEO tags present.`);
