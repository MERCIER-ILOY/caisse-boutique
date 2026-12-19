// Règles de gestion : fonctions pures, testables avec node:test
export const TAUX_TVA = 1925; // 19,25 % en dix-millièmes (calcul entier, sans erreur flottante)

const arrondi = (x) => Math.sign(x) * Math.round(Math.abs(x)); // symétrique pour les avoirs

export function calculerTotaux(lignes) {
  const ht = lignes.reduce((s, l) => s + l.prix * l.quantite, 0);
  const tva = arrondi((ht * TAUX_TVA) / 10000);
  return { ht, tva, ttc: ht + tva }; // TTC arrondi au franc près
}

// Retourne la liste des erreurs (vide = vente acceptée)
export function verifierStock(lignes, produits) {
  const erreurs = [];
  for (const l of lignes) {
    const p = produits.find((x) => x && x.id === l.produitId);
    if (!p) erreurs.push(`Produit inconnu : ${l.produitId}`);
    else if (l.quantite > p.stock)
      erreurs.push(`Stock insuffisant pour ${p.nom} (demandé ${l.quantite}, disponible ${p.stock})`);
  }
  return erreurs;
}

export const enAlerte = (p) => p.stock <= p.seuil;

export const fcfa = (n) => new Intl.NumberFormat('fr-FR').format(n).replace(/\u202f|\u00a0/g, ' ') + ' FCFA';

export const debutJour = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export const debutSemaine = (d = new Date()) => debutJour(d) - ((d.getDay() + 6) % 7) * 86400000; // lundi

export function statistiques(ventes, lignes, maintenant = new Date()) {
  const j = debutJour(maintenant), s = debutSemaine(maintenant);
  const ca = (depuis) => ventes.filter((v) => v.date >= depuis).reduce((a, v) => a + v.totalTTC, 0);
  const semaine = new Set(ventes.filter((v) => v.date >= s).map((v) => v.id));
  const quantites = {};
  let marge = 0;
  for (const l of lignes) {
    if (!semaine.has(l.venteId)) continue;
    quantites[l.nom] = (quantites[l.nom] || 0) + l.quantite;
    marge += (l.prix - l.prixAchat) * l.quantite; // marge brute HT
  }
  const top = Object.entries(quantites).filter(([, q]) => q > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return { caJour: ca(j), caSemaine: ca(s), top, marge };
}
