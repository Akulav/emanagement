// Limba interfeței: româna (textele din cod, care sunt și cheile) sau engleza (public/en.js).
//   tr('text')            tr('„{0}” a fost semnat', nume)            tr`„${nume}” a fost semnat`
// Ordinea alegerii: limba aleasă pe acest calculator, apoi limba implicită a instalației (/lang.js).
// Schimbarea limbii reîncarcă pagina, deci textele calculate o singură dată la încărcare sunt corecte.
// scripts/check-i18n.js verifică (și în CI) că fiecare text are traducere.
export const LANGS = [
  ['ro', 'Română'],
  ['en', 'English'],
];
const valid = (v) => LANGS.some((l) => l[0] === v);
const KEY = 'em.lang';
function stored() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
export const defaultLang = valid(window.EM_DEFAULT_LANG) ? window.EM_DEFAULT_LANG : 'ro';
export const lang = valid(stored()) ? stored() : defaultLang;
export const locale = lang === 'en' ? 'en-GB' : 'ro-RO';
document.documentElement.lang = lang;

// întoarce true dacă alegerea s-a putut păstra (altfel o reîncărcare nu ar schimba nimic)
export function storeLang(v) {
  try {
    localStorage.setItem(KEY, v);
    return true;
  } catch {
    return false;
  }
}

const dict = lang === 'en' ? (await import('./en.js')).default : {};
export function tr(s, ...args) {
  const key = typeof s === 'string' ? s : s.reduce((out, part, i) => out + (i ? `{${i - 1}}` : '') + part, '');
  const msg = Object.hasOwn(dict, key) ? dict[key] : key;
  return args.length ? msg.replace(/\{(\d+)\}/g, (m, i) => (i in args ? args[i] : m)) : msg;
}
