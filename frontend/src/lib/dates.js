// Dates d'édition, partagées FR/EN (accueil).
// Les dates Strapi arrivent en « AAAA-MM-JJ » : on les lit en UTC pour qu'aucun
// fuseau ne décale le jour.

const LOCALES = { fr: 'fr-FR', en: 'en-GB' };

function parts(iso, lang) {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  const month = d.toLocaleDateString(LOCALES[lang] || LOCALES.fr, { month: 'long', timeZone: 'UTC' });
  return { day: d.getUTCDate(), month, monthIdx: d.getUTCMonth(), year: d.getUTCFullYear() };
}

// « 17–21 novembre 2027 », « 28 novembre – 2 décembre 2027 », « 17 November 2027 »…
export function formatDateRange(start, end, lang = 'fr') {
  const a = start && parts(start, lang);
  if (!a) return '';
  const b = end && end !== start ? parts(end, lang) : null;
  if (!b) return `${a.day} ${a.month} ${a.year}`;
  if (a.year !== b.year) return `${a.day} ${a.month} ${a.year} – ${b.day} ${b.month} ${b.year}`;
  if (a.monthIdx !== b.monthIdx) return `${a.day} ${a.month} – ${b.day} ${b.month} ${b.year}`;
  return `${a.day}–${b.day} ${a.month} ${a.year}`;
}

// Forme rédigée : « du 17 au 21 novembre 2027 », « du 28 novembre au 2 décembre 2027 »,
// « from 17 to 21 November 2027 », « le 17 novembre 2027 »…
export function formatDateRangeLong(start, end, lang = 'fr') {
  const a = start && parts(start, lang);
  if (!a) return '';
  const b = end && end !== start ? parts(end, lang) : null;
  const en = lang === 'en';
  if (!b) return en ? `on ${a.day} ${a.month} ${a.year}` : `le ${a.day} ${a.month} ${a.year}`;
  const from = a.year !== b.year ? `${a.day} ${a.month} ${a.year}` : a.monthIdx !== b.monthIdx ? `${a.day} ${a.month}` : `${a.day}`;
  return en ? `from ${from} to ${b.day} ${b.month} ${b.year}` : `du ${from} au ${b.day} ${b.month} ${b.year}`;
}

// « 2ᵉ édition » / « 1ʳᵉ édition » ; « 2nd edition » / « 1st edition ».
export function editionOrdinal(n, lang = 'fr') {
  const num = Number(n);
  if (!Number.isInteger(num) || num < 1) return '';
  if (lang === 'en') {
    const suffix = num % 100 >= 11 && num % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[num % 10] || 'th');
    return `${num}${suffix} edition`;
  }
  return num === 1 ? '1ʳᵉ édition' : `${num}ᵉ édition`;
}

// Vrai tant que la dernière journée de l'édition n'est pas terminée.
export function isUpcomingOrOngoing(start, end) {
  const last = end || start;
  if (!last) return false;
  const t = new Date(`${last}T23:59:59Z`).getTime();
  return !Number.isNaN(t) && t >= Date.now();
}

