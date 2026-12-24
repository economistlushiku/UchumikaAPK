// Copies firestore.rules into the app, so the household head can copy the current rules from Settings.
import fs from 'fs';
const r = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
fs.writeFileSync(new URL('../src/rules.js', import.meta.url), '// generated from firestore.rules by scripts/rules.mjs\nexport const RULES = ' + JSON.stringify(r) + ';\n');
