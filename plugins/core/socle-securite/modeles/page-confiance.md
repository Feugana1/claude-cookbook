# Page de confiance

Une page publique qui dit ce qui est prouvé. Elle est **générée** depuis le profil, puis mise en forme par le projet :

```bash
node socle-securite/outils/confiance.mjs page --profil docs/security/socle-profil.json
node socle-securite/outils/confiance.mjs labels --profil docs/security/socle-profil.json
```

La seconde commande va dans la CI. Déclarer dans le profil ce que le site affiche : elle échoue dès qu'un label n'est plus justifié.

```json
{
  "labelsAffiches": ["pci-prestataire"],
  "attestations": {
    "pci-prestataire": {
      "emetteur": "Nom du prestataire",
      "reference": "Attestation 2026",
      "perimetre": "Page de paiement hébergée",
      "delivre": "2026-03-01",
      "expire": "2027-02-28"
    }
  }
}
```

## Trois niveaux, jamais mélangés

| Niveau                   | Présentation                                   | Exemple                                        |
| ------------------------ | ---------------------------------------------- | ---------------------------------------------- |
| **Vérifié par un tiers** | Badge, émetteur, numéro, périmètre, expiration | ISO/IEC 27001, rapport SOC 2, test d'intrusion |
| **Auto-évalué**          | Texte sans badge, date, référentiel            | ASVS, SAQ A, WCAG, CSA STAR niveau 1           |
| **Fait du produit**      | Phrase simple, vraie aujourd'hui               | Double authentification disponible             |

« En cours de certification » ne s'écrit qu'avec un contrat signé avec l'organisme et une date. Sinon, rien.

## Rubriques

1. **En bref** : trois à cinq faits, date de mise à jour.
2. **Attestations et auto-évaluations**, selon les trois niveaux.
3. **Protection des données** : lieu, durées, droits, suppression, accord de traitement.
4. **Mesures** : accès, isolation, chiffrement, sauvegardes, surveillance. Le bénéfice, pas l'outil.
5. **Sous-traitants** : par catégorie ou nommés. Décider une fois, et dire comment obtenir la liste complète.
6. **Disponibilité** : lien vers la page d'état.
7. **Signaler une faille** : adresse, délai de réponse, règles ([politique](signalement-failles.md)).
8. **Documents** : libres ou sur demande.
9. **Historique** : ce qui a changé, daté.

## Qui voit quoi

| Libre                                                    | Sur demande, sous accord                                        | Jamais                                             |
| -------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------- |
| Confidentialité, accord de traitement, certificat, faits | Rapport SOC 2, SoA, synthèse du test d'intrusion, questionnaire | Écarts ouverts, versions, adresses, schémas précis |

## Formules interdites

- « Certifié RGPD », « certifié PCI », « certifié SOC 2 », « certifié OWASP ».
- « 100 % sécurisé », « inviolable », « niveau bancaire ou militaire ».
- « Chiffrement de bout en bout » quand le serveur peut lire.
- Le certificat d'un hébergeur présenté comme le nôtre.
- Un logo d'organisme sans son accord.

## Avant de publier

- [ ] Chaque phrase renvoie à un contrôle `conforme` ou à une attestation valide.
- [ ] Rien de contraire dans les conditions, la page de vente et le support.
- [ ] Un responsable et une date de retrait pour chaque badge.
- [ ] Relecture par quelqu'un qui cherche à prouver que c'est faux.
