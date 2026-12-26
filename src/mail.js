'use strict';
// Notificări prin e-mail (SMTP). Setările stau în baza de date (pagina „Setări”), nu în fișiere de
// configurare, ca să supraviețuiască actualizărilor aplicației. Fără server SMTP nu se trimite nimic.
const nodemailer = require('nodemailer');
const { db } = require('./db');
const { tr, trd, trFor } = require('./i18n');

const KEYS = ['smtp_host', 'smtp_port', 'smtp_secure', 'smtp_user', 'smtp_pass', 'smtp_from', 'app_url'];

function getSettings() {
  const s = Object.fromEntries(KEYS.map((k) => [k, '']));
  for (const r of db.prepare('SELECT key, value FROM settings').all()) if (r.key in s) s[r.key] = r.value;
  return s;
}

function saveSettings(values) {
  const set = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const k of KEYS) if (k in values) set.run(k, String(values[k]));
}

const enabled = () => !!getSettings().smtp_host;

function open(s) {
  const port = Number(s.smtp_port) || 587;
  return nodemailer.createTransport({
    host: s.smtp_host,
    port,
    secure: s.smtp_secure === 'tls' || port === 465,
    auth: s.smtp_user ? { user: s.smtp_user, pass: s.smtp_pass } : undefined,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    // un server care acceptă conexiunea și apoi tace nu trebuie să țină în loc salvarea documentului
    socketTimeout: 20000,
  });
}
const sender = (s) => s.smtp_from || s.smtp_user || 'e-management@localhost';

// Trimite fiecărui semnatar solicitarea de semnare. Întoarce cine a fost notificat și cine nu,
// ca interfața să poată avertiza autorul; o eroare de e-mail nu anulează salvarea documentului.
// `origin` este adresa văzută în browserul unui administrator, folosită când „Adresa aplicației” nu este setată.
// `reminder` = reamintirea automată când termenul de semnare se apropie sau a trecut.
// Fiecare utilizator are `files` (PDF-urile pe care le are de semnat în acest document) și, ca înlocuitor al unei
// persoane absente, `on_behalf`.
async function sendSignRequests(doc, users, origin, { reminder = false } = {}) {
  const s = getSettings();
  const out = { disabled: !s.smtp_host, sent: [], failed: [], noEmail: [] };
  if (out.disabled) return out;
  const transport = open(s);
  const url = (s.app_url || origin).replace(/\/+$/, '');
  const day = (d) => d.split('-').reverse().join('.');
  const today = new Date().toLocaleDateString('sv-SE');
  await Promise.all(
    users.map(async (u) => {
      if (!u.email) return out.noEmail.push(u.full_name);
      // fiecare primește mesajul în limba contului lui
      const t = trFor(u.lang);
      const date = doc.doc_date ? day(doc.doc_date) : t('fără dată');
      const due = doc.sign_until ? t`  Termen de semnare: ${day(doc.sign_until)}` + (doc.sign_until < today ? t(' (depășit)') : '') + '\n' : '';
      try {
        await transport.sendMail({
          from: sender(s),
          to: { name: u.full_name, address: u.email },
          subject: `${reminder ? t('Reamintire, termen de semnare') : t('Document de semnat')}: ${doc.title}`,
          text:
            t`Bună ziua, ${u.full_name},` + '\n\n' +
            (reminder ? t('Vă reamintim că documentul de mai jos așteaptă semnătura dvs.:') : t('Este rândul dvs. să semnați un document în sistemul e-Management:')) + '\n\n' +
            `  ${doc.title}${doc.number ? t` (nr. ${doc.number})` : ''}\n` +
            t`  Data documentului: ${date}` + '\n' +
            due +
            (u.files && u.files.length ? t`  De semnat: ${u.files.join(', ')}` + '\n' : '') +
            (u.on_behalf ? t`  Semnați în locul: ${u.on_behalf} (absent)` + '\n' : '') +
            `\n` +
            t`Pași: deschideți ${url ? url + '/#notificari' : t('aplicația e-Management (secțiunea Notificări)')}, descărcați versiunea curentă a fiecărui PDF,\nsemnați-o digital și încărcați fișierul semnat în dreptul lui.` +
            '\n\n' +
            t('Acest mesaj a fost generat automat.'),
        });
        out.sent.push(u.full_name);
      } catch (e) {
        console.error(trd('E-mail netrimis către'), u.email, '-', e.message);
        out.failed.push(u.full_name);
      }
    })
  );
  transport.close();
  return out;
}

// Anunță autorul că semnarea unui PDF din document a fost refuzată (cine, de ce, ce semnături s-au anulat).
// Același format de rezultat ca sendSignRequests, ca interfața să poată arăta dacă e-mailul a plecat.
async function sendRefusal(doc, author, { name, reason, canceled, file }, origin) {
  const s = getSettings();
  const out = { disabled: !s.smtp_host, sent: [], failed: [], noEmail: [] };
  if (out.disabled) return out;
  if (!author.email) {
    out.noEmail.push(author.full_name);
    return out;
  }
  const url = (s.app_url || origin).replace(/\/+$/, '');
  const t = trFor(author.lang);
  const date = doc.doc_date ? doc.doc_date.split('-').reverse().join('.') : t('fără dată');
  const transport = open(s);
  try {
    await transport.sendMail({
      from: sender(s),
      to: { name: author.full_name, address: author.email },
      subject: t`Semnare refuzată: ${doc.title}`,
      text:
        t`Bună ziua, ${author.full_name},` + '\n\n' +
        t`${name} a refuzat să semneze un fișier din documentul dvs. în sistemul e-Management:` + '\n\n' +
        `  ${doc.title}${doc.number ? t` (nr. ${doc.number})` : ''}\n` +
        t`  Data documentului: ${date}` + '\n' +
        (file ? t`  Fișierul: ${file}` + '\n' : '') +
        `\n` +
        t('Motivul refuzului:') + `\n  ${String(reason).replace(/\n/g, '\n  ')}\n\n` +
        (canceled.length ? t`Semnăturile acestui fișier au fost anulate: ${canceled.join(', ')}.` + '\n' : '') +
        t('Semnarea fișierului stă până când îl repuneți în circulație; celelalte fișiere ale documentului își continuă semnarea.') + '\n\n' +
        t`Pași: deschideți ${url ? url + '/#notificari' : t('aplicația e-Management (secțiunea Notificări)')}, apoi fie încărcați o versiune nouă\na fișierului, fie confirmați repunerea lui în circulație fără modificări. Semnarea lui reîncepe de la primul semnatar.` +
        '\n\n' +
        t('Acest mesaj a fost generat automat.'),
    });
    out.sent.push(author.full_name);
  } catch (e) {
    console.error(trd('E-mail netrimis către'), author.email, '-', e.message);
    out.failed.push(author.full_name);
  } finally {
    transport.close();
  }
  return out;
}

// E-mail de probă din pagina „Setări”; aruncă eroarea serverului SMTP, ca adminul să o vadă.
async function sendTest(to) {
  const s = getSettings();
  const transport = open(s);
  try {
    await transport.sendMail({
      from: sender(s),
      to,
      subject: tr('e-Management: e-mail de test'),
      text: tr('Setările SMTP funcționează. Notificările de semnare vor fi trimise de la această adresă.'),
    });
  } finally {
    transport.close();
  }
}

module.exports = { KEYS, getSettings, saveSettings, enabled, sendSignRequests, sendRefusal, sendTest };
