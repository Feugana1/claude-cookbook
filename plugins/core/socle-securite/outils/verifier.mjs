#!/usr/bin/env node
/**
 * Vérifie le profil d'un projet contre le catalogue du socle. Zéro dépendance, Node >= 20.
 *
 *   node socle-securite/outils/verifier.mjs init    [--profil <f>] [--projet <nom>] [--niveau 1|2|3] [--contextes a,b]
 *   node socle-securite/outils/verifier.mjs         [--profil <f>] [--strict] [--date AAAA-MM-JJ]
 *   node socle-securite/outils/verifier.mjs rapport [--profil <f>]   # Markdown sur la sortie standard
 *
 * Sans --strict : échoue si le profil MENT (preuve disparue, statut sans preuve, contrôle inconnu...).
 * Avec --strict : échoue aussi si un contrôle P0 applicable n'est pas conforme et à jour.
 * Un écart déclaré n'est pas un mensonge : il est compté, jamais caché.
 */
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const SOCLE = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const NOTE_MIN = 10

/** Vrai si le module est lancé directement, y compris à travers un lien symbolique. */
export function lanceDirectement(url) {
  const lance = process.argv[1]
  // `node -e` : argv[1] peut être un simple argument, le module est alors importé.
  if (!lance || !existsSync(lance)) return false
  return realpathSync(lance) === realpathSync(fileURLToPath(url))
}

const dehors = (racine, chemin) => /^\.\.($|[\\/])/.test(relative(racine, chemin))
export const STATUTS = ['conforme', 'partiel', 'ecart', 'non-verifie', 'na']
export const TYPES_PREUVE = ['code', 'test', 'garde', 'runtime', 'document']
/** Au-delà, une preuve n'est plus une preuve : le contrôle redevient « à revoir ». */
export const CADENCE_JOURS = { P0: 92, P1: 183, P2: 365, P3: 365 }

export function chargerCatalogue(dossier = SOCLE) {
  return JSON.parse(readFileSync(join(dossier, 'catalogue.json'), 'utf8'))
}

/** Un contrôle s'applique si son niveau est visé et si l'un de ses contextes est déclaré. */
export function applicable(controle, profil) {
  if (controle.niveau > profil.niveau) return false
  return !controle.si?.length || controle.si.some((c) => profil.contextes.includes(c))
}

export const estDate = (d) =>
  /^\d{4}-\d{2}-\d{2}$/.test(d ?? '') &&
  !Number.isNaN(Date.parse(d)) &&
  new Date(d).toISOString().startsWith(d)

function verifierPreuve(preuve, racine) {
  if (!TYPES_PREUVE.includes(preuve?.type)) return `type de preuve inconnu « ${preuve?.type} »`
  if (!preuve.ref) return 'preuve sans « ref »'
  if (preuve.type === 'runtime') {
    if (!estDate(preuve.date)) return `preuve runtime sans date : ${preuve.ref}`
    return null
  }
  const chemin = resolve(racine, preuve.ref)
  if (isAbsolute(preuve.ref) || dehors(racine, chemin))
    return `preuve hors du projet : ${preuve.ref}`
  if (!existsSync(chemin)) return `preuve disparue : ${preuve.ref}`
  if (!statSync(chemin).isFile()) return `une preuve est un fichier, pas un dossier : ${preuve.ref}`
  const reel = realpathSync(chemin)
  if (dehors(realpathSync(racine), reel)) return `preuve hors du projet : ${preuve.ref}`
  if (!dehors(SOCLE, reel)) return `le socle ne se prouve pas lui-même : ${preuve.ref}`
  if (preuve.contient && !readFileSync(chemin, 'utf8').includes(preuve.contient))
    return `« ${preuve.contient} » absent de ${preuve.ref}`
  return null
}

export function evaluer({ catalogue, profil, racine, aujourdhui }) {
  const erreurs = []
  const lignes = []
  const connus = new Map(catalogue.controles.map((c) => [c.id, c]))
  const contextes = Object.keys(catalogue.contextes)

  if (![1, 2, 3].includes(profil.niveau)) erreurs.push('profil : « niveau » doit valoir 1, 2 ou 3')
  for (const c of profil.contextes ?? [])
    if (!contextes.includes(c)) erreurs.push(`profil : contexte inconnu « ${c} »`)
  // Un contexte se déclare OU s'écarte par écrit : l'oubli ne retire pas des contrôles en silence.
  for (const c of contextes)
    if (!profil.contextes?.includes(c) && !profil.contextesExclus?.[c]?.trim())
      erreurs.push(`profil : contexte « ${c} » ni déclaré ni écarté avec une raison`)
  for (const id of Object.keys(profil.controles ?? {}))
    if (!connus.has(id)) erreurs.push(`${id} : contrôle inconnu du catalogue ${catalogue.version}`)

  for (const controle of catalogue.controles) {
    if (!applicable(controle, profil)) continue
    const saisie = profil.controles?.[controle.id]
    const ligne = {
      controle,
      statut: saisie?.statut ?? 'non-verifie',
      nouveau: !saisie,
      perime: false,
    }
    lignes.push(ligne)
    if (!saisie) continue
    const dire = (m) => erreurs.push(`${controle.id} : ${m}`)

    if (!STATUTS.includes(saisie.statut)) {
      dire(`statut inconnu « ${saisie.statut} »`)
      continue
    }
    const preuves = saisie.preuves ?? []
    for (const p of preuves) {
      const e = verifierPreuve(p, racine)
      if (e) dire(e)
      if (p?.type === 'runtime' && estDate(p.date) && p.date > aujourdhui)
        dire(`preuve runtime datée dans le futur : ${p.date}`)
    }
    if (saisie.statut === 'na' && (saisie.note?.trim().length ?? 0) < NOTE_MIN)
      dire(`« na » exige une justification d'au moins ${NOTE_MIN} caractères (note)`)
    if (['partiel', 'ecart'].includes(saisie.statut) && !saisie.note?.trim())
      dire(`« ${saisie.statut} » exige une note : ce qui manque`)
    if (saisie.statut === 'conforme') {
      if (!preuves.length) dire('« conforme » sans preuve')
      for (const exige of controle.preuve)
        if (!preuves.some((p) => p.type === exige))
          dire(`« conforme » exige une preuve de type ${exige}`)
    }
    if (['conforme', 'partiel', 'ecart', 'na'].includes(saisie.statut)) {
      if (!estDate(saisie.revu)) dire('date « revu » absente ou invalide')
      else if (saisie.revu > aujourdhui) dire(`« revu » dans le futur : ${saisie.revu}`)
      else {
        // La plus vieille preuve runtime compte autant que la relecture du dossier.
        const dates = [saisie.revu]
        if (saisie.statut === 'conforme')
          for (const p of preuves) if (p.type === 'runtime' && estDate(p.date)) dates.push(p.date)
        const age = (Date.parse(aujourdhui) - Date.parse(dates.sort()[0])) / 864e5
        ligne.perime = age > CADENCE_JOURS[controle.gravite]
      }
    }
  }

  // Un « sans objet » périmé redevient applicable : le produit a pu changer.
  const applicables = lignes.filter((l) => l.statut !== 'na' || l.perime)
  if (!applicables.length) erreurs.push('profil : aucun contrôle applicable, rien n’est vérifié')
  const tenus = applicables.filter((l) => l.statut === 'conforme' && !l.perime)
  return {
    erreurs,
    lignes,
    applicables,
    tenus,
    ecartesP0: lignes.filter((l) => l.controle.gravite === 'P0' && l.statut === 'na' && !l.perime),
    bloquants: applicables.filter(
      (l) => l.controle.gravite === 'P0' && (l.statut !== 'conforme' || l.perime)
    ),
  }
}

function options(argv) {
  const o = { commande: 'verifier' }
  const valeurs = ['profil', 'projet', 'niveau', 'contextes', 'date']
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--strict') o.strict = true
    else if (a.startsWith('--') && valeurs.includes(a.slice(2)) && argv[i + 1])
      o[a.slice(2)] = argv[++i]
    else if (i === 0 && ['init', 'rapport', 'verifier'].includes(a)) o.commande = a
    else throw new Error(`argument inconnu ou incomplet : ${a}`)
  }
  return o
}

const compte = (lignes, statut) => lignes.filter((l) => l.statut === statut).length

function rapport(catalogue, profil, r, date) {
  const out = [
    `# Socle sécurité : ${profil.projet}`,
    '',
    `Socle ${catalogue.version}, niveau ${profil.niveau}, relevé du ${date}. Fichier généré, ne pas éditer.`,
    '',
    `**${r.tenus.length} contrôles tenus sur ${r.applicables.length} applicables**, ${r.bloquants.length} P0 non tenus.`,
    '',
    'Ce relevé est une auto-évaluation. Il ne vaut ni certification ni avis juridique.',
    '',
    '| Domaine | Tenus | Partiels | Écarts | Non vérifiés | À revoir |',
    '|---|---|---|---|---|---|',
  ]
  for (const [code, nom] of Object.entries(catalogue.domaines)) {
    const l = r.applicables.filter((x) => x.controle.domaine === code)
    if (!l.length) continue
    const tenus = l.filter((x) => x.statut === 'conforme' && !x.perime).length
    out.push(
      `| ${nom} | ${tenus}/${l.length} | ${compte(l, 'partiel')} | ${compte(l, 'ecart')} | ${compte(l, 'non-verifie')} | ${l.filter((x) => x.perime).length} |`
    )
  }
  out.push(
    '',
    '## Reste à faire',
    '',
    '| Gravité | Contrôle | État | Ce qui manque |',
    '|---|---|---|---|'
  )
  const reste = r.applicables
    .filter((l) => l.statut !== 'conforme' || l.perime)
    .sort((a, b) => a.controle.gravite.localeCompare(b.controle.gravite))
  for (const l of reste) {
    const note = profil.controles?.[l.controle.id]?.note ?? 'Jamais évalué'
    const cellule = note.replaceAll('|', '\\|').replaceAll('\n', ' ')
    out.push(
      `| ${l.controle.gravite} | ${l.controle.id} ${l.controle.titre} | ${l.perime ? `${l.statut}, à revoir` : l.statut} | ${cellule} |`
    )
  }
  return out.join('\n') + '\n'
}

export function main(argv, racine = process.cwd()) {
  const o = options(argv)
  const catalogue = chargerCatalogue()
  const fichier = resolve(racine, o.profil ?? 'socle-profil.json')
  const aujourdhui = o.date ?? new Date().toISOString().slice(0, 10)
  if (!estDate(aujourdhui)) throw new Error('--date attend AAAA-MM-JJ')

  if (o.commande === 'init') {
    if (existsSync(fichier)) throw new Error(`${fichier} existe déjà, rien n'est écrasé`)
    const contextes = (o.contextes ?? '').split(',').filter(Boolean)
    const profil = {
      projet: o.projet ?? 'À nommer',
      socle: catalogue.version,
      niveau: Number(o.niveau ?? 1),
      contextes,
      contextesExclus: Object.fromEntries(
        Object.keys(catalogue.contextes)
          .filter((c) => !contextes.includes(c))
          .map((c) => [c, ''])
      ),
      controles: {},
    }
    for (const c of catalogue.controles)
      if (applicable(c, profil))
        profil.controles[c.id] = { statut: 'non-verifie', preuves: [], note: '' }
    mkdirSync(dirname(fichier), { recursive: true })
    writeFileSync(fichier, JSON.stringify(profil, null, 2) + '\n')
    console.log(
      `Profil créé : ${relative(racine, fichier)}, ${Object.keys(profil.controles).length} contrôles à évaluer.`
    )
    console.log('Étape suivante : donner une raison à chaque contexte écarté (contextesExclus).')
    return 0
  }

  const profil = JSON.parse(readFileSync(fichier, 'utf8'))
  profil.contextes ??= []
  const r = evaluer({ catalogue, profil, racine, aujourdhui })
  if (o.commande === 'rapport') {
    process.stdout.write(rapport(catalogue, profil, r, aujourdhui))
    return r.erreurs.length ? 1 : 0
  }

  console.log(`Socle ${catalogue.version}, ${profil.projet}, niveau ${profil.niveau}`)
  console.log(`  tenus ${r.tenus.length}/${r.applicables.length}`)
  console.log(
    `  partiels ${compte(r.applicables, 'partiel')}, écarts ${compte(r.applicables, 'ecart')}, non vérifiés ${compte(r.applicables, 'non-verifie')}, à revoir ${r.applicables.filter((l) => l.perime).length}`
  )
  if (r.ecartesP0.length)
    console.log(`  P0 déclarés sans objet : ${r.ecartesP0.map((l) => l.controle.id).join(', ')}`)
  const nouveaux = r.lignes.filter((l) => l.nouveau).map((l) => l.controle.id)
  if (nouveaux.length) console.log(`  absents du profil : ${nouveaux.join(', ')}`)
  if (profil.socle !== catalogue.version)
    console.log(
      `  profil établi sur ${profil.socle} : relire CHANGELOG.md puis mettre « socle » à jour`
    )
  if (r.erreurs.length) {
    console.error(`\n${r.erreurs.length} incohérence(s) :`)
    for (const e of r.erreurs) console.error(`  ✖ ${e}`)
    return 1
  }
  if (r.bloquants.length) {
    console.log(`\nP0 non tenus (${r.bloquants.length}) :`)
    for (const l of r.bloquants)
      console.log(
        `  ${o.strict ? '✖' : '•'} ${l.controle.id} ${l.controle.titre} [${l.perime ? 'à revoir' : l.statut}]`
      )
    if (o.strict) return 1
  }
  return 0
}

if (lanceDirectement(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2))
  } catch (e) {
    console.error(`✖ ${e.message}`)
    process.exitCode = 2
  }
}
