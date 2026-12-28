import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { chargerCatalogue } from './verifier.mjs'
import { REGLES, analyser, comparer } from './gardes.mjs'

const CLI = fileURLToPath(new URL('./gardes.mjs', import.meta.url))
// Un hook git exporte GIT_DIR et GIT_INDEX_FILE : sans ce tri, les dépôts jetables écriraient dans le vrai.
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')))
const CHEMINS = [
  'src/a.ts',
  'views/a.html',
  '.github/workflows/a.yml',
  'docker-compose.yml',
  'Dockerfile',
  'a.sh',
]

for (const regle of REGLES) {
  const chemin = CHEMINS.find((c) => regle.fichiers.test(c))
  test(`${regle.id} ${regle.titre}`, () => {
    assert.ok(chemin, 'aucun type de fichier testable')
    assert.ok(regle.ko.length && regle.ok.length, 'un exemple fautif et un correct sont exigés')
    for (const l of regle.ko)
      assert.equal(analyser(chemin, l, [regle]).length, 1, `doit échouer : ${l}`)
    for (const l of regle.ok)
      assert.equal(analyser(chemin, l, [regle]).length, 0, `doit passer : ${l}`)
  })
}

test('chaque garde renvoie à un contrôle du catalogue', () => {
  const ids = new Set(chargerCatalogue().controles.map((c) => c.id))
  for (const r of REGLES) assert.ok(ids.has(r.controle), `${r.id} vers ${r.controle}`)
})

test('exemption : acceptée avec une raison, refusée sans', () => {
  const g14 = REGLES.filter((r) => r.id === 'G14')
  const ko = 'p.catch(() => {})'
  assert.equal(analyser('a.ts', `// socle-ok:G14 sonde facultative\n${ko}`, g14).length, 0)
  assert.equal(analyser('a.ts', `// socle-ok:G14\n${ko}`, g14).length, 1)
  const g11 = REGLES.filter((r) => r.id === 'G11')
  for (const vide of ['{{-- socle-ok:G11 --}}', '<!-- socle-ok:G11 -->'])
    assert.equal(analyser('a.html', `${vide}\n<div v-html="x">`, g11).length, 1, vide)
})

test('cliquet : tolère la dette, refuse la hausse, signale la baisse', () => {
  const t = [{ regle: { id: 'G14' }, chemin: 'a.ts' }]
  assert.deepEqual(comparer(t, { 'G14 a.ts': 1 }).nouveaux, [])
  assert.deepEqual(comparer([...t, ...t], { 'G14 a.ts': 1 }).nouveaux, ['G14 a.ts'])
  assert.deepEqual(comparer([], { 'G14 a.ts': 1 }).resorbes, ['G14 a.ts'])
})

function depot(fichiers) {
  const d = mkdtempSync(join(tmpdir(), 'socle-'))
  /* eslint-disable sonarjs/no-os-command-from-path -- git du poste, dépôt jetable */
  execFileSync('git', ['init', '-q'], { cwd: d, env: ENV })
  for (const [f, c] of Object.entries(fichiers)) writeFileSync(join(d, f), c)
  execFileSync('git', ['add', '-f', '.'], { cwd: d, env: ENV })
  /* eslint-enable sonarjs/no-os-command-from-path */
  return d
}
const lancer = (cwd, ...args) =>
  spawnSync(process.execPath, [CLI, ...args], { cwd, env: ENV, encoding: 'utf8' })

test('en ligne de commande : échoue, gèle, puis échoue sur la nouveauté', () => {
  const d = depot({ 'a.ts': 'p.catch(() => {})\n', '.env': 'X=1\n', '.env.example': 'X=\n' })
  try {
    const r = lancer(d)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /G14 a\.ts:1/)
    assert.match(r.stderr, /G15 \.env:/)
    assert.doesNotMatch(r.stderr, /env\.example/)
    assert.equal(lancer(d, '--base', 'b.json', '--ecrire-base').status, 0)
    assert.equal(Object.keys(JSON.parse(readFileSync(join(d, 'b.json'), 'utf8'))).length, 2)
    assert.equal(lancer(d, '--base', 'b.json').status, 0)
    writeFileSync(join(d, 'a.ts'), 'p.catch(() => {})\nq.catch(() => {})\n')
    assert.equal(lancer(d, '--base', 'b.json').status, 1)
  } finally {
    rmSync(d, { recursive: true, force: true })
  }
})

test('lancé par un lien ou depuis un sous-dossier : même verdict', () => {
  const d = depot({ 'a.ts': 'p.catch(() => {})\n' })
  try {
    mkdirSync(join(d, 'sous'))
    assert.equal(lancer(join(d, 'sous')).status, 1)
    symlinkSync(dirname(CLI), join(d, 'lien'))
    const r = spawnSync(process.execPath, [join(d, 'lien/gardes.mjs')], { cwd: d, env: ENV })
    assert.equal(r.status, 1)
  } finally {
    rmSync(d, { recursive: true, force: true })
  }
})

test('code illisible : signalé, jamais sauté en silence', () => {
  assert.equal(analyser('a.ts', 'x'.repeat(6000), []).length, 1)
  const d = depot({ 'a.ts': 'x\0y', 'b.ts': 'ok' })
  try {
    assert.match(lancer(d).stderr, /G00 a\.ts/)
  } finally {
    rmSync(d, { recursive: true, force: true })
  }
})

test('rien à analyser : échec, jamais un vert', () => {
  for (const fichiers of [{}, { 'main.inconnu': 'x' }]) {
    const d = depot(fichiers)
    try {
      assert.equal(lancer(d).status, 2)
    } finally {
      rmSync(d, { recursive: true, force: true })
    }
  }
})

test('lancés dans un hook, ces tests ne touchent pas au dépôt appelant', () => {
  if (process.env.SOCLE_TEMOIN) return
  const d = depot({ 'a.ts': 'ok' })
  try {
    const index = join(d, '.git/index')
    const etat = () => [readFileSync(index, 'hex'), readFileSync(join(d, '.git/config'), 'utf8')]
    const avant = etat()
    const env = { ...ENV, GIT_DIR: join(d, '.git'), GIT_INDEX_FILE: index, SOCLE_TEMOIN: '1' }
    delete env.NODE_TEST_CONTEXT
    const r = spawnSync(process.execPath, ['--test', fileURLToPath(import.meta.url)], {
      cwd: d,
      env,
    })
    assert.equal(r.status, 0, String(r.stdout))
    assert.deepEqual(etat(), avant)
  } finally {
    rmSync(d, { recursive: true, force: true })
  }
})
