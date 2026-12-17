// Re-stamps the ?v= cache number on css, js, fonts and manifest links in the three pages. Run after changing any of those files.
import fs from 'node:fs';
const v = new Date().toISOString().replace(/\D/g, '').slice(0, 12);
for (const f of ['index.html', 'legal.html', 'admin.html']) {
  const t = fs.readFileSync(f, 'utf8').replace(/(\.(?:css|js|webmanifest))\?v=\d+/g, `$1?v=${v}`);
  fs.writeFileSync(f, t);
}
console.log('stamped', v);
