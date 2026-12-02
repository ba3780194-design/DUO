# DUO

Application web pour couples (React + TypeScript + Vite + Supabase). **Code non compilé ni testé** à ce stade : lancez `npm install && npm run build` pour vérifier.

## Fonctionnalités incluses
Inscription / connexion / mot de passe oublié, création de couple + code d'invitation (7 jours, 2 membres max), quitter le couple, accueil (jours ensemble, anniversaire), messages temps réel avec indicateur « Lu », notre histoire (souvenirs), humeur du jour, profil (pseudo), notifications de nouveaux messages (badge).

## Pas encore implémenté
Photos dans les messages, galerie/albums, jeux, lettres programmées, calendrier, photo de profil, notifications d'événements. Les tables et politiques RLS correspondantes existent déjà dans `supabase/schema.sql`.

## Configuration
1. Créer un **nouveau** projet Supabase (dédié à DUO, jamais MedQuiz).
2. SQL Editor → coller et exécuter `supabase/schema.sql`.
3. Authentication → URL Configuration : ajouter l'URL Cloudflare (`https://duo-app.pages.dev`) et `http://localhost:5173` dans Site URL / Redirect URLs.
4. Copier `.env.example` en `.env` et remplir `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (clé **anon** uniquement, jamais service_role).
5. `npm install && npm run dev`.

## Déploiement
Dépôt GitHub `DUO` → Cloudflare Pages `duo-app` : framework Vite, build `npm run build`, sortie `dist`, racine `/`, variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
