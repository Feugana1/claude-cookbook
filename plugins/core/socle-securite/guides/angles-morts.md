# Angles morts

Un angle mort n'est pas un contrôle absent, qu'on finit par remarquer. C'est un contrôle que tout le monde croit présent.

## Les six façons de se croire protégé

| #   | Illusion                                                                                                  | Question qui la casse                                                         | Contrôles                      |
| --- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------ |
| 1   | **Le vert qui ne vérifie rien.** L'outil est absent, a planté ou n'a lu aucun fichier                     | Que répond la garde si je lui donne un cas fautif ? Et si je retire l'outil ? | CHA-02, SEC-01                 |
| 2   | **Le contrôle éteint.** Il est écrit mais désactivé, en simulation ou en observation                      | Quelle est sa valeur en production aujourd'hui, et qui l'a relevée ?          | CHA-01, DON-02, INF-04         |
| 3   | **La liste à la main.** Révocation, effacement, export ou journal énumèrent les cas connus                | Qu'arrive-t-il au prochain type de jeton, à la prochaine table ?              | IDE-08, DON-01, DON-05, JOU-01 |
| 4   | **La porte d'à côté.** La règle est sur le web, pas sur le mobile, l'API, l'agent ou la tâche de fond     | Par combien de chemins atteint-on cette donnée ?                              | IDE-05, ACC-06, FIC-06         |
| 5   | **Le défaut permissif.** Variable absente, erreur ou cas inconnu laissent passer                          | Que se passe-t-il si je supprime cette variable en production ?               | FIC-03, ACC-01, CRY-04         |
| 6   | **La doc plus sûre que le code.** Commentaire, politique ou page publique affirment une garantie disparue | Quelle ligne le prouve, et qui vérifie qu'elle existe encore ?                | GOU-03, GOU-05, JOU-02         |

## Méthode

On cherche des **classes**, pas des instances.

1. Partir d'un défaut trouvé et le formuler sans nom propre : « valeur contrôlée avant normalisation », pas « bug de la page X ».
2. Recenser toutes les occurrences dans le dépôt entier, scripts et infrastructure compris.
3. Corriger la classe, ajouter la garde, prouver qu'elle échoue sur l'ancien code.
4. Faire relire par quelqu'un, ou par un modèle d'une autre famille, à qui l'on donne le code **sans** la conclusion.
5. Remonter le contrôle dans le socle s'il manquait.

## Balayage trimestriel

| Où             | Ce que l'on oublie                                                                                                    |
| -------------- | --------------------------------------------------------------------------------------------------------------------- |
| Comptes        | Compte désactivé avec session ouverte, administrateur sans second facteur, clé sans expiration, e-mail jamais vérifié |
| Équipe         | Droit d'édition qui touche à l'argent, invité devenu membre, propriétaire qui part                                    |
| Support        | Accès sans fin, écriture sur les secrets, reste d'accès après déconnexion                                             |
| Tâches de fond | Tenant perdu, donnée personnelle dans la file, échec conservé sans limite de durée                                    |
| Fichiers       | Original exposé par le JSON, envoi direct sans contrôle, métadonnées, bombe de décompression                          |
| Navigateur     | CSP décorative, relecture de session sur un écran de clients, cookie partagé entre sous-domaines                      |
| Domaines       | Domaine revendu, enregistrement DNS orphelin                                                                          |
| Paiement       | Évènement ancien appliqué tard, coordonnées de versement changées en silence                                          |
| Preuves        | Journal supprimable, chaîne sans point d'ancrage, consentement perdu sans erreur                                      |
| Sauvegardes    | Mêmes clés que la production, copie en clair, restauration qui ressuscite un effacement                               |
| CI et poste    | Workflow coupé, `@latest`, étiquette déplacée, consigne cachée lue par un agent                                       |
| Collecteurs    | Journaux ou supervision qui reçoivent tous les secrets ou le socket Docker                                            |
| Récupération   | Second facteur levé par le support sur un simple e-mail                                                               |
| Abus           | Pages et envois des clients utilisés pour hameçonner, SMS facturés à l'infini, essai gratuit en boucle                |
| Fournisseurs   | Compte suspendu par un robot, carte expirée, sauvegarde chez celui qui vient de tomber                                |
| Poste          | Portable non chiffré qui détient les clés du serveur, extension de navigateur, assistant IA non déclaré               |
| Frontal        | Mode « full » sans vérification, règle en observation depuis des mois, domaine de client hors protection              |
| Coûts          | Trafic sortant, conversions et calcul sans plafond : l'attaque ruine au lieu de couper                                |
| Management     | Audit fait par l'auteur, revue de direction jamais tenue, certificat du fournisseur cité comme le nôtre               |
| Droit          | Référentiel remplacé, plugin oublié, pays traité comme l'Europe, échéance dépassée                                    |

## Tester une garde

Une garde n'existe qu'après avoir échoué une fois. Pour chacune :

- un cas fautif qui doit la faire échouer ;
- un cas correct qui doit passer ;
- l'outil retiré : elle doit échouer, pas sauter ;
- zéro fichier lu : elle doit échouer.

Rejouer ces quatre cas après chaque mise à jour de l'outil.
