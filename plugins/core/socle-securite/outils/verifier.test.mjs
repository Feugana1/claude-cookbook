import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { CADENCE_JOURS, TYPES_PREUVE, chargerCatalogue, evaluer } from './verifier.mjs'

const CLI = fileURLToPath(new URL('./verifier.mjs', import.meta.url))
const JOUR = '2026-12-26'
const racine = mkdtempSync(join(tmpdir(), 'socle-'))
writeFileSync(join(racine, 'a.ts'), 'garde()\n')
symlinkSync(CLI, join(racine, 'sortie'))
process.on('exit', () => rmSync(racine, { recursive: true, force: true }))

const catalogue = {
  version: '9.0.0',
  domaines: { X: 'X' },
  contextes: { ia: 'IA' },
  controles: [
    { id: 'X-01', domaine: 'X', gravite: 'P0', niveau: 1, titre: 't', preuve: ['test'], si: [] },
    {
      id: 'X-02',
      domaine: 'X',
      gravite: 'P1',
      niveau: 1,
      titre: 't',
      preuve: ['runtime'],
      si: ['ia'],
    },
    { id: 'X-03', domaine: 'X', gravite: 'P1', niveau: 3, titre: 't', preuve: ['code'], si: [] },
  ],
}
const essai = (controles, plus = {}) =>
  evaluer({
    catalogue,
    racine,
    aujourdhui: JOUR,
    profil: { niveau: 1, contextes: ['ia'], contextesExclus: {}, controles, ...plus },
  })
const bon = {
  statut: 'conforme',
  revu: JOUR,
  preuves: [{ type: 'test', ref: 'a.ts', contient: 'garde()' }],
}

test('catalogue : complet et cohérent', () => {
  const c = chargerCatalogue()
  const ids = c.controles.map((x) => x.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const x of c.controles) {
    assert.match(x.id, new RegExp(`^${x.domaine}-\\d{2}$`))
    assert.ok(c.domaines[x.domaine], x.id)
    assert.ok(CADENCE_JOURS[x.gravite], x.id)
    assert.ok([1, 2, 3].includes(x.niveau), x.id)
    for (const k of ['titre', 'exigence', 'piege']) assert.ok(x[k]?.length > 5, `${x.id} ${k}`)
    assert.ok(x.preuve.length && x.preuve.every((p) => TYPES_PREUVE.includes(p)), x.id)
    assert.ok(x.refs.length, x.id)
    for (const s of x.si) assert.ok(c.contextes[s], `${x.id} ${s}`)
  }
})

test('conforme avec sa preuve : tenu', () => {
  const r = essai({ 'X-01': bon })
  assert.deepEqual(r.erreurs, [])
  assert.equal(r.tenus.length, 1)
  assert.equal(r.applicables.length, 2)
})

test('un profil qui ment est refusé', () => {
  const cas = {
    'sans preuve': [{ ...bon, preuves: [] }, /sans preuve/],
    'mauvais type': [{ ...bon, preuves: [{ type: 'code', ref: 'a.ts' }] }, /preuve de type test/],
    'fichier disparu': [{ ...bon, preuves: [{ type: 'test', ref: 'z.ts' }] }, /disparue/],
    'texte disparu': [
      { ...bon, preuves: [{ type: 'test', ref: 'a.ts', contient: 'zzz' }] },
      /absent de/,
    ],
    'hors du projet': [{ ...bon, preuves: [{ type: 'test', ref: '../x' }] }, /hors du projet/],
    'dossier': [{ ...bon, preuves: [{ type: 'test', ref: '.' }] }, /pas un dossier/],
    'lien sortant': [{ ...bon, preuves: [{ type: 'test', ref: 'sortie' }] }, /hors du projet/],
    'na expédié': [{ statut: 'na', revu: JOUR, note: 'x' }, /justification/],
    'date future': [{ ...bon, revu: '2027-01-01' }, /futur/],
    'date impossible': [{ ...bon, revu: '2026-02-31' }, /invalide/],
    'na sans raison': [{ statut: 'na', revu: JOUR }, /justification/],
    'écart muet': [{ statut: 'ecart', revu: JOUR }, /exige une note/],
    'statut inventé': [{ statut: 'ok' }, /statut inconnu/],
  }
  for (const [nom, [saisie, attendu]] of Object.entries(cas))
    assert.match(essai({ 'X-01': saisie }).erreurs.join('\n'), attendu, nom)
  assert.match(essai({ 'Z-99': bon }).erreurs.join(), /inconnu du catalogue/)
})

test('contexte oublié refusé, contexte écarté avec raison accepté', () => {
  assert.match(essai({}, { contextes: [] }).erreurs.join(), /ni déclaré ni écarté/)
  const r = essai({}, { contextes: [], contextesExclus: { ia: 'aucun modèle appelé' } })
  assert.deepEqual(r.erreurs, [])
  assert.equal(r.applicables.length, 1)
})

test('une preuve périmée ne compte plus', () => {
  const vieux = essai({ 'X-01': { ...bon, revu: '2026-06-01' } })
  assert.equal(vieux.tenus.length, 0)
  assert.equal(vieux.bloquants.length, 1)
  // Relire le dossier ne rajeunit pas une mesure de production.
  const mesure = (date) => ({
    statut: 'conforme',
    revu: JOUR,
    preuves: [{ type: 'runtime', ref: 'relevé', date }],
  })
  assert.equal(essai({ 'X-02': mesure('2025-01-01') }).tenus.length, 0)
  assert.equal(essai({ 'X-02': mesure('2026-12-20') }).tenus.length, 1)
})

test('« sans objet » : visible, périssable, jamais total', () => {
  const na = (revu) => ({ statut: 'na', revu, note: 'aucun compte utilisateur' })
  const r = essai({ 'X-01': na(JOUR) })
  assert.deepEqual(
    r.ecartesP0.map((l) => l.controle.id),
    ['X-01']
  )
  assert.equal(essai({ 'X-01': na('2025-01-01') }).bloquants.length, 1)
  assert.match(essai({ 'X-01': na(JOUR), 'X-02': na(JOUR) }).erreurs.join(), /aucun contrôle/)
})

test('lancé par un lien symbolique : vérifie quand même', () => {
  symlinkSync(dirname(CLI), join(racine, 'lien'))
  const r = spawnSync(process.execPath, [join(racine, 'lien/verifier.mjs'), '--profil', 'non.json'])
  assert.equal(r.status, 2)
})

test('init, vérification, strict', () => {
  const lancer = (...a) =>
    spawnSync(process.execPath, [CLI, ...a], { cwd: racine, encoding: 'utf8' })
  assert.equal(lancer('init', '--profil', 'p/x.json', '--contextes', 'ue').status, 0)
  assert.equal(lancer('init', '--profil', 'p/x.json').status, 2, 'ne doit rien écraser')
  assert.equal(lancer('--profil', 'p/x.json').status, 1, 'contextes écartés sans raison')
  const f = join(racine, 'p/x.json')
  const p = JSON.parse(readFileSync(f, 'utf8'))
  for (const c of Object.keys(p.contextesExclus)) p.contextesExclus[c] = 'sans objet'
  writeFileSync(f, JSON.stringify(p))
  assert.equal(lancer('--profil', 'p/x.json').status, 0)
  assert.equal(lancer('--profil', 'p/x.json', '--strict').status, 1)
  assert.match(lancer('rapport', '--profil', 'p/x.json').stdout, /Reste à faire/)
  assert.equal(lancer('--profil', 'absent.json').status, 2)
})
