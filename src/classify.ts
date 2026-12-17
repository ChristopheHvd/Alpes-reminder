// Guesses whether a task is professional (it goes to AlpesOS) or personal (it rings here).
// Generic work vocabulary lives here; client and project names are private, so they come
// from .env.local (EXPO_PUBLIC_PRO_WORDS, comma separated) and never reach the public repo.
// A client name wins; otherwise a personal word wins over a professional one: a wrong
// "perso" still rings on the phone, a wrong "pro" would go silently to AlpesOS.

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, ' ');

const PRO = [
  'devis',
  'factur',
  'client',
  'prospect',
  'relanc',
  'propal',
  'proposition commerciale',
  'contrat',
  'avenant',
  'reunion',
  'visio',
  'call',
  'demo',
  'livrable',
  'formation',
  'formateur',
  'webinaire',
  'linkedin',
  'newsletter',
  'livre blanc',
  'opco',
  'qualiopi',
  'urssaf',
  'tva',
  'kbis',
  'comptab',
  'expert comptable',
  'slides',
  'deck',
  'presentation',
  'cahier des charges',
  'specs',
  'maquette',
  'prototype',
  'mise en prod',
  'deploy',
  'serveur',
  'github',
  'pull request',
  'n8n',
  'cloudflare',
  'claude',
  'alpesia',
  'alpes ia',
  'alpesos',
  'alpes os',
  'alpes vocal',
  'second brain',
  'second cerveau',
  'site web',
  'partenaire',
];

const PERSO = [
  'medecin',
  'docteur',
  'dentiste',
  'kine',
  'osteo',
  'pharmacie',
  'ordonnance',
  'hopital',
  'vaccin',
  'courses',
  'supermarche',
  'anniversaire',
  'cadeau',
  'maman',
  'papa',
  'enfant',
  'ecole',
  'creche',
  'nounou',
  'chant',
  'sport',
  'piscine',
  'yoga',
  'velo',
  'coiffeur',
  'garage',
  'voiture',
  'pneus',
  'poubelle',
  'menage',
  'linge',
  'plombier',
  'loyer',
  'impots',
  'banque perso',
  'vacances',
  'week-end',
  'apero',
  'diner',
  'resto',
];

const words = (list: string[]) => list.map(norm).filter(Boolean);
const hit = (text: string, list: string[]) =>
  list.some((w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(text));

const EXTRA = words((process.env.EXPO_PUBLIC_PRO_WORDS ?? '').split(','));

export function guessPro(title: string, extra: string[] = EXTRA): boolean {
  const t = norm(title);
  // a client or project name is the strongest signal, even next to a personal word
  if (hit(t, words(extra))) return true;
  if (hit(t, words(PERSO))) return false;
  return hit(t, words(PRO));
}
