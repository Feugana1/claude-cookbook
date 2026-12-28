#!/usr/bin/env node
/**
 * Du profil vers l'extérieur : ce que l'on peut prouver, donc ce que l'on peut dire.
 *
 *   node socle-securite/outils/confiance.mjs soa    --profil <f>   # projet de déclaration d'applicabilité ISO 27001
 *   node socle-securite/outils/confiance.mjs labels --profil <f>   # labels affichables, et ce qui manque aux autres
 *   node socle-securite/outils/confiance.mjs couverture --profil <f>   # ASVS, OWASP, NIST CSF, CIS, RGPD
 *   node socle-securite/outils/confiance.mjs page   --profil <f>   # brouillon de page publique, sans aucun écart
 *
 * Le profil peut contenir :
 *   attestations : { "<label>": { emetteur, reference, perimetre, delivre, expire } }
 *   labelsAffiches : ["<label>"]   # ce que le site montre aujourd'hui ; un label non justifié fait échouer « labels »
 */
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { SOCLE, chargerCatalogue, estDate, evaluer, lanceDirectement } from './verifier.mjs'

/** Une auto-évaluation plus vieille ne se montre plus. */
export const RAPPORT_JOURS = 183

export const chargerCorrespondances = () =>
  JSON.parse(readFileSync(join(SOCLE, 'correspondances.json'), 'utf8'))

const tenu = (l) => l?.statut === 'conforme' && !l.perime
const sansObjet = (l) => l?.statut === 'hors contexte' || (l?.statut === 'na' && !l.perime)

/**
 * Tous les contrôles du catalogue, y compris ceux que le profil n'évalue pas.
 * « hors niveau » : dû, mais au-dessus du niveau visé, donc non tenu. « hors contexte » : écarté par écrit.
 */
export function etatDesControles(catalogue, profil, lignes) {
  const parId = new Map(lignes.map((l) => [l.controle.id, l]))
  for (const c of catalogue.controles) {
    if (parId.has(c.id)) continue
    const du = !c.si?.length || c.si.some((x) => profil.contextes.includes(x))
    parId.set(c.id, { controle: c, statut: du ? 'hors niveau' : 'hors contexte', perime: false })
  }
  return parId
}

/** Le statut d'une mesure est celui de ses contrôles : couverte seulement si tous sont tenus. */
export function statutMesure(mesure, parId) {
  const utiles = mesure.controles.map((id) => parId.get(id)).filter((l) => !sansObjet(l))
  if (!utiles.length) return 'À justifier'
  if (utiles.every(tenu)) return 'Couvert'
  return utiles.some((l) => tenu(l) || l?.statut === 'partiel') ? 'Partiel' : 'Écart'
}

export function manques(label, profil, parId, aujourdhui) {
  const bon = (l) => tenu(l) || (label.horsContexteAdmis && sansObjet(l))
  const out = label.controles.filter((id) => !bon(parId.get(id))).map((id) => `contrôle ${id}`)
  if (label.attestation === 'aucune') return out
  const a = profil.attestations?.[label.id]
  if (!a) return [...out, label.attestation === 'rapport' ? 'rapport daté' : 'attestation']
  if (!a.emetteur?.trim() || !a.reference?.trim() || !a.perimetre?.trim())
    out.push('émetteur, référence et périmètre')
  const max = label.joursMax ?? RAPPORT_JOURS
  if (!estDate(a.delivre) || a.delivre > aujourdhui) out.push('date de délivrance valide')
  else if ((Date.parse(aujourdhui) - Date.parse(a.delivre)) / 864e5 > max)
    out.push(`document de moins de ${max} jours`)
  if (label.attestation === 'certificat' && (!estDate(a.expire) || a.expire < aujourdhui))
    out.push('attestation en cours de validité')
  return out
}

const cellule = (m, parId) =>
  m.controles.map((id) => `${id} (${parId.get(id)?.statut ?? 'inconnu'})`).join(', ') || m.note

function soa(corr, profil, parId, date) {
  const { clauses, annexeA } = corr.iso27001
  const lignes = annexeA.map((m) => ({ m, statut: statutMesure(m, parId) }))
  const n = (s) => lignes.filter((l) => l.statut === s).length
  return [
    `# Projet de déclaration d'applicabilité ISO 27001:2022 : ${profil.projet}`,
    '',
    `Calculé le ${date} depuis le profil. À relire et à approuver : ce document n'est ni une certification, ni une SoA signée.`,
    '',
    `Couvert ${n('Couvert')}, partiel ${n('Partiel')}, écart ${n('Écart')}, à justifier ${n('À justifier')}, sur ${lignes.length} mesures.`,
    '',
    '## Clauses 4 à 10',
    '',
    '| Clause | Exigence | Statut | Contrôles |',
    '|---|---|---|---|',
    ...clauses.map(
      (c) => `| ${c.id} | ${c.titre} | ${statutMesure(c, parId)} | ${cellule(c, parId)} |`
    ),
    '',
    '## Annexe A',
    '',
    '| Mesure | Titre | Statut | Contrôles | SOC 2 (voisin) |',
    '|---|---|---|---|---|',
    ...lignes.map(
      ({ m, statut }) =>
        `| ${m.id} | ${m.titre} | ${statut} | ${cellule(m, parId)} | ${m.soc2.join(', ')} |`
    ),
    '',
  ].join('\n')
}

function couverture(corr, profil, parId, date) {
  const out = [`# Couverture des référentiels : ${profil.projet}`, '', `Calculée le ${date}.`, '']
  for (const r of corr.couverture) {
    out.push(`## ${r.titre}`, '', '| Réf. | Sujet | Statut | Contrôles |', '|---|---|---|---|')
    for (const e of r.elements)
      out.push(`| ${e.id} | ${e.titre} | ${statutMesure(e, parId)} | ${cellule(e, parId)} |`)
    out.push('')
  }
  return out.join('\n')
}

function tableauLabels(etats, affiches) {
  return [
    '| Label | Nature | Affichable | Affiché | Ce qui manque | Limite |',
    '|---|---|---|---|---|---|',
    ...etats.map(
      ({ label, manque }) =>
        `| ${label.texte} | ${label.nature} | ${manque.length ? 'non' : '**oui**'} | ${affiches.includes(label.id) ? 'oui' : 'non'} | ${manque.join(', ') || 'rien'} | ${label.limite} |`
    ),
    '',
  ].join('\n')
}

function page(etats, profil, date) {
  const prets = etats.filter((e) => !e.manque.length)
  const ligne = ({ label }) => {
    const a = profil.attestations?.[label.id]
    const fin = a?.expire ? `, expire le ${a.expire}` : ''
    const detail = a
      ? `. ${a.perimetre}. ${a.emetteur}, ${a.reference}, délivré le ${a.delivre}${fin}`
      : ''
    return label.attestation === 'aucune'
      ? `- ${label.texte}.`
      : `- **${label.texte}** : ${label.nature}${detail}.`
  }
  return [
    `# Sécurité et confiance : ${profil.projet}`,
    '',
    `Mis à jour le ${date}.`,
    '',
    ...(prets.length
      ? prets.map(ligne)
      : ['_Aucun engagement prouvé à afficher pour le moment : ne rien publier._']),
    '',
  ].join('\n')
}

export function main(argv, racine = process.cwd()) {
  const [commande, ...reste] = argv
  const lire = (nom) => {
    const i = reste.indexOf(nom)
    return i >= 0 ? reste[i + 1] : undefined
  }
  const fichier = lire('--profil')
  const date = lire('--date') ?? new Date().toISOString().slice(0, 10)
  if (!['soa', 'couverture', 'labels', 'page'].includes(commande) || !fichier || !estDate(date))
    throw new Error(
      'usage : confiance.mjs soa|couverture|labels|page --profil <fichier> [--date AAAA-MM-JJ]'
    )

  const catalogue = chargerCatalogue()
  const corr = chargerCorrespondances()
  const profil = JSON.parse(readFileSync(resolve(racine, fichier), 'utf8'))
  profil.contextes ??= []
  const r = evaluer({ catalogue, profil, racine, aujourdhui: date })
  // Un profil incohérent ne sert de base à aucune affirmation.
  if (r.erreurs.length)
    throw new Error(`profil incohérent, lancer verifier.mjs :\n  ${r.erreurs.join('\n  ')}`)
  const parId = etatDesControles(catalogue, profil, r.lignes)
  const etats = corr.labels.map((label) => ({ label, manque: manques(label, profil, parId, date) }))

  if (commande === 'soa') process.stdout.write(soa(corr, profil, parId, date))
  if (commande === 'couverture') process.stdout.write(couverture(corr, profil, parId, date))
  if (commande === 'page') process.stdout.write(page(etats, profil, date))
  if (commande !== 'labels') return 0

  const affiches = profil.labelsAffiches ?? []
  const connus = new Set(corr.labels.map((l) => l.id))
  process.stdout.write(tableauLabels(etats, affiches))
  const fautes = [
    ...affiches.filter((id) => !connus.has(id)).map((id) => `label inconnu : ${id}`),
    ...etats
      .filter((e) => e.manque.length && affiches.includes(e.label.id))
      .map((e) => `affiché sans preuve : ${e.label.id}, manque ${e.manque.join(', ')}`),
  ]
  for (const f of fautes) console.error(`✖ ${f}`)
  return fautes.length ? 1 : 0
}

if (lanceDirectement(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2))
  } catch (e) {
    console.error(`✖ ${e.message}`)
    process.exitCode = 2
  }
}
