import { mediaUrl } from './strapi.js';

// Affiche officielle d'une édition : champ « poster » de l'Édition (Strapi) en
// priorité, sinon une affiche livrée avec le site (FALLBACK, par année).
// Sans affiche, l'accueil et la page Édition gardent leur mise en page habituelle.
//
// 2027 : version finale du graphiste (2026-11-30). Pour la remplacer, déposer
// la nouvelle dans le champ « poster » de l'Édition 2027 sur admin.ziffa.sn.
const FALLBACK = {
  2027: { url: '/affiche-ziffa-2027.webp', width: 1122, height: 1402, credit: 'John Kalapo' },
};

export function editionPoster(ed, year) {
  const p = ed?.poster;
  if (p?.url) {
    return { url: mediaUrl(p.url), width: p.width || 861, height: p.height || 1080, credit: p.caption || '' };
  }
  return FALLBACK[Number(year ?? ed?.year)] || null;
}
