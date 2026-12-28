# Plan de traitement

Transforme les écarts du profil en lots. Il se remplit dans le projet, jamais dans le socle. Il décide **quoi, dans quel ordre et comment on saura que c'est fini**. Il ne corrige rien.

Partir de la liste générée :

```bash
node socle-securite/outils/verifier.mjs rapport --profil docs/security/socle-profil.json
```

## Ordre

1. **Ce qui vérifie le reste** : CI, gardes, alertes. Sinon un correctif peut disparaître sans bruit.
2. **Ce qui s'exploite aujourd'hui** : accès, argent, secrets.
3. **Ce qui empêche de se relever** : sauvegarde, restauration.
4. **Ce qui a une date** : obligations légales, à lancer en parallèle dès que le délai l'exige.
5. **Le reste**, par gravité.

## Lots

Un lot = un sujet, une branche, une relecture.

| Lot | Contrôles | Constat confirmé ? | Fini quand (preuve) | Décision à prendre | Responsable | Échéance | État |
| --- | --------- | ------------------ | ------------------- | ------------------ | ----------- | -------- | ---- |

- Un constat rapporté mais non relu se **confirme** avant d'être planifié.
- « Fini quand » cite un test, une garde ou une mesure, pas « corrigé ».
- À la clôture : passer le contrôle à `conforme` avec sa preuve, et chercher si la classe concerne le socle.

## Risques acceptés

| Contrôle | Pourquoi on ne traite pas | Accepté par | Jusqu'au |
| -------- | ------------------------- | ----------- | -------- |
