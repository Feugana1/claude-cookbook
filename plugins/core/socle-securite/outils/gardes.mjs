#!/usr/bin/env node
/**
 * Gardes statiques portables. Zéro dépendance, Node >= 20, dépôt git requis.
 *
 *   node socle-securite/outils/gardes.mjs [--base <f>]             # échoue sur toute occurrence nouvelle
 *   node socle-securite/outils/gardes.mjs --base <f> --ecrire-base # gèle la dette existante
 *
 * Exemption : `socle-ok:<ID> <raison>` sur la ligne ou la ligne au-dessus. Sans raison, elle est refusée.
 * Limite assumée : des motifs ligne à ligne. Un vert dit « motif absent », jamais « pas de faille ».
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { lanceDirectement } from './verifier.mjs'

const CODE = /\.(?:m?[jt]sx?|c[jt]s|py|php|rb|go|java|kt)$/
const VUE = /\.(edge|html?|vue|svelte|hbs|ejs|blade\.php|twig|jsx|tsx|njk)$/
const WORKFLOW = /^\.github\/(workflows|actions)\/.*\.ya?ml$/
const COMPOSE = /(^|\/)(docker-)?compose[^/]*\.ya?ml$/
const DOCKERFILE = /(^|\/)[^/]*Dockerfile[^/]*$/
const SCRIPT = /\.(sh|bash|ya?ml)$/
const TESTS = /(?:(?:^|\/)(?:tests?|__tests__|spec|fixtures)\/)|(?:\.(?:test|spec)\.[^/]+$)/

/** `ko` et `ok` sont exécutés par gardes.test.mjs : une règle sans exemple n'entre pas ici. */
export const REGLES = [
  {
    id: 'G01',
    controle: 'CRY-01',
    fichiers: CODE,
    titre: 'Aléa prévisible pour un secret',
    motif:
      /(token|secret|password|passwd|otp|nonce|code|pin)\w*\s*[:=].*(Math\.random\(|\brandom\.(random|randint|choice)\()/i,
    ko: ['const token = Math.random().toString(36)'],
    ok: ['const x = Math.random()', 'const token = randomBytes(32)'],
  },
  {
    id: 'G02',
    controle: 'INJ-01',
    fichiers: CODE,
    titre: 'Valeur interpolée dans du SQL brut',
    motif:
      /\b(rawQuery|whereRaw|havingRaw|orderByRaw|selectRaw|\$queryRawUnsafe|\$executeRawUnsafe)\(\s*`[^`]*\$\{/,
    ko: ['db.rawQuery(`SELECT * FROM t WHERE id = ${id}`)'],
    ok: ["db.rawQuery('SELECT * FROM t WHERE id = ?', [id])"],
  },
  {
    id: 'G03',
    controle: 'SEC-01',
    fichiers: /./,
    tests: true,
    titre: 'Secret reconnaissable dans le dépôt',
    motif:
      /-----BEGIN ([A-Z]+ )?PRIVATE KEY-----(\s*$|\\n|\s*[A-Za-z\d+/]{16})|\b(sk|rk)_live_[\da-zA-Z]{16,}|\bAKIA[\dA-Z]{16}\b|\bgh[pousr]_[A-Za-z\d]{36}\b|\bxox[baprs]-\d{8,}-[\dA-Za-z-]{10,}/,
    ko: [
      'key = "sk_' + 'live_0123456789abcdefXYZ"',
      '-----BEGIN PRIVATE ' + 'KEY-----',
      '"private_key": "-----BEGIN PRIVATE ' + 'KEY-----\\nMIIE"',
    ],
    ok: ["prefix: 'sk_live_'"],
  },
  {
    id: 'G04',
    controle: 'CHA-03',
    fichiers: WORKFLOW,
    titre: 'Action CI tierce non épinglée par empreinte',
    motif: /^\s*-?\s*uses:\s*['"]?(?!\.\/|docker:)[^@\s'"]+@(?![0-9a-f]{40}\b)/,
    ko: ['      - uses: actions/checkout@v4'],
    ok: [
      '  - uses: actions/checkout@0123456789abcdef0123456789abcdef01234567 # v4',
      '  - uses: ./.github/actions/x',
    ],
  },
  {
    id: 'G05',
    controle: 'CHA-04',
    fichiers: WORKFLOW,
    titre: 'Donnée contrôlée par un tiers interpolée dans la CI',
    // `env:` est l'écriture sûre : la valeur y est une donnée, pas du shell.
    motif:
      /^(?!\s*[A-Z_][A-Z0-9_]*:).*\$\{\{[^}]*github\.(head_ref|event\.(issue|pull_request|comment|review|discussion)\.(title|body|head\.ref))/,
    ko: ['        run: echo "${{ github.event.pull_request.title }}"'],
    ok: ['          PR_TITLE: ${{ github.event.pull_request.title }}'],
  },
  {
    id: 'G06',
    controle: 'CHA-04',
    fichiers: WORKFLOW,
    titre: 'pull_request_target : secrets exposés au code d’un fork',
    motif: /^\s*-?\s*pull_request_target\s*:?/,
    ko: ['  pull_request_target:'],
    ok: ['  pull_request:'],
  },
  {
    id: 'G07',
    controle: 'CHA-05',
    fichiers: DOCKERFILE,
    titre: 'Image de base non épinglée par empreinte',
    motif: /^\s*FROM\s+(?:--\S+\s+)*(?!scratch\b|--)(?!\S+@sha256:)(\S+)/i,
    // Une étape précédente du même fichier n'est pas une image à épingler.
    sauf: ([, image], avant) =>
      avant.some(
        (l) => /^\s*FROM\s.*\sAS\s+(\S+)/i.exec(l)?.[1].toLowerCase() === image.toLowerCase()
      ),
    ko: [
      'FROM node:24-alpine',
      '  FROM nginx',
      'FROM ubuntu AS base',
      'FROM --platform=$BUILDPLATFORM node:24',
    ],
    ok: ['FROM node:24-alpine@sha256:abc AS base\nFROM base AS build', 'FROM scratch'],
  },
  {
    id: 'G08',
    controle: 'INF-02',
    fichiers: COMPOSE,
    titre: 'Base ou cache publié sur toutes les interfaces',
    motif:
      /^\s*-\s*['"]?(0\.0\.0\.0:)?(\d+|\$\{[^}]*\}):(5432|3306|6379|27017|9200|11211|3310)['"]?\s*(#.*)?$/,
    ko: ["      - '5432:5432'", '      - "${DB_PORT:-5432}:5432"'],
    ok: ["      - '127.0.0.1:5432:5432'", "      - '80:80'"],
  },
  {
    id: 'G09',
    controle: 'INF-03',
    fichiers: COMPOSE,
    titre: 'Conteneur à privilèges ou socket Docker monté',
    motif: /^\s*privileged:\s*true|^\s*-\s*['"]?\/var\/run\/docker\.sock/,
    ko: ['    privileged: true', '      - /var/run/docker.sock:/var/run/docker.sock'],
    ok: ['    privileged: false'],
  },
  {
    id: 'G10',
    controle: 'CRY-03',
    fichiers: new RegExp(`${CODE.source}|${SCRIPT.source}|${DOCKERFILE.source}`),
    titre: 'Vérification TLS désactivée',
    motif:
      /rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED\s*[=:]\s*['"]?0|\bverify\s*=\s*False\b|\bcurl\b(?:"[^"]*"|'[^']*'|[^|;&"'])*\s(-[a-zA-Z]*k[a-zA-Z]*|--insecure)(?=[\s;|&)"'`]|$)/,
    ko: [
      'ssl: { rejectUnauthorized: false }',
      'curl -sk https://x/',
      'curl "https://x/?a=1&b=2" -k',
      'x=$(curl -sk)',
      'curl https://x -k|jq .',
    ],
    ok: ['ssl: { rejectUnauthorized: true }', 'curl -s https://x/'],
  },
  {
    id: 'G11',
    controle: 'INJ-02',
    fichiers: VUE,
    titre: 'HTML non échappé dans une vue',
    motif:
      /dangerouslySetInnerHTML|\bv-html=|\{@html\s|\|\s*(safe|raw)\b|\{!!|\{\{\{(?!.*(sanitize|csrf))/i,
    ko: ['<div v-html="bio">', '{{{ user.bio }}}'],
    ok: ['{{ user.bio }}', '{{{ sanitizeHtml(user.bio) }}}'],
  },
  {
    id: 'G12',
    controle: 'CRY-02',
    fichiers: CODE,
    titre: 'Signature ou empreinte comparée avec === (canal temporel)',
    motif:
      /\b\w*(signature|hmac|digest)\w*\s*[!=]==?\s*(?!null|undefined|''|""|['"`]|true|false|\d)\w|[!=]==?\s*\w*(expectedSignature|computedHmac)\b/i,
    ko: ['if (signature === expected) {'],
    ok: ['if (signature === undefined) {', 'timingSafeEqual(signature, expected)'],
  },
  {
    id: 'G13',
    controle: 'INJ-04',
    fichiers: CODE,
    titre: 'Commande système construite par interpolation',
    motif: /\b(exec|execSync|spawnSync|spawn|system|popen)\(\s*`[^`]*\$\{|shell\s*=\s*True/,
    ko: ['execSync(`convert ${name} out.png`)'],
    ok: ["execFileSync('convert', [name, 'out.png'])"],
  },
  {
    id: 'G14',
    controle: 'JOU-04',
    fichiers: CODE,
    titre: 'Erreur avalée sans trace',
    motif:
      /\bcatch\s*(\([^)]*\))?\s*\{\s*\}|\.catch\(\s*\(\w*\)\s*=>\s*(\{\s*\}|null|undefined)\s*\)|^\s*except[^:]*:\s*pass\s*$/,
    ko: ['p.catch(() => {})', 'try { x() } catch {}'],
    ok: ["p.catch(swallow('op'))"],
  },
]

const FICHIER_ENV =
  /(^|\/)\.env(\.(?!.*(example|sample|template|dist)\b)[^/]*)?$|(^|\/)\.env\.keys$/

/** Ce qui n'a pas pu être lu compte comme une occurrence : une garde aveugle le dit. */
const ILLISIBLE = {
  id: 'G00',
  controle: 'CHA-02',
  titre: 'Code non analysé (binaire ou trop long)',
}
const LIGNE_MAX = 5000
const estCode = (f) => [CODE, VUE, WORKFLOW, COMPOSE, DOCKERFILE, SCRIPT].some((m) => m.test(f))

export function analyser(chemin, contenu, regles = REGLES) {
  const trouves = []
  const lignes = contenu.split('\n')
  for (const r of regles) {
    if (!r.fichiers.test(chemin) || (!r.tests && TESTS.test(chemin))) continue
    lignes.forEach((texte, i) => {
      const m = texte.length > LIGNE_MAX ? null : r.motif.exec(texte)
      if (!m || r.sauf?.(m, lignes.slice(0, i))) return
      // La raison commence par un mot : une fin de commentaire n'en est pas une.
      const exempt = new RegExp(`socle-ok:${r.id}\\s+\\p{L}{3,}`, 'u')
      if (exempt.test(texte) || exempt.test(lignes[i - 1] ?? '')) return
      trouves.push({ regle: r, chemin, ligne: i + 1 })
    })
  }
  if (estCode(chemin))
    lignes.forEach((texte, i) => {
      if (texte.length > LIGNE_MAX) trouves.push({ regle: ILLISIBLE, chemin, ligne: i + 1 })
    })
  return trouves
}

/** Dette tolérée comptée par règle et par fichier : la baisser oblige à la regeler plus bas. */
export function comparer(trouves, base) {
  const reel = {}
  for (const t of trouves) {
    const cle = `${t.regle.id} ${t.chemin}`
    reel[cle] = (reel[cle] ?? 0) + 1
  }
  return {
    reel,
    nouveaux: Object.entries(reel)
      .filter(([k, n]) => n > (base[k] ?? 0))
      .map(([k]) => k),
    resorbes: Object.keys(base).filter((k) => (reel[k] ?? 0) < base[k]),
  }
}

function main(argv) {
  const i = argv.indexOf('--base')
  const base = i >= 0 && argv[i + 1] ? resolve(argv[i + 1]) : null
  const ecrire = argv.includes('--ecrire-base')
  if ((i >= 0 && !base) || (ecrire && !base)) throw new Error('--base attend un fichier')
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- git du poste, arguments fixes
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 })
  // Toujours le dépôt entier, même lancé depuis un sous-dossier.
  process.chdir(git('rev-parse', '--show-toplevel').trimEnd())
  const suivis = git('ls-files', '-z')
    .split('\0')
    .filter((f) => f && existsSync(f) && !f.includes('socle-securite/outils/'))
  if (!suivis.length) throw new Error('aucun fichier suivi par git : rien analysé')

  const trouves = []
  let lus = 0
  let code = 0
  for (const f of suivis) {
    if (FICHIER_ENV.test(f))
      trouves.push({
        regle: { id: 'G15', controle: 'SEC-01', titre: 'Fichier .env suivi par git' },
        chemin: f,
        ligne: 1,
      })
    if (!REGLES.some((r) => r.fichiers.test(f))) continue
    if (CODE.test(f) || VUE.test(f)) code++
    let buf
    try {
      buf = readFileSync(f)
    } catch (e) {
      if (e.code === 'EISDIR') continue // sous-module git
      throw e
    }
    if (buf.length > 2e6 || buf.includes(0)) {
      if (estCode(f)) trouves.push({ regle: ILLISIBLE, chemin: f, ligne: 1 })
      continue
    }
    lus++
    trouves.push(...analyser(f, buf.toString('utf8')))
  }

  if (!code) throw new Error('aucun fichier de code reconnu : rien analysé')

  const connue = base && existsSync(base) ? JSON.parse(readFileSync(base, 'utf8')) : {}
  const { reel, nouveaux, resorbes } = comparer(trouves, connue)
  if (ecrire) {
    const trie = Object.fromEntries(Object.entries(reel).sort(([a], [b]) => a.localeCompare(b)))
    writeFileSync(base, JSON.stringify(trie, null, 2) + '\n')
    console.log(`Dette gelée : ${trouves.length} occurrence(s) dans ${base}`)
    return 0
  }
  console.log(
    `${lus} fichiers lus, ${trouves.length} occurrence(s), ${nouveaux.length} fichier(s) en hausse`
  )
  for (const t of trouves)
    if (nouveaux.includes(`${t.regle.id} ${t.chemin}`))
      console.error(
        `  ✖ ${t.regle.id} ${t.chemin}:${t.ligne} ${t.regle.titre} (contrôle ${t.regle.controle})`
      )
  if (nouveaux.length)
    console.error(
      '  Corriger, ou exempter sur la ligne du dessus : socle-ok:<garde> <raison, un mot d’abord>'
    )
  if (resorbes.length)
    console.log(
      `  ${resorbes.length} dette(s) résorbée(s) : relancer avec --ecrire-base pour verrouiller`
    )
  return nouveaux.length ? 1 : 0
}

if (lanceDirectement(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2))
  } catch (e) {
    console.error(`✖ ${e.message}`)
    process.exitCode = 2
  }
}
