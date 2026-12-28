# Certification et conformité : le parcours

Vérifié le **2026-12-26**. Coûts indicatifs, lus dans des sources commerciales : demander trois devis.

## Trois choses que l'on confond

| Mot                 | Qui le dit                                          | Exemple                                  |
| ------------------- | --------------------------------------------------- | ---------------------------------------- |
| **Conformité**      | La loi s'applique, avec ou sans papier              | RGPD, Data Act, facturation électronique |
| **Auto-évaluation** | Nous, avec une date et des preuves                  | ASVS, SAQ A, CSA STAR niveau 1, WCAG     |
| **Attestation**     | Un tiers indépendant, sur un périmètre et une durée | ISO 27001 (certificat), SOC 2 (rapport)  |

On commence par la conformité, qui n'est pas facultative. L'auto-évaluation donne les premiers signes publics. L'attestation ne vaut son prix que si des clients la demandent.

## Les étapes

| #   | Étape                        | Résultat à montrer                             | Ce qu'il faut avant                                                        | Ordre de grandeur                                                                                            |
| --- | ---------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 1   | P0 du socle tenus            | Page de confiance : faits prouvés              | Profil évalué, gardes actives sur le serveur                               | Temps interne                                                                                                |
| 2   | Dossier vie privée           | Registre, accord de traitement, sous-traitants | DON, JUR et procédure de violation exercée                                 | Quelques heures de juriste                                                                                   |
| 3   | SAQ A, si paiement par carte | Questionnaire signé, chaque année              | Paiement hébergé chez le prestataire                                       | Temps interne                                                                                                |
| 4   | Auto-évaluation ASVS 5.0     | Rapport daté                                   | Étape 1                                                                    | Temps interne                                                                                                |
| 5   | Test d'intrusion indépendant | Attestation d'un tiers, rapport sous accord    | Écarts graves déjà fermés, sinon on paie pour les apprendre                | Devis                                                                                                        |
| 6   | CSA STAR niveau 1            | Fiche au registre public                       | Questionnaire CAIQ 4.1 rempli honnêtement                                  | Dépôt annoncé gratuit, à refaire chaque année                                                                |
| 7   | ISO/IEC 27001:2022           | Certificat de 3 ans, surveillance annuelle     | Système en marche depuis 3 mois environ, audit interne, revue de direction | Pour 1 à 10 personnes, environ 5 jours d'audit et 6 250 £ d'après un organisme britannique, hors préparation |
| 8   | SOC 2                        | Type I (une date), puis type II (une période)  | Demande de clients américains                                              | Cabinet d'audit, chaque année                                                                                |

L'étape 6 peut passer avant la 5. Les étapes 7 et 8 partagent la majorité de leurs preuves : ne pas les préparer séparément.

## ISO 27001 : ce que l'auditeur regarde vraiment

La liste des 93 mesures est la partie facile. On échoue surtout sur les **clauses 4 à 10** :

- un périmètre qui dit ce qu'il exclut, et pourquoi ;
- un registre des risques vivant, avec un propriétaire qui accepte le risque restant par écrit ;
- des objectifs relevés, pas seulement écrits ;
- un **audit interne** fait par quelqu'un d'autre que l'auteur du travail ;
- une **revue de direction** avec un compte rendu ;
- des écarts fermés avec leur cause.

Projet de déclaration d'applicabilité, calculé depuis le profil :

```bash
node socle-securite/outils/confiance.mjs soa --profil docs/security/socle-profil.json
```

Il ne remplace pas la SoA signée : il montre où elle serait démentie. Une mesure n'y est « couverte » que si tous ses contrôles dus sont tenus, y compris ceux d'un niveau supérieur à celui du profil. Trame du système de management : [`modeles/smsi.md`](../modeles/smsi.md).

## Équipe d'une seule personne

La norme l'accepte. Trois points demandent une réponse écrite :

1. **Impartialité** : l'audit interne est confié à un tiers.
2. **Séparation des tâches** : remplacée par des contrôles qu'on ne peut pas contourner seul (branche protégée, journal externe, alerte à un second).
3. **Absence** : un suppléant avec des accès scellés, essayés une fois par an.

Un agent IA qui écrit le code n'est ni un auditeur indépendant, ni un second détenteur.

## Choisir l'organisme

- Accrédité par le COFRAC ou un équivalent reconnu par l'IAF. Un certificat non accrédité ne convainc pas un acheteur averti.
- L'organisme qui certifie ne peut pas avoir conseillé.
- Le périmètre écrit sur le certificat couvre le produit vendu, pas seulement le bureau.

## Labels voisins

| Label              | Quand                                                                    |
| ------------------ | ------------------------------------------------------------------------ |
| ISO/IEC 27701      | Des clients demandent une preuve sur la vie privée                       |
| ISO/IEC 42001      | L'IA est au cœur du produit                                              |
| HDS                | Hébergement de données de santé en France : **obligation**, pas un label |
| SecNumCloud        | Hébergeur visant l'État français                                         |
| Certification RGPD | Seulement par un schéma approuvé au titre de l'article 42                |

## Sources

[Coûts ISO, IT Governance](https://itgovernance.co.uk/iso27001-certification-costs), [cycle et charge interne, ISMS.online](https://www.isms.online/iso-27001/audits/cost-breakdown/), [CSA STAR](https://cloudsecurityalliance.org/star/), [CAIQ et versions](https://compyl.com/blog/sig-vs-caiq-security-questionnaires/)
