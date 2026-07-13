import { getTransport, MAIL_TO, MAIL_FROM, esc, headerSafe, emailLayout, infoTable, messageBlock, noteBox, sendConfirmation } from '../../lib/mailer.js';
import { checkRateLimit, clientIp } from '../../lib/ratelimit.js';

const langFromReferer = (request) => (/\/en(\/|$|\?)/.test(request.headers.get('referer') || '') ? 'en' : 'fr');

export const prerender = false;

function json(obj, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...extraHeaders } });
}

export async function POST({ request, clientAddress }) {
  try {
    const rl = checkRateLimit(clientIp(request, clientAddress));
    if (!rl.ok) return json({ ok: false, error: 'Trop de tentatives. Réessayez dans quelques minutes.' }, 429, { 'Retry-After': String(rl.retryAfter) });

    const form = await request.formData();
    if ((form.get('website') || '').toString().trim()) return json({ ok: true }); // honeypot
    const f = (k) => (form.get(k) || '').toString().trim();
    const type = f('type') === 'newsletter' ? 'newsletter' : 'contact';

    const transport = getTransport();
    if (!transport) {
      console.error('[contact] SMTP non configuré');
      return json({ ok: false, error: "Le service d'envoi n'est pas encore configuré. Réessayez plus tard ou écrivez à festival@ziffa.sn." }, 503);
    }

    if (type === 'newsletter') {
      const email = f('email');
      if (!email) return json({ ok: false, error: 'Merci d’indiquer votre email.' }, 400);
      await transport.sendMail({
        from: MAIL_FROM, to: MAIL_TO, replyTo: headerSafe(email),
        subject: '📰 Nouvelle inscription newsletter — ZIFFA',
        html: `<p style="font-family:sans-serif">Nouvel abonné à la newsletter :</p><p style="font-family:sans-serif;font-size:16px"><b>${esc(email)}</b></p>`,
      });
      const nlLang = langFromReferer(request);
      const nlEn = nlLang === 'en';
      try {
        await sendConfirmation(transport, {
          to: email, lang: nlLang,
          subject: nlEn ? 'You are subscribed to the ZIFFA newsletter' : 'Inscription à la newsletter ZIFFA confirmée',
          badge: nlEn ? 'Subscription confirmed' : 'Inscription confirmée',
          title: nlEn ? 'Thank you!' : 'Merci !',
          intro: nlEn
            ? 'You are now subscribed to the ZIFFA newsletter. You will receive our news about the festival.'
            : 'Vous êtes bien inscrit·e à la newsletter du ZIFFA. Vous recevrez nos actualités sur le festival.',
        });
      } catch (e) { console.error('[newsletter] confirmation non envoyée :', e.message); }
      return json({ ok: true });
    }

    // type === 'contact'
    const name = f('name');
    const email = f('email');
    const message = f('message');
    const missing = [];
    if (!name) missing.push('Nom');
    if (!email) missing.push('Email');
    if (!message) missing.push('Message');
    if (missing.length) return json({ ok: false, error: 'Champs obligatoires manquants : ' + missing.join(', ') }, 400);

    const html = emailLayout({
      barColor: '#E8B547', pillBg: '#EAF3DE', pillText: '#1A4527',
      badge: 'Nouveau message de contact',
      title: `${name} vous a écrit`,
      subtitle: 'Reçu via le formulaire de contact du site',
      preheader: message.slice(0, 90),
      content:
        infoTable([['Nom', name], ['Email', email], ['Sujet', f('subject')]]) +
        messageBlock('Message', message) +
        noteBox(`Répondez directement à cet email pour écrire à ${name}.`),
    });

    await transport.sendMail({
      from: MAIL_FROM, to: MAIL_TO, replyTo: headerSafe(email),
      subject: headerSafe(`✉️ Contact — ${f('subject') || 'Message'} (${name})`),
      html,
    });

    // Accusé de réception à l'expéditeur (best-effort).
    const lang = langFromReferer(request);
    const en = lang === 'en';
    try {
      await sendConfirmation(transport, {
        to: email, lang,
        subject: en ? 'Received — your message to ZIFFA' : 'Bien reçu — votre message au ZIFFA',
        badge: en ? 'Message received' : 'Message bien reçu',
        title: en ? `Thank you, ${name}!` : `Merci, ${name} !`,
        intro: en
          ? 'We have received your message and will get back to you as soon as possible.'
          : 'Nous avons bien reçu votre message et vous répondrons dès que possible.',
        rows: f('subject') ? [[en ? 'Subject' : 'Sujet', f('subject')]] : [],
      });
    } catch (e) { console.error('[contact] confirmation non envoyée :', e.message); }

    return json({ ok: true });
  } catch (err) {
    console.error('[contact] erreur :', err);
    return json({ ok: false, error: 'Erreur serveur. Réessayez plus tard.' }, 500);
  }
}
