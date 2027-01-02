// Puts one cache number (?v=) on every css, js and manifest address, so a visitor never mixes old and new files.
// The number is made from the contents of the files, so it changes only when a file changes. Running it twice changes nothing.
// It also writes the list of script files the home page loads early (modulepreload).
//   node _work/tools/stamp.mjs            the deploy runs this by itself (.github/workflows/pages.yml)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const PAGES = ['index.html', 'legal.html', 'admin.html'];
const files = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? files(d + '/' + f.name) : /\.(js|css)$/.test(f.name) ? [d + '/' + f.name] : []);
const bare = t => t.replace(/\?v=\w+/g, '');
const assets = [...files('css'), ...files('js'), 'manifest.webmanifest'].sort(), hash = crypto.createHash('sha256');
for (const f of assets) hash.update(f + '\0' + bare(fs.readFileSync(f, 'utf8')));
const v = hash.digest('hex').slice(0, 10), modules = files('js/app');
const write = (f, t) => { if (t !== fs.readFileSync(f, 'utf8')) fs.writeFileSync(f, t); };

for (const f of modules) write(f, bare(fs.readFileSync(f, 'utf8')).replace(/(from '\.\/[\w-]+\.js)'/g, `$1?v=${v}'`));

/* every module reached from the first one */
const reach = (f, seen = new Set()) => { if (!seen.has(f)) { seen.add(f); for (const m of fs.readFileSync(f, 'utf8').matchAll(/from '\.\/([\w-]+\.js)/g)) reach(path.posix.join('js/app', m[1]), seen); } return [...seen]; };
for (const f of PAGES) {
  let t = bare(fs.readFileSync(f, 'utf8')).replace(/<link rel="modulepreload"[^>]*>\n/g, '');
  const entry = (t.match(/<script type="module" src="(js\/app\/[\w-]+\.js)"/) || [])[1];
  if (entry) t = t.replace('</head>', reach(entry).map(m => `<link rel="modulepreload" href="${m}">\n`).join('') + '</head>');
  write(f, t.replace(/((?:src|href)="(?:js|css)\/[^"?]+\.(?:css|js)|href="manifest\.webmanifest)"/g, `$1?v=${v}"`));
}
console.log('stamped', v);
