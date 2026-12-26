'use strict';
// Limbile aplicației: româna (textele din cod, care sunt și cheile) și engleza (src/en.json).
//   tr`„${name}” nu este PDF`  – text în limba cererii curente (în afara unei cereri: limba implicită)
//   trd`…`                     – text în limba implicită a instalației (jurnalul de audit, consola)
//   trFor('en')`…`             – text într-o limbă anume (e-mailurile, după limba destinatarului)
// Fiecare merge și ca funcție: tr('text'). Cheia unui text cu valori are {0}, {1}… în locul lor.
// scripts/check-i18n.js verifică (și în CI) că fiecare text are traducere.
const { AsyncLocalStorage } = require('node:async_hooks');
const en = require('./en.json');

const LANGS = ['ro', 'en'];
const isLang = (v) => LANGS.includes(v);
let defaultLang = isLang(process.env.APP_LANG) ? process.env.APP_LANG : 'ro';
const als = new AsyncLocalStorage();

function render(lang, s, args) {
  const key = typeof s === 'string' ? s : s.reduce((out, part, i) => out + (i ? `{${i - 1}}` : '') + part, '');
  const msg = lang === 'en' && Object.hasOwn(en, key) ? en[key] : key;
  return args.length ? msg.replace(/\{(\d+)\}/g, (m, i) => (i in args ? args[i] : m)) : msg;
}
const currentLang = () => als.getStore()?.lang || defaultLang;
const tr = (s, ...args) => render(currentLang(), s, args);
const trd = (s, ...args) => render(defaultLang, s, args);
const trFor = (lang) => (s, ...args) => render(isLang(lang) ? lang : defaultLang, s, args);

module.exports = {
  LANGS,
  isLang,
  als,
  tr,
  trd,
  trFor,
  currentLang,
  getDefaultLang: () => defaultLang,
  setDefaultLang: (v) => {
    if (isLang(v)) defaultLang = v;
  },
};
