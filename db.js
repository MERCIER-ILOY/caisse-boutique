// IndexedDB : accès aux données (version 2 du schéma)
import { calculerTotaux, verifierStock } from './regles.js';

const NOM = 'caisse-boutique', VERSION = 2;
const STORES = ['produits', 'ventes', 'lignes_vente', 'approvisionnements'];
let _db;

export function ouvrir() {
  return (_db ??= new Promise((ok, ko) => {
    const r = indexedDB.open(NOM, VERSION);
    r.onupgradeneeded = (e) => {
      const d = r.result, t = r.transaction;
      if (e.oldVersion < 1) { // schéma v1
        d.createObjectStore('produits', { keyPath: 'id' });
        d.createObjectStore('ventes', { keyPath: 'id', autoIncrement: true });
        d.createObjectStore('lignes_vente', { keyPath: 'id', autoIncrement: true }).createIndex('par_vente', 'venteId');
      }
      if (e.oldVersion < 2) { // migration v1 → v2
        d.createObjectStore('approvisionnements', { keyPath: 'id', autoIncrement: true }).createIndex('par_produit', 'produitId');
        t.objectStore('ventes').createIndex('par_date', 'date');
        t.objectStore('produits').openCursor().onsuccess = (ev) => { // catégorie par défaut
          const c = ev.target.result;
          if (c) { const p = c.value; p.categorie ??= 'Divers'; c.update(p); c.continue(); }
        };
      }
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  }));
}

const prom = (r) => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
const fin = (tx) => new Promise((ok, ko) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => ko(tx.error); });

export async function tous(nom) {
  return prom((await ouvrir()).transaction(nom).objectStore(nom).getAll());
}

export async function initialiser() {
  if ((await tous('produits')).length) return;
  const { produits } = await (await fetch('donnees.json')).json();
  const tx = (await ouvrir()).transaction('produits', 'readwrite');
  produits.forEach((p) => tx.objectStore('produits').put(p));
  await fin(tx);
}

// Vente + lignes + baisse des stocks dans UNE seule transaction
export async function encaisser({ lignes, mode, vendeur, origine = null }) {
  const d = await ouvrir();
  return new Promise((ok, ko) => {
    const tx = d.transaction(['produits', 'ventes', 'lignes_vente'], 'readwrite');
    const P = tx.objectStore('produits');
    let venteId;
    tx.oncomplete = () => ok(venteId);
    tx.onabort = () => ko(tx.error || new Error('Vente annulée'));
    Promise.all(lignes.map((l) => prom(P.get(l.produitId)))).then((ps) => {
      const erreurs = verifierStock(lignes, ps);
      if (erreurs.length) { ko(new Error(erreurs.join('\n'))); tx.abort(); return; }
      const t = calculerTotaux(lignes);
      const vente = { date: Date.now(), mode, vendeur, totalHT: t.ht, tva: t.tva, totalTTC: t.ttc, origine };
      prom(tx.objectStore('ventes').add(vente)).then((id) => {
        venteId = id;
        lignes.forEach((l, i) => {
          tx.objectStore('lignes_vente').add({ venteId: id, produitId: l.produitId, nom: l.nom, quantite: l.quantite, prix: l.prix, prixAchat: l.prixAchat });
          ps[i].stock -= l.quantite; // quantité négative (avoir) = remise en stock
          P.put(ps[i]);
        });
      });
    }).catch((e) => { ko(e); tx.abort(); });
  });
}

// Une vente validée ne se modifie pas : on l'annule par une vente d'avoir
export async function annuler(id) {
  const ventes = await tous('ventes');
  const v = ventes.find((x) => x.id === id);
  if (!v || v.origine || ventes.some((x) => x.origine === id)) throw new Error('Cette vente ne peut pas être annulée.');
  const ls = (await tous('lignes_vente')).filter((l) => l.venteId === id);
  return encaisser({ lignes: ls.map((l) => ({ ...l, quantite: -l.quantite })), mode: v.mode, vendeur: v.vendeur, origine: id });
}

export async function approvisionner({ produitId, quantite, prixAchat, fournisseur }) {
  const tx = (await ouvrir()).transaction(['produits', 'approvisionnements'], 'readwrite');
  const p = await prom(tx.objectStore('produits').get(produitId));
  p.stock += quantite;
  p.prixAchat = prixAchat;
  tx.objectStore('produits').put(p);
  tx.objectStore('approvisionnements').add({ produitId, quantite, prixAchat, fournisseur, date: Date.now() });
  await fin(tx);
}

export async function exporter() {
  const o = {};
  for (const n of STORES) o[n] = await tous(n);
  return o;
}

export async function importer(o) {
  const tx = (await ouvrir()).transaction(STORES, 'readwrite');
  for (const n of STORES) {
    const s = tx.objectStore(n);
    s.clear();
    (o[n] || []).forEach((x) => s.put(x));
  }
  await fin(tx);
}
