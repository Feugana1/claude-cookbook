import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { chargerCatalogue } from './verifier.mjs'
import { chargerCorrespondances, etatDesControles, manques, statutMesure } from './confiance.mjs'

const CLI = fileURLToPath(new URL('./confiance.mjs', import.meta.url))
const JOUR = '2026-12-26'
const ligne = (statut, perime = false) => ({ statut, perime })

test('correspondances : 93 mesures, contrôles réels, labels uniques', () => {
  const ids = new Set(chargerCatalogue().controles.map((c) => c.id))
  const { iso27001, labels } = chargerCorrespondances()
  assert.equal(iso27001.annexeA.length, 93)
  assert.equal(new Set(iso27001.annexeA.map((m) => m.id)).size, 93)
  assert.equal(new Set(labels.map((l) => l.id)).size, labels.length)
  for (const x of [...iso27001.clauses, ...iso27001.annexeA, ...labels])
    for (const id of x.controles) assert.ok(ids.has(id), `${x.id} vers ${id}`)
  for (const m of iso27001.annexeA) assert.ok(m.controles.length || m.note, m.id)
  for (const l of labels) assert.equal(l.attestation === 'certificat', l.joursMax > 0, l.id)
  for (const l of labels) assert.ok(l.controles.length || l.attestation === 'certificat', l.id)
})

test('couverture : chaque élément a un contrôle, ou une exclusion écrite', () => {
  const ids = new Set(chargerCatalogue().controles.map((c) => c.id))
  const { couverture } = chargerCorrespondances()
  const tailles = Object.fromEntries(couverture.map((r) => [r.id, r.elements.length]))
  const attendu = {
    'asvs': 17,
    'top10': 10,
    'api-top10': 10,
    'llm-top10': 10,
    'csf': 22,
    'cis': 18,
  }
  for (const [id, n] of Object.entries(attendu)) assert.equal(tailles[id], n, id)
  for (const r of couverture)
    for (const e of r.elements) {
      assert.ok(e.controles.length || e.note, `${r.id} ${e.id}`)
      for (const id of e.controles) assert.ok(ids.has(id), `${r.id} ${e.id} vers ${id}`)
    }
})

test('une mesure ne vaut pas mieux que ses contrôles', () => {
  const m = { controles: ['A', 'B'] }
  const s = (a, b) =>
    statutMesure(
      m,
      new Map([
        ['A', a],
        ['B', b],
      ])
    )
  assert.equal(s(ligne('conforme'), ligne('conforme')), 'Couvert')
  assert.equal(s(ligne('conforme'), ligne('conforme', true)), 'Partiel')
  assert.equal(s(ligne('conforme'), ligne('ecart')), 'Partiel')
  assert.equal(s(ligne('ecart'), ligne('non-verifie')), 'Écart')
  assert.equal(s(ligne('na'), ligne('na')), 'À justifier')
  assert.equal(s(ligne('conforme'), ligne('hors contexte')), 'Couvert')
  assert.equal(s(ligne('conforme'), ligne('hors niveau')), 'Partiel', 'dû mais jamais évalué')
  assert.equal(s(ligne('conforme'), undefined), 'Partiel')
})

test('un profil de niveau 1 ne couvre pas ce que le niveau 2 exige', () => {
  const catalogue = chargerCatalogue()
  const profil = { niveau: 1, contextes: Object.keys(catalogue.contextes) }
  const lignes = catalogue.controles
    .filter((c) => c.niveau === 1)
    .map((controle) => ({ controle, ...ligne('conforme') }))
  const parId = etatDesControles(catalogue, profil, lignes)
  const mesure = (id) => chargerCorrespondances().iso27001.annexeA.find((m) => m.id === id)
  assert.equal(statutMesure(mesure('A.8.3'), parId), 'Partiel')
  assert.equal(parId.get('ACC-04').statut, 'hors niveau')
  const asvs = chargerCorrespondances().labels.find((l) => l.id === 'asvs')
  assert.ok(manques(asvs, profil, parId, JOUR).includes('contrôle ACC-05'))
})

test('label : contrôles et attestation valides exigés', () => {
  const label = { id: 'x', attestation: 'certificat', joursMax: 366, controles: ['A'] }
  const oui = new Map([['A', ligne('conforme')]])
  const a = {
    emetteur: 'Organisme',
    reference: 'N° 1',
    perimetre: 'Produit',
    delivre: '2026-01-01',
    expire: '2027-01-01',
  }
  const m = (att, carte = oui, l = label) => manques(l, { attestations: { x: att } }, carte, JOUR)
  assert.deepEqual(m(a), [])
  assert.equal(m(undefined).length, 1)
  assert.equal(m({ ...a, expire: '2026-12-25' }).length, 1)
  assert.equal(m({ ...a, reference: ' ' }).length, 1)
  assert.equal(m({ ...a, delivre: '2027-01-01' }).length, 1)
  assert.equal(m(a, new Map([['A', ligne('partiel')]])).length, 1)
  assert.equal(m(a, new Map()).length, 1, 'contrôle hors contexte : non prouvé')
  assert.equal(m({ ...a, delivre: '2017-01-01', expire: '2099-01-01' }).length, 1, 'trop vieux')
  assert.equal(m({ ...a, perimetre: undefined }).length, 1)
  const hors = new Map([['A', ligne('hors contexte')]])
  assert.equal(m(a, hors).length, 1, 'hors contexte : le fait n’est pas prouvé')
  assert.deepEqual(m(a, hors, { ...label, horsContexteAdmis: true }), [])
  const rapport = { ...label, attestation: 'rapport', joursMax: undefined }
  assert.deepEqual(m({ ...a, delivre: '2026-12-01' }, oui, rapport), [])
  assert.equal(m(a, oui, rapport).length, 1, 'rapport trop vieux')
})

test('ligne de commande : un label affiché sans preuve échoue, la page ne montre rien de faux', () => {
  const d = mkdtempSync(join(tmpdir(), 'socle-'))
  const contextes = Object.keys(chargerCatalogue().contextes)
  const base = { projet: 'P', socle: '0', niveau: 1, contextes, contextesExclus: {}, controles: {} }
  const lancer = (commande, plus) => {
    writeFileSync(join(d, 'p.json'), JSON.stringify({ ...base, ...plus }))
    return spawnSync(process.execPath, [CLI, commande, '--profil', 'p.json', '--date', JOUR], {
      cwd: d,
      encoding: 'utf8',
    })
  }
  try {
    assert.equal(lancer('labels', {}).status, 0)
    assert.equal(lancer('labels', { labelsAffiches: ['iso-27001'] }).status, 1)
    assert.equal(lancer('labels', { labelsAffiches: ['inconnu'] }).status, 1)
    const certif = {
      emetteur: 'O',
      reference: '1',
      perimetre: 'Produit',
      delivre: '2026-01-01',
      expire: '2029-01-01',
    }
    const vrai = { labelsAffiches: ['iso-27001'], attestations: { 'iso-27001': certif } }
    assert.equal(lancer('labels', vrai).status, 0)
    assert.match(lancer('page', vrai).stdout, /ISO\/IEC 27001.*Produit.*expire le 2029-01-01/)
    assert.match(lancer('page', {}).stdout, /ne rien publier/)
    assert.match(lancer('soa', {}).stdout, /A\.8\.34/)
    assert.match(lancer('couverture', {}).stdout, /NIST/)
    assert.equal(lancer('soa', { contextes: [] }).status, 2, 'profil incohérent')
  } finally {
    rmSync(d, { recursive: true, force: true })
  }
})
