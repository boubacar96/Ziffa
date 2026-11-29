import { mediaUrl } from './strapi.js';

// Affiche officielle d'une édition : champ « poster » de l'Édition (Strapi) en
// priorité, sinon une affiche livrée avec le site (FALLBACK, par année).
// Sans affiche, l'accueil et la page Édition gardent leur mise en page habituelle.
//
// 2027 : affiche retirée le 2026-11-29 à la demande du client (pas encore
// finalisée avec le graphiste). Pour la publier : la déposer dans le champ
// « poster » de l'Édition 2027 sur admin.ziffa.sn, puis publier.
const FALLBACK = {};

export function editionPoster(ed, year) {
  const p = ed?.poster;
  if (p?.url) {
    return { url: mediaUrl(p.url), width: p.width || 861, height: p.height || 1080, credit: p.caption || '' };
  }
  return FALLBACK[Number(year ?? ed?.year)] || null;
}
