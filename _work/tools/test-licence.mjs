import { freeLicence } from './licence.mjs';
const cases = [
  ['Public domain', true], ['CC0', true], ['CC BY 4.0', true], ['CC BY-SA 3.0', true], ['CC BY 2.5', true], ['PD-old-100', true],
  ['GFDL', false], ['GFDL 1.2', false], ['Free Art License', false], ['FAL 1.3', false], ['CC BY-NC 4.0', false], ['CC BY-ND 2.0', false],
  ['CC BY-NC-SA 3.0', false], ['Fair use', false], ['All rights reserved', false], ['Unclear', false], ['', false],
];
let bad = 0;
for (const [lic, want] of cases) { const got = freeLicence({ lic, copyrighted: 'False' }); if (got !== want) { console.log('WRONG', JSON.stringify(lic), 'got', got, 'want', want); bad++; } }
console.log(cases.length - bad, 'of', cases.length, 'licence cases correct');
process.exit(bad ? 1 : 0);
