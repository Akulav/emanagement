'use strict';
// Verifică traducerile: fiecare text trecut prin tr / trd / trFor / fail are o intrare în engleză (public/en.js pentru
// interfață, src/en.json pentru server), cu aceleași {0}, {1}…, și nu rămân intrări nefolosite.
//   node scripts/check-i18n.js          (rulat și în CI)
//   node scripts/check-i18n.js --keys server|ui    afișează textele găsite, câte unul pe rând (JSON)
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('@babel/parser'); // vine împreună cu Vue

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

function walk(node, fn) {
  if (!node || typeof node.type !== 'string') return;
  fn(node);
  for (const [k, v] of Object.entries(node)) {
    if (k === 'loc' || k.endsWith('Comments')) continue;
    for (const x of Array.isArray(v) ? v : [v]) if (x && typeof x === 'object') walk(x, fn);
  }
}
// textele posibile ale unei expresii: 'a', c ? 'a' : 'b', x || 'a', 'a' + 'b'
function literals(n) {
  if (!n) return [];
  if (n.type === 'StringLiteral') return [n.value];
  if (n.type === 'ConditionalExpression') return [...literals(n.consequent), ...literals(n.alternate)];
  if (n.type === 'LogicalExpression') return literals(n.right);
  if (n.type === 'BinaryExpression') {
    const [a, b] = [literals(n.left), literals(n.right)];
    return a.length === 1 && b.length === 1 ? [a[0] + b[0]] : [];
  }
  return [];
}
const tagKey = (q) => q.quasis.reduce((out, x, i) => out + (i ? `{${i - 1}}` : '') + x.value.cooked, '');
const isTr = (c) => (c.type === 'Identifier' && ['tr', 'trd', 't'].includes(c.name)) || (c.type === 'CallExpression' && c.callee.name === 'trFor');

function collect(code, add) {
  walk(parse(code, { sourceType: 'unambiguous' }).program, (n) => {
    if (n.type === 'TaggedTemplateExpression' && isTr(n.tag)) add(tagKey(n.quasi));
    if (n.type === 'CallExpression') {
      if (isTr(n.callee)) literals(n.arguments[0]).forEach(add);
      if (['fail', 'refuse'].includes(n.callee.name)) literals(n.arguments[1]).forEach(add);
      if (n.callee.name === 'bad') literals(n.arguments[0]).forEach(add);
    }
  });
}

const server = new Set();
const ui = new Set();
for (const f of fs.readdirSync(path.join(ROOT, 'src'))) if (f.endsWith('.js') && f !== 'i18n.js') collect(read('src/' + f), (k) => server.add(k));

// textele traduse la afișare, nu acolo unde sunt scrise
for (const f of ['server', 'mcp']) walk(parse(read(`src/${f}.js`)).program, (n) => {
  if (n.type === 'CallExpression') {
    const c = n.callee;
    // acțiunile din jurnal
    if (c.name === 'audit') literals(n.arguments[1]).forEach((k) => ui.add(k));
    if (c.type === 'MemberExpression' && c.object.name === 'auditInsert') literals(n.arguments[2]).forEach((k) => ui.add(k));
  }
  if (n.type === 'VariableDeclarator' && n.id.name === 'ABSENCE_KINDS') for (const x of n.init.elements) ui.add(x.value), server.add(x.value);
});
walk(parse(read('src/db.js')).program, (n) => {
  if (n.type === 'VariableDeclarator' && n.id.name === 'seed') walk(n.init, (x) => x.type === 'StringLiteral' && !x.value.startsWith('#') && server.add(x.value));
});
walk(parse(read('src/pdfsig.js')).program, (n) => {
  if (n.type === 'NewExpression' && n.callee.name === 'Error') literals(n.arguments[0]).forEach((k) => server.add(k));
});
walk(parse(read('src/mcp.js')).program, (n) => {
  if (n.type === 'ObjectProperty' && ['title', 'description'].includes(n.key.name)) literals(n.value).forEach((k) => server.add(k));
  if (n.type === 'CallExpression' && n.callee.name === 'idsSchema') literals(n.arguments[0]).forEach((k) => server.add(k));
  if (n.type === 'VariableDeclarator' && n.id.name === 'INSTRUCTIONS') literals(n.init).forEach((k) => server.add(k));
});

// interfața: codul, plus expresiile din șabloane (tr('…') scris în textul HTML)
const app = read('public/app.js');
collect(app, (k) => ui.add(k));
walk(parse(app, { sourceType: 'module' }).program, (n) => {
  if (n.type !== 'TemplateLiteral') return;
  const text = n.quasis.map((q) => q.value.cooked).join('0');
  for (const m of text.matchAll(/\btr\('((?:[^'\\]|\\.)*)'/g)) ui.add(m[1].replace(/\\(.)/g, '$1'));
});

if (process.argv[2] === '--keys') {
  for (const k of process.argv[3] === 'server' ? server : ui) console.log(JSON.stringify(k));
  process.exit(0);
}
const uiEn = Function(read('public/en.js').replace('export default', 'return'))();
const serverEn = JSON.parse(read('src/en.json'));
const holes = (s) => [...new Set(s.match(/\{\d+\}/g) || [])].sort().join();
let problems = 0;
const report = (...a) => (problems++, console.error(...a));
for (const [name, keys, en] of [['public/en.js', ui, uiEn], ['src/en.json', server, serverEn]]) {
  for (const k of keys) {
    if (!/\p{L}{2}/u.test(k)) continue;
    if (!Object.hasOwn(en, k)) report(`${name}: lipsește ${JSON.stringify(k)}`);
    else if (holes(k) !== holes(en[k])) report(`${name}: valorile diferă la ${JSON.stringify(k)}`);
  }
  for (const k of Object.keys(en)) if (!keys.has(k)) report(`${name}: nefolosit ${JSON.stringify(k)}`);
  console.log(`${name}: ${Object.keys(en).length} texte`);
}
process.exit(problems ? 1 : 0);
