import * as db from './commun/db.js';
import { calculerTotaux, enAlerte, fcfa, statistiques } from './commun/regles.js';

const $ = (s) => document.querySelector(s);
// Toute donnée affichée passe par esc() : jamais d'innerHTML brut
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let vue = 'caisse', recherche = '', produits = [], vendeur = 'Vendeur';
const panier = new Map(); // code produit -> quantité

const lignesPanier = () => [...panier].map(([id, quantite]) => {
  const p = produits.find((x) => x.id === id);
  return { produitId: id, nom: p.nom, quantite, prix: p.prixVente, prixAchat: p.prixAchat };
});

const vues = {
  caisse() {
    const q = recherche.toLowerCase();
    const liste = produits.filter((p) => p.nom.toLowerCase().includes(q) || p.id.toLowerCase().includes(q));
    const lignes = lignesPanier(), t = calculerTotaux(lignes);
    return `<input id="rech" type="search" placeholder="Rechercher un nom ou un code" value="${esc(recherche)}" autocomplete="off">
    <ul class="liste">${liste.map((p) => `<li><span>${esc(p.id)} · ${esc(p.nom)}<small class="${enAlerte(p) ? 'bas' : ''}">${fcfa(p.prixVente)} HT · stock ${p.stock}</small></span>
      <button data-act="add" data-id="${esc(p.id)}" aria-label="Ajouter ${esc(p.nom)}">+</button></li>`).join('') || '<li class="vide">Aucun article trouvé.</li>'}</ul>
    <h2>Panier</h2>
    <ul class="liste">${lignes.map((l) => `<li><span>${esc(l.nom)}<small>${fcfa(l.prix)} × ${l.quantite}</small></span>
      <span><input type="number" min="1" value="${l.quantite}" data-act="qte" data-id="${esc(l.produitId)}" aria-label="Quantité ${esc(l.nom)}">
      <button class="sec" data-act="del" data-id="${esc(l.produitId)}" aria-label="Retirer ${esc(l.nom)}">✕</button></span></li>`).join('') || '<li class="vide">Le panier est vide. Touchez + pour ajouter un article.</li>'}</ul>
    <div class="total"><p><span>Total HT</span><span>${fcfa(t.ht)}</span></p><p><span>TVA 19,25 %</span><span>${fcfa(t.tva)}</span></p>
      <p class="ttc"><span>Total TTC</span><span>${fcfa(t.ttc)}</span></p></div>
    <input id="vendeur" value="${esc(vendeur)}" aria-label="Nom du vendeur">
    <div class="paiement"><button data-act="payer" data-mode="Espèces" ${panier.size ? '' : 'disabled'}>Espèces</button>
      <button data-act="payer" data-mode="Mobile Money" ${panier.size ? '' : 'disabled'}>Mobile Money</button></div>`;
  },

  stock() {
    return `<h2>Stock</h2><ul class="liste">${produits.map((p) => `<li><span>${esc(p.id)} · ${esc(p.nom)}<small>Seuil ${p.seuil} · achat ${fcfa(p.prixAchat)}</small></span>
      <b class="${enAlerte(p) ? 'bas' : ''}">${p.stock}${enAlerte(p) ? ' ⚠ stock bas' : ''}</b></li>`).join('')}</ul>
    <h2>Approvisionnement</h2><div class="grille" id="appro">
      <select id="a-prod">${produits.map((p) => `<option value="${esc(p.id)}">${esc(p.id)} · ${esc(p.nom)}</option>`).join('')}</select>
      <input id="a-qte" type="number" min="1" placeholder="Quantité reçue">
      <input id="a-prix" type="number" min="0" placeholder="Prix d'achat unitaire (FCFA)">
      <input id="a-four" placeholder="Fournisseur">
      <button data-act="appro">Enregistrer l'entrée de stock</button></div>`;
  },

  async ventes() {
    const ventes = (await db.tous('ventes')).sort((a, b) => b.date - a.date).slice(0, 40);
    const annulees = new Set(ventes.filter((v) => v.origine).map((v) => v.origine));
    return `<h2>Dernières ventes</h2><ul class="liste">${ventes.map((v) => `<li><span>N° ${v.id} · ${new Date(v.date).toLocaleString('fr-FR')}
      <small>${esc(v.mode)} · ${esc(v.vendeur)}${v.origine ? ` · avoir de la vente ${v.origine}` : annulees.has(v.id) ? ' · annulée' : ''}</small></span>
      <span><b>${fcfa(v.totalTTC)}</b> <button class="sec" data-act="ticket" data-id="${v.id}">Ticket</button>
      ${v.origine || annulees.has(v.id) ? '' : `<button class="sec" data-act="annuler" data-id="${v.id}">Annuler</button>`}</span></li>`).join('') || '<li class="vide">Aucune vente pour le moment.</li>'}</ul>`;
  },

  async stats() {
    const s = statistiques(await db.tous('ventes'), await db.tous('lignes_vente'));
    return `<h2>Chiffre d'affaires</h2><div class="grille">
      <div class="total">Aujourd'hui<div class="chiffre">${fcfa(s.caJour)}</div></div>
      <div class="total">Cette semaine<div class="chiffre">${fcfa(s.caSemaine)}</div></div>
      <div class="total">Marge brute de la semaine (HT)<div class="chiffre">${fcfa(s.marge)}</div></div></div>
      <h2>Produits les plus vendus (semaine)</h2><ul class="liste">${s.top.map(([n, q]) => `<li><span>${esc(n)}</span><b>${q}</b></li>`).join('') || '<li class="vide">Pas encore de ventes cette semaine.</li>'}</ul>`;
  },

  donnees() {
    return `<h2>Sauvegarde</h2><div class="grille"><button data-act="export">Exporter toutes les données (JSON)</button>
      <label class="sec">Importer une sauvegarde<input id="imp" type="file" accept="application/json"></label></div>
      <p class="vide">L'import remplace toutes les données actuelles.</p>`;
  },
};

async function afficher() {
  $('#vue').innerHTML = await vues[vue]();
  document.querySelectorAll('#onglets button').forEach((b) => b.classList.toggle('on', b.dataset.vue === vue));
}
async function charger() { produits = await db.tous('produits'); produits.sort((a, b) => a.id.localeCompare(b.id)); await afficher(); }

async function ticket(id) {
  const v = (await db.tous('ventes')).find((x) => x.id === id);
  const ls = (await db.tous('lignes_vente')).filter((l) => l.venteId === id);
  $('#ticket').innerHTML = `<h2>${v.origine ? 'AVOIR' : 'TICKET'} N° ${v.id}</h2><p>${new Date(v.date).toLocaleString('fr-FR')}<br>Vendeur : ${esc(v.vendeur)} · ${esc(v.mode)}</p><hr>
    ${ls.map((l) => `<div class="ligne"><span>${esc(l.nom)}<br>${l.quantite} × ${l.prix}</span><span>${fcfa(l.quantite * l.prix)}</span></div>`).join('')}<hr>
    <div class="ligne"><span>Total HT</span><span>${fcfa(v.totalHT)}</span></div><div class="ligne"><span>TVA 19,25 %</span><span>${fcfa(v.tva)}</span></div>
    <div class="ligne"><b>TOTAL TTC</b><b>${fcfa(v.totalTTC)}</b></div><p>Merci de votre visite !</p>
    <div class="actions"><button data-act="print">Imprimer</button><button class="sec" data-act="fermer">Fermer</button></div>`;
  $('#ticket').showModal();
}

const actions = {
  add: ({ id }) => { panier.set(id, (panier.get(id) || 0) + 1); afficher(); },
  del: ({ id }) => { panier.delete(id); afficher(); },
  async payer({ mode }) {
    vendeur = $('#vendeur').value.trim() || 'Vendeur';
    try {
      const id = await db.encaisser({ lignes: lignesPanier(), mode, vendeur });
      panier.clear(); await charger(); ticket(id);
    } catch (e) { alert(e.message); }
  },
  async appro() {
    const quantite = +$('#a-qte').value, prixAchat = +$('#a-prix').value;
    if (!(quantite > 0) || !(prixAchat >= 0) || !$('#a-prix').value) return alert('Indiquez une quantité et un prix d\'achat.');
    await db.approvisionner({ produitId: $('#a-prod').value, quantite, prixAchat, fournisseur: $('#a-four').value.trim() });
    charger();
  },
  ticket: ({ id }) => ticket(+id),
  async annuler({ id }) {
    if (!confirm('Annuler cette vente par une vente d\'avoir ?')) return;
    try { await db.annuler(+id); await charger(); } catch (e) { alert(e.message); }
  },
  async export() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(await db.exporter())], { type: 'application/json' }));
    a.download = `caisse-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); URL.revokeObjectURL(a.href);
  },
  print: () => print(),
  fermer: () => $('#ticket').close(),
};

document.addEventListener('click', (e) => {
  const o = e.target.closest('#onglets button');
  if (o) { vue = o.dataset.vue; return afficher(); }
  const b = e.target.closest('[data-act]');
  if (b && b.tagName === 'BUTTON') actions[b.dataset.act]?.(b.dataset);
});
document.addEventListener('change', async (e) => {
  if (e.target.dataset.act === 'qte') { panier.set(e.target.dataset.id, Math.max(1, +e.target.value || 1)); afficher(); }
  if (e.target.id === 'imp' && e.target.files[0]) {
    try { await db.importer(JSON.parse(await e.target.files[0].text())); await charger(); alert('Données importées.'); }
    catch { alert('Fichier invalide.'); }
  }
});
document.addEventListener('input', async (e) => {
  if (e.target.id !== 'rech') return;
  recherche = e.target.value; await afficher();
  const r = $('#rech'); r.focus(); r.setSelectionRange(recherche.length, recherche.length);
});

await db.initialiser();
await charger();

if ('serviceWorker' in navigator) {
  const reg = await navigator.serviceWorker.register('sw.js');
  const proposer = (w) => { $('#maj').hidden = false; $('#reload').onclick = () => w.postMessage('skip'); };
  if (reg.waiting) proposer(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const w = reg.installing;
    w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) proposer(w); });
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
}
