import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculerTotaux, verifierStock, enAlerte, debutSemaine, statistiques } from '../commun/regles.js';

const produits = [
  { id: 'A01', nom: 'Pain', stock: 40, seuil: 10 }, { id: 'A02', nom: 'Sucre', stock: 12, seuil: 5 },
  { id: 'A03', nom: 'Sardines', stock: 30, seuil: 10 }, { id: 'A04', nom: 'Eau', stock: 24, seuil: 12 },
  { id: 'A06', nom: 'Lait concentré', stock: 9, seuil: 6 },
];
const panier = [{ produitId: 'A01', prix: 200, quantite: 10 }, { produitId: 'A02', prix: 1000, quantite: 2 },
  { produitId: 'A03', prix: 500, quantite: 4 }, { produitId: 'A04', prix: 500, quantite: 6 }];

test('cas imposé : HT 9 000, TVA 1 733, TTC 10 733', () => {
  assert.deepEqual(calculerTotaux(panier), { ht: 9000, tva: 1733, ttc: 10733 });
});

test('vente acceptée puis aucune alerte de stock', () => {
  assert.deepEqual(verifierStock(panier, produits), []);
  const apres = Object.fromEntries(panier.map((l) => [l.produitId, produits.find((p) => p.id === l.produitId).stock - l.quantite]));
  assert.deepEqual(apres, { A01: 30, A02: 10, A03: 26, A04: 18 });
  assert.equal(enAlerte({ stock: 18, seuil: 12 }), false);
  assert.equal(enAlerte({ stock: 12, seuil: 12 }), true);
});

test('10 laits concentrés refusés (stock 9)', () => {
  assert.equal(verifierStock([{ produitId: 'A06', quantite: 10 }], produits).length, 1);
});

test('avoir : quantités négatives, totaux opposés', () => {
  const t = calculerTotaux(panier.map((l) => ({ ...l, quantite: -l.quantite })));
  assert.deepEqual(t, { ht: -9000, tva: -1733, ttc: -10733 });
});

test('la semaine commence le lundi', () => {
  assert.equal(new Date(debutSemaine(new Date(2026, 11, 19))).getDay(), 1); // samedi 19/12/2026
});

test('statistiques : CA, marge et top produits', () => {
  const now = new Date(2026, 11, 19, 12);
  const ventes = [{ id: 1, date: now.getTime(), totalTTC: 10733 }];
  const lignes = [{ venteId: 1, nom: 'Pain', quantite: 10, prix: 200, prixAchat: 150 }];
  const s = statistiques(ventes, lignes, now);
  assert.equal(s.caJour, 10733);
  assert.equal(s.marge, 500);
  assert.deepEqual(s.top, [['Pain', 10]]);
});
