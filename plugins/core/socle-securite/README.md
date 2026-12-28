# Socle sécurité, données et conformité

Un dossier à copier dans un projet pour partir du niveau déjà atteint ailleurs, au lieu de le reconstruire. Il réunit ce qu'un SaaS en production a appris : les solutions qui tiennent, et les pièges.

Il ne certifie rien et ne remplace ni un test d'intrusion ni un juriste. Il empêche d'oublier, et surtout de croire à tort qu'un contrôle est tenu.

## Contenu

| Fichier                                                            | Rôle                                                                                                                                                                                              |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`catalogue.json`](catalogue.json)                                 | 202 contrôles dans 22 domaines : exigence, piège connu, gravité, preuve attendue, références. **Source unique**                                                                                   |
| [`correspondances.json`](correspondances.json)                     | Les contrôles reliés aux 93 mesures ISO 27001, à SOC 2, ASVS 5.0, trois Top 10 OWASP, NIST CSF 2.0, CIS v8.1 et RGPD. Règles des 19 labels                                                        |
| [`guides/rythme.md`](guides/rythme.md)                             | **Commencer ici** : du premier jour à la certification, puis ce qui revient chaque semaine, mois et année                                                                                         |
| [`guides/frontal-cloudflare.md`](guides/frontal-cloudflare.md)     | CDN, DNS et e-mail : cible, pièges, passage en blocage, vérification                                                                                                                              |
| [`guides/durcissement-serveur.md`](guides/durcissement-serveur.md) | Hôte, conteneurs, serveur web : cible et preuve par commande                                                                                                                                      |
| [`guides/certification.md`](guides/certification.md)               | Conformité, auto-évaluation, attestation : étapes, coûts, organisme                                                                                                                               |
| [`guides/obligations.md`](guides/obligations.md)                   | Textes applicables, échéances, date de vérification                                                                                                                                               |
| [`guides/patrons.md`](guides/patrons.md)                           | Solutions éprouvées, à reprendre telles quelles                                                                                                                                                   |
| [`guides/angles-morts.md`](guides/angles-morts.md)                 | Où un projet se croit protégé sans l'être, et comment le vérifier                                                                                                                                 |
| [`modeles/`](modeles/)                                             | Management ISO, page de confiance, signalement de failles, règles de l'équipe, registre, sous-traitants, violation, risques, menaces, plan de traitement, exercices, CI                     |
| [`outils/verifier.mjs`](outils/verifier.mjs)                       | Compare le profil du projet au catalogue et contrôle les preuves                                                                                                                                  |
| [`outils/confiance.mjs`](outils/confiance.mjs)                     | Tire du profil la SoA, la couverture des référentiels, les labels affichables et la page publique                                                                                                 |
| [`outils/gardes.mjs`](outils/gardes.mjs)                           | 15 gardes statiques, plus une qui signale le code non lu, avec cliquet : la dette existante est gelée, toute nouveauté échoue                                                                     |

Les outils n'ont aucune dépendance. Il faut Node 20 ou plus et un dépôt git.

## Adopter

1. Rendre le dossier disponible : le copier à la racine du projet, ou le télécharger depuis le cookbook à un commit épinglé dont l'empreinte est vérifiée. Les exemples ci-dessous supposent `socle-securite/` à la racine.

2. Créer le profil. `--niveau 1` pour un produit qui démarre, `2` dès que des clients réels y mettent des données. Les contextes possibles sont en tête du catalogue.

   ```bash
   node socle-securite/outils/verifier.mjs init --profil docs/security/socle-profil.json --projet "Mon projet" --niveau 1 --contextes multi-tenant,fichiers,paiement,webhooks,ue
   ```

3. Donner une raison à chaque contexte écarté dans `contextesExclus`. Un contexte oublié est refusé : c'est ainsi que des contrôles disparaissent sans bruit.

4. Geler la dette des gardes, puis la faire baisser.

   ```bash
   node socle-securite/outils/gardes.mjs --base docs/security/socle-gardes-base.json --ecrire-base
   ```

5. Évaluer les P0 d'abord, puis brancher les deux outils sur la CI ([modèle](modeles/ci-github.yml)).

   ```bash
   node socle-securite/outils/verifier.mjs --profil docs/security/socle-profil.json
   ```

6. Classer les écarts en lots avec [`modeles/plan-traitement.md`](modeles/plan-traitement.md). Évaluer et corriger sont deux travaux séparés.

Avec `scripts/scan-secu.sh` du cookbook, l'étape 60 lance `outils/gardes.mjs` contre la base gelée `docs/security/socle-gardes-base.json` (autre chemin : `SOCLE_GARDES_BASE`, autre dossier du socle : `SOCLE_DIR`). Sans socle trouvé, l'étape est sautée et le dit.

## Lire un statut

| Statut        | Sens                  | Exigé                                                                   |
| ------------- | --------------------- | ----------------------------------------------------------------------- |
| `conforme`    | Tenu, sans trou connu | Une preuve de chaque type demandé par le contrôle                       |
| `partiel`     | Tenu avec un trou     | Une note qui dit lequel                                                 |
| `ecart`       | Absent                | Une note                                                                |
| `non-verifie` | Personne n'a regardé  | Rien. C'est honnête, pas neutre : il compte comme non tenu              |
| `na`          | Sans objet            | Une justification. Un P0 écarté reste affiché, et la décision se périme |

Types de preuve : `code`, `test`, `garde`, `document` (chemin dans le dépôt, avec un texte à retrouver dans `contient` si besoin) et `runtime` (mesure sur le système réel, datée). Lire le code ne prouve pas ce qui tourne : les contrôles qui dépendent de la production exigent `runtime`.

Une évaluation vieillit : 92 jours pour un P0, 183 pour un P1, un an au-delà. Ensuite le contrôle redevient « à revoir » et n'est plus compté comme tenu.

Le vérificateur échoue quand le profil **ment** (preuve disparue, conforme sans preuve). Il n'échoue pas sur un écart déclaré, sauf avec `--strict`, réservé aux projets prêts à bloquer une livraison sur un P0.

Ce qu'il ne sait pas faire : juger si un test prouve vraiment le contrôle qu'on lui associe, ni l'exécuter. C'est le travail du relecteur et de la CI.

## Montrer ce que l'on tient

```bash
node socle-securite/outils/confiance.mjs couverture --profil docs/security/socle-profil.json
node socle-securite/outils/confiance.mjs soa --profil docs/security/socle-profil.json
node socle-securite/outils/confiance.mjs labels --profil docs/security/socle-profil.json
node socle-securite/outils/confiance.mjs page --profil docs/security/socle-profil.json
```

Une mesure n'est « couverte » que si tous ses contrôles applicables sont tenus. Un label n'est affichable qu'avec ses contrôles tenus et, s'il en faut une, une attestation valide ([règles](modeles/page-confiance.md)). Un socle identique partout donne donc des pages différentes : chacune dit ce que son projet prouve.

Ces correspondances sont les nôtres. Elles aident à préparer un audit et ne remplacent ni le texte des normes, ni l'avis de l'auditeur.

## Hors du socle

WebRTC, sécurité industrielle, données de santé, secteur bancaire, marchés d'État : ajouter leur référentiel propre.

## Faire évoluer

Le dossier reste identique dans tous les projets. **Rien de propre à un projet n'y entre** : ni nom de client, ni faille, ni chemin interne. Le profil, la dette et les documents remplis vivent ailleurs dans le projet. Mettre à jour revient donc à remplacer le dossier, puis à relancer le vérificateur, qui liste les nouveaux contrôles.

Un contrôle entre dans le catalogue s'il vient d'un incident, d'un écart réel ou d'un texte, et s'il se vérifie. La boucle :

1. Un défaut apparaît dans un projet.
2. Chercher toute la classe, pas l'instance ([méthode](guides/angles-morts.md)).
3. Corriger, avec un test qui échoue sans le correctif.
4. Si la classe peut toucher un autre projet : ajouter le contrôle, ou la garde avec un exemple qui doit échouer et un qui doit passer.
5. Monter la version et écrire une ligne dans [`CHANGELOG.md`](CHANGELOG.md).

Versions : le dernier chiffre pour un texte, celui du milieu pour un contrôle ajouté, le premier quand un contrôle disparaît, change de sens ou monte en gravité. **Un identifiant n'est jamais réutilisé.** On ne baisse pas une gravité pour verdir un profil.

Avant de publier une version :

```bash
node --test socle-securite/outils/*.test.mjs
```
