# Durcissement du serveur

Cible pour un hôte Linux qui fait tourner des conteneurs derrière un frontal. Contrôles INF, SEC-05, SEC-06 et CON. Tout passe par un outil versionné (Ansible ou équivalent) : un réglage fait à la main est un réglage perdu.

## Cible et preuve

| Couche       | Cible                                                                                                                                                                 | Preuve sur le serveur                                                            |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Accès        | Clé seulement (`PasswordAuthentication` **et** `KbdInteractiveAuthentication` à `no`), pas de `root`, un compte par personne, SSH fermé à Internet ou derrière un VPN | `sshd -T \| grep -E 'permitrootlogin\|passwordauth\|kbdinteractive\|allowusers'` |
| Droits       | `sudo` nominatif et journalisé. Le groupe `docker` **équivaut à root** : le réserver                                                                                  | `getent group docker wheel sudo`                                                 |
| Pare-feu     | Tout fermé sauf le nécessaire, IPv4 et IPv6. 80 et 443 limités au frontal                                                                                             | Balayage depuis une autre machine                                                |
| Mises à jour | Correctifs de sécurité quotidiens, redémarrage planifié                                                                                                               | `needs-restarting -r` ou `/var/run/reboot-required`                              |
| Isolation    | SELinux ou AppArmor en mode bloquant                                                                                                                                  | `getenforce`                                                                     |
| Noyau        | Réglages réseau de base, pas de transfert inutile                                                                                                                     | `sysctl` comparé au dépôt                                                        |
| Traces       | `auditd` sur comptes, sudo, SSH, unités système et Docker. Copie hors du serveur                                                                                      | Une ligne de test retrouvée dans la copie                                        |
| Intégrité    | AIDE ou équivalent, base de référence hors du serveur                                                                                                                 | Dernier rapport                                                                  |
| Horloge      | `chrony` actif, dérive surveillée                                                                                                                                     | `chronyc tracking`                                                               |
| Force brute  | `fail2ban` si SSH reste public                                                                                                                                        | `fail2ban-client status sshd`                                                    |
| Secrets      | Fichiers en `0600`, un par service, absents des images et de l'historique                                                                                             | `docker history`, `docker inspect`                                               |
| Voisins      | Aucun autre site, ou une autre machine                                                                                                                                | Liste des hôtes virtuels et des conteneurs                                       |
| Disque       | Chiffrement chez l'hébergeur, alerte avant saturation, journaux à taille bornée                                                                                       | Alerte déclenchée une fois                                                       |

## Conteneurs

```yaml
services:
  app:
    image: registre/app@sha256:... # empreinte, jamais une étiquette mobile
    user: '10001:10001'
    read_only: true
    tmpfs: ['/tmp:size=256m,noexec,nosuid']
    cap_drop: [ALL]
    security_opt: ['no-new-privileges:true']
    pids_limit: 256
    mem_limit: 1g
    ports: ['127.0.0.1:3000:3000'] # sans adresse, Docker ouvre le port au monde malgré le pare-feu
    networks: [front, data]
  db:
    networks: [data] # aucun port publié
networks:
  front:
  data:
    internal: true
```

- **Jamais le socket Docker** dans un conteneur, même en lecture seule : l'API donne la main sur l'hôte. Un collecteur lit les fichiers de journaux ou passe par un mandataire filtrant.
- Une seule variable d'environnement par besoin. `env_file` complet donne toutes les clés à chaque service.
- Un traitement de fichiers non fiables (image, PDF, vidéo) tourne dans un conteneur à part, sans réseau sortant.
- Mot de passe obligatoire pour le cache, même en réseau interne, et refus de démarrer sans lui.

- **Un port publié contourne les règles d'entrée du pare-feu** (`ufw`, `INPUT`). Si le serveur web est lui-même un conteneur, limiter 80 et 443 au frontal dans la chaîne `DOCKER-USER`, puis le prouver par un balayage externe.

## Serveur web

- Version masquée, serveur par défaut qui refuse les hôtes inconnus.
- Taille et durée bornées **par chemin** : grandes pour l'envoi de fichiers, petites ailleurs.
- `limit_req` sur connexion et liens publics, en plus du frontal.
- Adresse réelle du visiteur acceptée du seul frontal, liste d'adresses renouvelée automatiquement.
- Chemins à jeton caviardés dans les journaux.
- Un nom de fichier de configuration dans le dépôt n'est pas une preuve qu'il est chargé : comparer avec `nginx -T`.

## Ordre d'application

Pour ne pas se couper l'accès :

1. Garder une session ouverte et tester la console de secours de l'hébergeur.
2. Accès par clé et comptes nominatifs, puis fermeture des mots de passe.
3. Pare-feu en règle permanente, puis redémarrage volontaire : tout doit repartir seul.
4. Mises à jour, horloge, traces.
5. Conteneurs, un service à la fois.
6. Fermeture de l'origine ([frontal](frontal-cloudflare.md)).
7. Nouveau balayage externe, puis reconstruction d'un serveur vide à partir du dépôt.

## Relevé mensuel

Garder la sortie datée comme preuve `runtime`. Aucune de ces commandes ne modifie le serveur ni n'affiche de secret.

```bash
sudo sshd -T | grep -E '^(permitrootlogin|passwordauthentication|kbdinteractiveauthentication|allowusers)'
sudo ss -tulpn
getenforce 2>/dev/null || sudo aa-status; chronyc tracking | head -3; uname -r; uptime -p
sudo docker ps -q | xargs sudo docker inspect --format '{{.Name}} user={{.Config.User}} caps={{.HostConfig.CapDrop}} opt={{.HostConfig.SecurityOpt}} ro={{.HostConfig.ReadonlyRootfs}} priv={{.HostConfig.Privileged}}'
sudo docker ps -q | xargs sudo docker inspect --format '{{.Name}} {{range .Mounts}}{{.Source}} {{end}}' | grep docker.sock
```

Depuis une autre machine, en IPv4 puis avec `-6` :

```bash
nmap -Pn -p- 203.0.113.10
```

Référence détaillée : les [CIS Benchmarks](https://www.cisecurity.org/cis-benchmarks) du système et de Docker.
