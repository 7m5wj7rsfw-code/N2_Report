# Équilibre
Tableau de bord quotidien responsive, GitHub Pages.

## Synchronisation Supabase
1. Créer un projet Supabase (région européenne si disponible).
2. Appliquer le SQL de `supabase/schema.sql` avec le SQL Editor ou une migration.
3. Dans `sync-config.js`, renseigner l'URL publique du projet et la clé publishable (jamais une clé secrète/service_role).
4. Créer le compte personnel dans Supabase Auth > Users, avec l'adresse e-mail et le mot de passe de son choix. Pour un usage personnel, désactiver l'inscription publique dans les réglages Auth après création du compte.
5. Ouvrir le site, appuyer sur S en haut à droite et se connecter avec le même compte sur chaque appareil.

## Données
En mode local, aucun transfert. En mode connecté, une ligne par mesure quotidienne et objectif est stockée et synchronisée avec Supabase. RLS limite la lecture et les écritures au propriétaire authentifié. La première synchronisation importe les données locales absentes de la base. Pour une même mesure modifiée sur deux appareils, la dernière écriture reçue est conservée. Les modifications hors connexion sont mises en attente dans le navigateur tant que sa session est disponible ; le rechargement complet sans réseau n'est pas garanti. CSV disponible depuis Mon compte. Effacer le stockage du navigateur peut supprimer les mesures locales non synchronisées.

## Décisions provisoires
Objectif temps dehors : 9 h (à vérifier). Le sport est provisoirement une séance par jour. Coefficients fixés conformément au cahier des charges (total 100 %). Progression proportionnelle et plafonnée par objectif ; affichage arrondi au multiple de 5 le plus proche. Coefficients et indicateurs secondaires masqués sur mobile.
