# Frontal, DNS et e-mail (Cloudflare)

Réglages visés, ordre de mise en place et preuve de chacun. Les noms sont ceux de Cloudflare ; le principe vaut pour un autre CDN. Contrôles EDG et INF-04.

## Réglages visés

| Sujet              | Cible                                                                                                      | Preuve                                                                      |
| ------------------ | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Compte             | Second facteur imposé, deux administrateurs, jetons limités à une zone, un droit, une durée et une adresse | Liste des membres et des jetons, export daté                                |
| TLS vers l'origine | **Full (strict)** sur toute la zone                                                                        | Un certificat d'origine invalide donne une erreur 526                       |
| TLS visiteur       | 1.2 minimum, 1.3, HTTPS partout, HSTS                                                                      | `nmap --script ssl-enum-ciphers` ne liste ni 1.0 ni 1.1                     |
| 0-RTT              | Coupé, ou l'application répond 425 aux requêtes `Early-Data: 1` qui agissent                               | Réglage relevé                                                              |
| Origine            | Certificat client (Authenticated Origin Pulls) **et** pare-feu limité aux plages du CDN                    | L'accès direct à l'adresse échoue, voir plus bas                            |
| Règles gérées      | Actives et bloquantes                                                                                      | Un motif d'injection inoffensif reçoit 403                                  |
| Règles propres     | Fichiers cachés, scanners et méthodes inutiles bloqués                                                     | `/.env` et `/.git/config` reçoivent 403                                     |
| Limite de débit    | Connexion, inscription, réinitialisation et liens publics, en **blocage**                                  | Une rafale reçoit 429                                                       |
| Cache              | Seulement les fichiers publics et versionnés. Pages, API et erreurs jamais en cache                        | Deux visiteurs : aucun `Set-Cookie` partagé, `cf-cache-status` jamais `HIT` |
| DNS                | DNSSEC, CAA avec les seules autorités utilisées, aucun nom orphelin                                        | `dig +dnssec`, `dig CAA`                                                    |
| E-mail             | SPF, DKIM par expéditeur, DMARC `p=reject`                                                                 | `dig TXT _dmarc`                                                            |
| Domaine            | Transfert bloqué, renouvellement automatique, contact qui n'est pas sur ce domaine                         | Fiche du bureau d'enregistrement                                            |
| Journaux           | Évènements de sécurité et journal d'audit du compte copiés ailleurs                                        | Dernier fichier reçu                                                        |

## Pièges déjà rencontrés

- **`full` n'est pas `strict`.** Il chiffre sans vérifier le certificat.
- **Une règle de cache peut ignorer `Set-Cookie`.** Elle sert alors la session du premier visiteur aux suivants.
- **L'adresse de l'origine fuit ailleurs** : enregistrement e-mail, vieux sous-domaine, historique DNS. Après avoir fermé l'origine, changer d'adresse si elle a été publiée.
- **Filtrer les adresses dans nginx ne marche pas** quand `real_ip` est actif : on teste le visiteur, pas le CDN. Le verrou se pose au pare-feu.
- **Le certificat client partagé est présenté pour tous les clients du CDN.** Il prouve « vient de Cloudflare », pas « vient de ma zone ». Utiliser un certificat propre à la zone, ou vérifier aussi le nom d'hôte.
- **Les domaines apportés par les clients** ne passent pas forcément par le frontal. Lister ceux qui échappent aux règles, et leur donner les mêmes limites sur le serveur.
- **La minification et le chargement différé des scripts** réécrivent les pages et cassent CSP et navigation.
- **Un passe-droit pour les webhooks** doit viser le chemin exact, et l'application vérifie la signature.
- **Les limites du CDN ne remplacent pas celles de l'application**, qui seule connaît le compte.

## Passer en blocage sans couper le service

Même méthode pour la limite de débit, le certificat client et DMARC.

1. Observer, avec une **date de fin écrite** dès le premier jour, deux semaines au plus.
2. Lire le journal. Expliquer chaque cas légitime.
3. Bloquer sur un nom secondaire, puis partout.
4. Noter le retour arrière avant de bloquer. Pour le certificat client : le serveur d'abord, le CDN ensuite. L'ordre inverse coupe tout.

DMARC : `none`, puis `quarantine; pct=25`, puis `quarantine`, puis `reject`. Ne pas avancer tant qu'un expéditeur légitime échoue.

## Changer un réglage

1. Relever l'état avant, dans un fichier daté.
2. Écrire la différence, la raison et la commande de retour.
3. Faire approuver par une personne.
4. Appliquer, relever l'état après, vérifier de l'extérieur.
5. Reporter dans le dépôt. Au-delà de quelques règles, passer à Terraform avec un contrôle planifié des écarts.

## Vérifier

À lancer depuis une machine extérieure. Remplacer les deux valeurs.

```bash
H=exemple.fr; IP=203.0.113.10
curl -s -o /dev/null -w '%{http_code}\n' "https://$H/"
curl -s -o /dev/null -w '%{http_code}\n' "https://$H/.env"
curl -sk -o /dev/null -m 5 -w '%{http_code}\n' --resolve "$H:443:$IP" "https://$H/"
nmap --script ssl-enum-ciphers -p 443 "$H" | grep TLSv
for i in 1 2; do curl -s -o /dev/null -D - "https://$H/" | grep -iE 'strict-transport|cf-cache-status|set-cookie'; done
dig +short CAA "$H"; dig +short DS "$H"; dig +short TXT "_dmarc.$H"
```

| Commande                 | Attendu                                                                                                       |
| ------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Témoin                   | `200` ou une redirection. Sinon, le reste ne prouve rien                                                      |
| Fichier caché            | `403`                                                                                                         |
| Accès direct à l'origine | `000` (pare-feu), `400` ou `403` (certificat client)                                                          |
| Versions de TLS          | 1.2 et 1.3 seulement. Ne pas tester avec `curl --tls-max 1.1` : c'est souvent curl qui refuse, pas le serveur |
| Deux lectures de la page | HSTS présent, jamais `HIT`, surtout à la seconde                                                              |
| DNS                      | Trois réponses non vides, DMARC à `p=reject`                                                                  |
