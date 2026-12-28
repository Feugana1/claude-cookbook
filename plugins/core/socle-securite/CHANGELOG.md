# Versions du socle

## 1.1.0, 2026-12-26

Relecture critique : la version 1.0.0 couvrait bien le code, mal ce qui l'entoure.

- 84 contrôles ajoutés, dont 18 P0. Total : 202, dont 72 P0, dans 22 domaines et 28 contextes.
- Domaines nouveaux : frontal, DNS et e-mail ; organisation ; navigateur, mobile et logiciels installés ; abus, fraude et contenus ; disponibilité et capacité.
- Complétés : récupération de compte, SSO, liens de partage, logique métier, accès humain à la production, données réelles hors production, demandes des personnes, perte d'un fournisseur, IA cloisonnée, DSA, DAC7, consommateurs, facturation électronique.
- Correspondances avec ISO 27001, SOC 2, ASVS 5.0, Top 10 OWASP (web, API, LLM), NIST CSF 2.0, CIS v8.1 et RGPD. Un test refuse tout élément sans contrôle ni exclusion écrite.
- `confiance.mjs` : SoA, couverture, labels, page publique. Un label affiché sans preuve échoue.
- Guides : rythme, frontal, serveur, certification. Modèles : management ISO, page de confiance, signalement de failles, règles de l'équipe.

Après la mise à jour, chaque projet doit ajouter ou écarter les nouveaux contextes.

## 1.0.0, 2026-12-26

Première version, tirée de l'analyse d'un SaaS en production.

- 118 contrôles, dont 54 P0, dans 17 domaines et 19 contextes.
- Vérificateur de profil : preuve obligatoire, péremption, contextes écartés par écrit.
- 15 gardes statiques avec cliquet et autotest.
- Références à jour : OWASP ASVS 5.0, Top 10:2025, LLM Top 10:2025, PCI DSS 4.0.1.
- Obligations ajoutées : Data Act, Cyber Resilience Act, AI Act, NIS2, accessibilité, loi camerounaise 2024/017.
