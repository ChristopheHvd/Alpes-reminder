import { guessPro } from '../classify';
import { DEFAULT_SLOTS } from '../model';
import { parse } from '../parse';

const NOW = new Date(2026, 11, 17, 20, 0).getTime();

describe('guessPro', () => {
  it('spots work vocabulary', () => {
    expect(guessPro('Envoyer la facture du mois')).toBe(true);
    expect(guessPro('Relancer le prospect de Lyon')).toBe(true);
    expect(guessPro('Préparer les slides de la démo')).toBe(true);
  });
  it('keeps personal tasks personal, even with a work word', () => {
    expect(guessPro('Sortir les poubelles')).toBe(false);
    expect(guessPro('Appeler le dentiste')).toBe(false);
    expect(guessPro('Facture du garage')).toBe(false);
  });
  it('a private client name wins', () => {
    expect(guessPro('Appeler Acme pour la pharmacie', ['acme'])).toBe(true);
    expect(guessPro('Appeler Acme', [])).toBe(false);
  });
  it('matches the start of a word, not its middle', () => {
    expect(guessPro('Acheter du pain', ['pain de mie'])).toBe(false);
    expect(guessPro('Réparer le clavier', ['api'])).toBe(false);
  });
});

describe('parse picks pro or perso', () => {
  it('guesses from the words', () => {
    expect(parse('envoyer le devis demain matin', DEFAULT_SLOTS, NOW).pro).toBe(true);
    expect(parse('courses demain', DEFAULT_SLOTS, NOW).pro).toBe(false);
  });
  it('"perso" at the start forces personal', () => {
    const p = parse('perso : envoyer le devis du plombier', DEFAULT_SLOTS, NOW);
    expect(p.pro).toBe(false);
    expect(p.title).toBe('Envoyer le devis du plombier');
  });
});
