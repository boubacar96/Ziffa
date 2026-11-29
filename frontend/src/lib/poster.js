import { mediaUrl } from './strapi.js';

// Affiche officielle d'une édition : champ « poster » de l'Édition (Strapi) en
// priorité, sinon l'affiche livrée avec le site pour les éditions connues.
// Pour la remplacer, il suffit de déposer la nouvelle dans admin.ziffa.sn.
const FALLBACK = {
  2027: { url: '/affiche-ziffa-2027.jpg', width: 861, height: 1080, credit: 'John Kalapo' },
};

export function editionPoster(ed, year) {
  const p = ed?.poster;
  if (p?.url) {
    return { url: mediaUrl(p.url), width: p.width || 861, height: p.height || 1080, credit: p.caption || '' };
  }
  return FALLBACK[Number(year ?? ed?.year)] || null;
}
