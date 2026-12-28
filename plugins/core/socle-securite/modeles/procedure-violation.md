# Violation de données : quoi faire

Couvre la perte de confidentialité, d'intégrité **ou** de disponibilité. Garder une copie hors du système concerné.

| Rôle                | Titulaire | Suppléant | Joignable par |
| ------------------- | --------- | --------- | ------------- |
| Décide et notifie   |           |           |               |
| Contient et enquête |           |           |               |
| Conseil juridique   |           |           |               |

## Délais

| Étape                                                       | Délai                               |
| ----------------------------------------------------------- | ----------------------------------- |
| Qualifier                                                   | 4 h                                 |
| Prévenir les clients dont on traite les données (art. 33.2) | Sans délai, cible 24 h              |
| Notifier l'autorité si l'on est responsable (art. 33.1)     | 72 h après la prise de connaissance |
| Prévenir les personnes si le risque est élevé (art. 34)     | Sans délai                          |
| Vulnérabilité exploitée dans un logiciel distribué (CRA)    | Alerte 24 h, notification 72 h      |
| Autres pays, assureur, prestataire de paiement              | À remplir avant l'incident          |

## Déroulé

1. **Ouvrir la fiche** : heure de découverte, source, premier fait. Le délai court d'ici.
2. **Préserver** avant de nettoyer : journaux, image du système, état des comptes. Noter qui touche à quoi.
3. **Contenir** : révocation générale, coupe-circuit, clés, accès du fournisseur.
4. **Mesurer** : catégories et volumes, clients touchés, données chiffrées ou non. Compter sans lire les données.
5. **Décider** par écrit, y compris si l'on ne notifie pas.
6. **Notifier**, en plusieurs fois s'il le faut. Relire la liste des destinataires avant l'envoi.
7. **Corriger** la classe, pas l'instance, avec un test.
8. **Clore** : cause racine, registre, analyse de risques, retour vers le socle.

## Registre des violations (art. 33.5)

| Découverte | Nature | Volume | Risque | Autorité | Clients | Personnes | Mesures | Fiche |
| ---------- | ------ | ------ | ------ | -------- | ------- | --------- | ------- | ----- |
