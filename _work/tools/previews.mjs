// Writes js/app/previews.js: a very small copy of every work's picture, kept inside the script, so a soft picture shows at once
// while the real one is on its way. Run it after build-images.mjs, then run stamp.mjs.
//   node _work/tools/previews.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import sharp from 'sharp';
const box = { window: {} }; vm.runInNewContext(fs.readFileSync('js/images.js', 'utf8'), box);
const stems = [...new Set(Object.entries(box.window.IMGS).filter(([k]) => k[0] === 'p').map(([, e]) => e.s))].sort();
const rows = await Promise.all(stems.map(async s => [s.replace('img/w/', ''), (await sharp(`${s}-480.webp`).resize(20, 20, { fit: 'inside' }).webp({ quality: 30, effort: 6, smartSubsample: true }).toBuffer()).toString('base64')]));
const t = '// Made by _work/tools/previews.mjs. A very small copy of each picture, shown while the real one loads.\nexport const PREVIEWS = ' + JSON.stringify(Object.fromEntries(rows), null, 0).replace(/","/g, '",\n"') + ';\n';
fs.writeFileSync('js/app/previews.js', t); console.log(rows.length, 'previews,', Math.round(t.length / 1024), 'KB');
