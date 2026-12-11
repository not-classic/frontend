# NOT CLASSIC — site web

> **THINK DIFFERENT. WEAR DIFFERENT.**

Boutique immersive de la marque NOT CLASSIC (Ouagadougou, Burkina Faso) : catalogue, Studio Création avec mannequins 3D,
événements, panier et commande. Entièrement bilingue français / anglais.

React 18 · TypeScript · Vite · Tailwind CSS · TanStack Query · Framer Motion · Three.js · Konva

API : [not-classic/backend](https://github.com/not-classic/backend)

## Démarrer

Node.js (version dans `.nvmrc`) et l'API lancée sur le port 8080 (voir le dépôt `backend`).

```bash
npm ci
npm run dev          # http://localhost:5173 ; /api est relayé vers http://localhost:8080
```

API sur une autre adresse : `VITE_API_PROXY=http://localhost:8081 npm run dev`.

## Vérifier avant de pousser

```bash
npm run check        # lint, traductions, build, budget de performance
npm run test:e2e     # parcours dans un vrai navigateur (une fois : npx playwright install chromium)
```

## Livraison

| Événement | Résultat |
| --- | --- |
| Pull request | CI GitHub Actions + site de prévisualisation Vercel |
| Fusion dans `main` | Mise en production par Vercel, puis vérification automatique du site en ligne |
| Problème en production | Vercel > Deployments > déploiement précédent > **Instant Rollback** |

`vercel.json` relaie `/api/*` vers l'API : le navigateur ne voit qu'un seul domaine (ni CORS, ni adresse d'API exposée).
Les prévisualisations utilisent l'API de production : ne pas y passer de vraie commande.

## Organisation du code

`src/pages` (une page par route) · `src/components` · `src/studio` (Studio, mannequins 3D) · `src/lib/api` (accès à l'API) ·
`src/i18n` (textes : aucun texte en dur) · `src/admin` (back-office, chargé à part) · `e2e` (tests).

## Droits

Code, marque, photos et visuels © NOT CLASSIC, tous droits réservés : la publication de ce dépôt ne vaut pas licence.
Modèles 3D : sources CC0, voir [`public/models/CREDITS.md`](public/models/CREDITS.md).
