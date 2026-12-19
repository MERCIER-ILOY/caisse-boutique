# Caisse de boutique (PWA LPGL3)

Caisse installable et hors ligne pour une boutique de quartier à Pointe-Noire.

## Lancer en local
    npx serve .        # puis ouvrir l'adresse affichée (le service worker exige HTTPS ou localhost)
    npm test           # tests des règles de gestion (node:test)

## Déploiement GitHub Pages
1. Créer un dépôt, y pousser tout le contenu de ce dossier.
2. Settings → Pages → Deploy from a branch → `main` / root.
3. Copier le lien HTTPS dans le rapport.

## Mettre à jour l'application
Modifier le code, changer `VERSION` dans `sw.js`, publier : un bandeau « Mettre à jour » apparaît.

## Schéma IndexedDB
- v1 : produits, ventes, lignes_vente (index par_vente)
- v2 : + approvisionnements (index par_produit), index ventes.par_date, catégorie par défaut des produits existants
