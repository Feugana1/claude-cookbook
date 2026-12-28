# Patrons éprouvés

Chaque patron donne la règle, la forme minimale et l'erreur à ne pas refaire. Les extraits sont en TypeScript et se transposent. Ce sont des formes à adapter, pas des bibliothèques. L'identifiant renvoie au [catalogue](../catalogue.json).

## Identité

### Une seule porte vers la session (IDE-05)

Mot de passe, lien magique, OAuth, mobile et plugin appellent la même fonction, qui décide du second facteur avant toute connexion. Un test recense les appels à `login(` et échoue sur tout appel nouveau hors de la porte.

### Réserver la tentative avant de vérifier (IDE-03, IDE-04)

1. Clé = empreinte de l'identifiant normalisé, commune au web, au mobile et à l'API.
2. Incrément et pose du verrou dans une seule opération atomique, **avant** la recherche du compte.
3. Compte inconnu : vérifier un hachage factice pour garder la même durée.
4. Même message et même statut dans tous les cas.

Trancher par écrit ce qui se passe si le compteur est indisponible. Le second facteur se ferme toujours. Le mot de passe ne peut rester ouvert que si une autre limite tient **sans** le même stockage, par exemple dans le frontal.

### Révocation unique (IDE-08, IDE-09)

Une version de session par compte couvre tous les types de jeton, présents et futurs.

```ts
// Compte : credential_version integer not null default 1
// Tout jeton (web, mobile, clé d'API, plugin, OAuth) porte la version lue à sa création.
export function accesValide(compte: Compte, organisation: Compte, jeton: Jeton): boolean {
  return (
    compte.actif &&
    !compte.closLe &&
    organisation.actif &&
    !organisation.closLe &&
    jeton.version === compte.credentialVersion
  )
}
```

Changement de secret, activation du second facteur, désactivation : incrémenter la version. Pour les clés d'API, prévenir avant de couper une intégration en service.

Piège : une fonction de révocation qui énumère les types de jeton. Le prochain type sera oublié.

### Ré-authentification récente (IDE-07)

Un seul middleware, posé sur la route et non dans chaque contrôleur. Il exige un mot de passe, une passkey ou un second facteur vérifié depuis moins de 10 minutes. Une connexion par « se souvenir de moi » ne compte pas.

## Isolation

### Tenant résolu par le serveur (ACC-02, ACC-07)

Une fonction renvoie `{ tenant, role }`, relue à chaque requête pour un membre et mémorisée le temps de la requête. Le contexte lève une erreur si une route l'utilise sans l'avoir résolu. Un compte introuvable ou inactif est **refusé**, jamais replié sur un rôle par défaut.

### Seconde barrière en base (ACC-04)

```sql
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant ON documents
  USING      (user_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
```

```ts
await db.transaction(async (trx) => {
  await trx.rawQuery(`SELECT set_config('app.tenant_id', ?, true)`, [tenantId]) // true = locale à la transaction
  // requêtes métier sur trx
})
```

Trois pièges : sans contexte, la politique ne renvoie rien (c'est voulu). Un rôle superutilisateur ou `BYPASSRLS` l'ignore, donc l'application a son propre rôle. Avec un pooler en mode transaction, le contexte ne vit que dans la transaction. Commencer par une table critique et mesurer.

### Matrice croisée générée (ACC-05)

1. Lire la liste des routes depuis le routeur.
2. Classer chacune : publique, tenant, administration. Une route sans classe échoue.
3. Pour chaque route de tenant avec identifiant : créer l'objet chez A, appeler avec B, attendre 404 **et** vérifier en base que rien n'a changé.
4. Rejouer avec les identifiants secondaires du corps.

## Entrées et sorties

### Redirection interne (INJ-06)

```ts
export function cheminInterne(brut: unknown): string | null {
  if (typeof brut !== 'string' || brut.length > 2000 || /[\\\u0000-\u001f]/.test(brut)) return null
  if (!brut.startsWith('/')) return null
  const base = 'https://interne.invalid'
  let url: URL
  try {
    url = new URL(brut, base)
  } catch {
    return null
  }
  const sortie = url.pathname + url.search + url.hash
  // On contrôle ce que l'on RENVOIE : la normalisation peut créer un « // ».
  if (url.origin !== base || sortie.startsWith('//')) return null
  return sortie
}
```

À tester : `//x.tld`, `/a/..//x.tld`, `/%2e%2e//x.tld`, `/\x.tld`, `https://x.tld`.

### HTML riche (INJ-02)

Une seule politique d'assainissement, appliquée au rendu et après interpolation. Les variables sont échappées une fois. Pour un PDF produit par un navigateur : scripts coupés, liste blanche d'origines, adresses privées refusées, en-tête et pied de page échappés aussi.

### Limite de débit (INJ-08)

IP lue dans l'en-tête posé par **votre** proxy, jamais dans la première valeur de `X-Forwarded-For`. Un seau par route, un autre par cible (compte, lien, galerie). Une garde refuse toute écriture publique sans limite ni exemption motivée.

## Partage et parcours

### Lien de partage (ACC-12)

Jeton aléatoire, empreinte seule en base, avec portée, expiration et révocation. La page répond `Cache-Control: private, no-store`, `Referrer-Policy: no-referrer` et `X-Robots-Tag: noindex`. Un lien expiré, révoqué ou inconnu donne la même réponse. Le mot de passe éventuel a sa propre limite d'essais, comptée par lien et par IP.

### Étape franchie une seule fois (ACC-11)

L'état de départ fait partie de la condition d'écriture. Zéro ligne modifiée veut dire « déjà fait ou interdit », jamais « réessayer ».

```sql
UPDATE commandes SET etat = 'payee'
WHERE id = $1 AND tenant_id = $2 AND etat = 'en_attente'
RETURNING id;
```

### Envoi au nom d'un client (ABU-05)

Trois compteurs : par compte, par destinataire, par pays pour les SMS. Les messages vitaux (réinitialisation, alerte) partent d'un autre domaine que les envois des clients. Une hausse des plaintes coupe le compte fautif, pas le service.

## Intégrations

### Appel sortant borné (DIS-01, DIS-03)

Délai court, taille maximale, nombre d'appels simultanés limité par fournisseur. Deux ou trois relances au plus, espacées avec une part de hasard, et seulement si l'appel est idempotent. Après plusieurs échecs, on cesse d'appeler pendant un moment et on sert le repli.

### URL fournie par un utilisateur (API-04)

1. `https` seul, sans identifiants, ports connus.
2. Résoudre toutes les adresses. Une seule non publique suffit à refuser.
3. Se connecter à l'adresse vérifiée, en gardant le nom pour TLS.
4. Refaire ces étapes à chaque redirection, ou n'en suivre aucune.
5. Plafonner taille et durée. Ne jamais renvoyer le corps ni l'erreur brute.

### Webhook reçu (API-01, API-02)

```sql
CREATE TABLE evenements_recus (
  fournisseur text NOT NULL,
  evenement_id text NOT NULL,           -- identifiant couvert par la signature, sinon empreinte du corps
  etat text NOT NULL CHECK (etat IN ('en_cours', 'termine')),
  bail_jusqua timestamptz NOT NULL,
  essais integer NOT NULL DEFAULT 1,
  PRIMARY KEY (fournisseur, evenement_id)
);

-- Prendre l'évènement : une ligne renvoyée = à traiter. Aucune = déjà terminé ou pris par un autre.
INSERT INTO evenements_recus VALUES ($1, $2, 'en_cours', now() + interval '2 minutes', 1)
ON CONFLICT (fournisseur, evenement_id) DO UPDATE
  SET bail_jusqua = now() + interval '2 minutes', essais = evenements_recus.essais + 1
  WHERE evenements_recus.etat = 'en_cours' AND evenements_recus.bail_jusqua < now()
RETURNING essais;
```

`essais` sert de jeton. La transaction qui écrit l'effet se termine par la ligne ci-dessous. **Zéro ligne modifiée : annuler toute la transaction**, un autre worker a repris l'évènement après expiration du bail.

```sql
UPDATE evenements_recus SET etat = 'termine'
WHERE fournisseur = $1 AND evenement_id = $2 AND etat = 'en_cours' AND essais = $3;
```

À la prise, aucune ligne renvoyée et état `en_cours` : répondre 409 ou 503 pour que le fournisseur réessaie, et non 200. Les effets externes gardent leur propre clé d'idempotence.

Piège : marquer l'évènement « vu » avant de le traiter. Un arrêt entre les deux le perd.

### Argent (PAY-02 à PAY-04)

Clé d'idempotence dérivée de l'objet payé. Montant et devise relus chez le prestataire. Un écart gèle l'objet et alerte, sans relance ni suspension. Une tâche horaire rejoue tout paiement encaissé sans effet. Un état inconnu n'est **jamais** noté en échec : il est relu.

## Données et preuves

### Couverture par le schéma (DON-01, DON-03, DON-05)

Un test lit le schéma de la base et exige pour chaque colonne : personnelle ou non, durée, effacement, export. Une colonne nouvelle échoue tant qu'elle n'est pas classée. Chercher les colonnes par leur nom ne suffit pas.

### Effacement en deux temps (DON-03, DON-04)

Couper l'accès tout de suite. Purger ensuite par une tâche rejouable : fichiers d'abord, lignes ensuite, puis une ligne d'état par sous-traitant. Terminé quand toutes sont confirmées. Écrire l'identifiant opaque dans un journal hors base, rejoué après toute restauration.

### Preuve qui tient (JOU-02, PAY-05, PAY-06)

- Contrainte en base contre modification et suppression. La purge légale passe par un rôle distinct.
- Empreinte de chaque ligne sur **tous** les champs opposables, avec version de format, identifiant de clé et empreinte précédente. Sérialisation non ambiguë, jamais une simple jointure de texte.
- Dernière empreinte et nombre de lignes déposés chaque jour dans un stockage verrouillé d'un autre compte. Sans cela, une coupure de fin ne se voit pas.

### Consentement (DON-06)

L'acte et sa preuve dans la même transaction. Si la preuve échoue, l'acte échoue.

### Chiffrement de colonne (CRY-04, CRY-05)

Une clé par usage, dérivée avec HKDF. Valeur préfixée par version et identifiant de clé. Contexte lié (table et colonne). La lecture tolérante d'une migration a une date de fin, après laquelle un échec alerte.

## Exploitation

### Garde qui échoue quand elle ne sait pas (CHA-02)

```bash
#!/usr/bin/env bash
set -euo pipefail
command -v gitleaks >/dev/null || { echo "gitleaks absent : contrôle impossible" >&2; exit 1; }
# Le code retour de l'outil fait foi. Ni « || true », ni comptage de mots dans sa sortie.
gitleaks git --redact --exit-code 1 .
```

En CI, récupérer tout l'historique (`fetch-depth: 0`) : sur une copie superficielle, l'outil ne lit qu'un commit et reste vert.

Dans un tube, `pipefail` est obligatoire : sans lui, `scan | tee rapport.txt` réussit toujours.

### Restauration (CON-01)

```bash
set -euo pipefail
createdb "$CIBLE_NEUVE"                       # jamais par-dessus la base en service
gunzip -c "$SAUVEGARDE" | psql -v ON_ERROR_STOP=1 --single-transaction -d "$CIBLE_NEUVE" --quiet
psql -v ON_ERROR_STOP=1 -d "$CIBLE_NEUVE" -c 'SELECT count(*) FROM users'   # comparer au relevé attendu
```

La sauvegarde vient de `pg_dump` **sans** `-C`, et jamais de `pg_dumpall` : ces deux formes contiennent un `\connect` qui ramène vers la base d'origine.

### IA (IA-01, IA-02)

Le modèle classe, une règle écrite décide. Pour l'argent, un envoi ou une suppression, l'agent prépare et reçoit un identifiant. La personne confirme dans votre interface, sur un écran que l'agent ne pilote pas. L'action confirmée est celle qui a été affichée, à l'octet près.
