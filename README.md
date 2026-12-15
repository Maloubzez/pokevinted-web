# PokéVinted

Application web Next.js (App Router) + TypeScript + Tailwind CSS pour générer par lot des annonces Vinted prêtes à copier-coller à partir de photos de cartes Pokémon, grâce à l'API Google Gemini (sélection dynamique des modèles `Flash` actifs avec fallback automatique).

## Fonctionnalités

- **Import par lot (mobile & PC)** : sélection multiple de photos ou glisser-déposer (10 à 30+ cartes).
- **Compression côté client (Canvas)** : redimensionnement et compression JPEG automatiques avant l'envoi API pour rester largement sous la limite de 4,5 Mo par requête sur Vercel.
- **Sélection dynamique & fallback Gemini** : découverte automatique des modèles `gemini-*-flash` actifs sur votre clé via `ai.models.list()` (avec cache mémoire de 6 heures), surcharge optionnelle via `GEMINI_MODEL`, et bascule automatique en cascade en cas de modèle indisponible (`404`) ou de quota atteint (`429`).
- **File d'attente fluide** : traitement séquentiel (`1` requête à la fois) pour respecter les limites de requêtes par minute sur le palier gratuit, avec barre de progression globale (`X / N cartes analysées`), statut par carte (`En attente`, `Analyse en cours`, `Terminé`, `Erreur` détaillée) et bouton **Réessayer**.
- **Formatage Vinted strict** :
  - Titre : `[Nom de la carte] - [Série/Extension]`
  - Description : titre, bloc, phrase de contact, hashtags dynamiques normalisés (`#kelian08...`) et bloc fixe de mots-clés défini dans les paramètres.
- **Ergonomie Vinted** : sauvegarde automatique des paramètres dans `localStorage`, zoom plein écran sur les miniatures, édition en direct, retour visuel `Copié !` et badges persistants `Déjà copié`.

## Démarrage local

1. Installer les dépendances :
   ```bash
   npm install
   ```
2. Copier `.env.example` en `.env.local` et renseigner votre clé API Gemini :
   ```bash
   cp .env.example .env.local
   ```
   ```env
   GEMINI_API_KEY=votre_cle_api_gemini
   # Optionnel : forcer un modèle prioritaire
   # GEMINI_MODEL=gemini-3-flash
   ```
3. Lancer le serveur de développement :
   ```bash
   npm run dev
   ```

## Déploiement sur Vercel

1. Importer ce dépôt dans Vercel.
2. Ajouter la variable d'environnement `GEMINI_API_KEY` (et optionnellement `GEMINI_MODEL`) dans **Project Settings → Environment Variables**.
3. Déployer — la Route Handler `app/api/analyze/route.ts` s'exécute côté serveur sans exposer la clé API côté client.
