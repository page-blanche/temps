# Compteur d'heures nounou 👶⏰

Petite app familiale, pensée pour mobile : saisie et validation croisée des heures
(parents ↔ nounou), suivi du mois en cours avec répartition virement / cash,
et récapitulatif annuel des mois clôturés.

## Stack

- **Front** : React + Vite, un seul écran à onglets, aucune dépendance UI
- **Back** : Supabase (authentification email/mot de passe + Postgres avec RLS)
- **Hébergement** : GitHub Pages (déploiement automatique via GitHub Actions)

## Mise en route

1. **Supabase** : exécuter `supabase-schema.sql` dans le SQL Editor
   (après avoir remplacé les emails d'exemple dans la table `role_assignments`).
2. Créer les comptes dans *Authentication → Users → Add user* (mêmes emails).
3. Renseigner `src/config.js` avec l'URL du projet et la clé *anon public*
   (*Project Settings → API*).
4. Pousser sur GitHub, puis activer *Settings → Pages → Source : GitHub Actions*.

## Développement local

```bash
npm install
npm run dev
```
