import { proTask, sendPro } from '../alpesos';
import { DEFAULT_SLOTS } from '../model';
import { parse } from '../parse';

const NOW = new Date(2026, 11, 17, 20, 0).getTime();

describe('pro tasks', () => {
  it('a sentence starting with "pro" is a professional task', () => {
    const p = parse('Pro : relancer Simatis demain à 9h', DEFAULT_SLOTS, NOW);
    expect(p.pro).toBe(true);
    expect(p.title).toBe('Relancer Simatis');
    expect(proTask(p, 'abc123')).toEqual({ id: 'abc123', texte: 'Relancer Simatis', quand: '2026-12-18T09:00' });
  });

  it('a word that only starts with "pro" is not', () => {
    expect(parse('projet maison demain', DEFAULT_SLOTS, NOW).pro).toBeUndefined();
  });

  const ok = (status: number) => ({ ok: status < 300, status }) as Response;
  const tasks = [
    { id: 'a1b2c3', texte: 'A', quand: '2026-12-18T09:00' },
    { id: 'd4e5f6', texte: 'B', quand: '2026-12-18T09:00' },
  ];

  it('sends with the deposit token and returns what was accepted', async () => {
    const f = jest.fn(async () => ok(201));
    expect(await sendPro(tasks, f as unknown as typeof fetch, 'https://box.dev/', 'tok')).toEqual(['a1b2c3', 'd4e5f6']);
    expect(f).toHaveBeenCalledWith('https://box.dev/taches', expect.objectContaining({ method: 'POST', headers: expect.objectContaining({ authorization: 'Bearer tok' }) }));
  });

  it('stops at the first network or server failure and keeps the rest', async () => {
    const off = jest.fn(async () => {
      throw new Error('offline');
    });
    expect(await sendPro(tasks, off as unknown as typeof fetch, 'https://box.dev', 'tok')).toEqual([]);
    const down = jest.fn(async () => ok(503));
    expect(await sendPro(tasks, down as unknown as typeof fetch, 'https://box.dev', 'tok')).toEqual([]);
    expect(down).toHaveBeenCalledTimes(1);
  });

  it('drops a task the box refuses as invalid, since resending would never work', async () => {
    const bad = jest.fn(async () => ok(400));
    expect(await sendPro(tasks.slice(0, 1), bad as unknown as typeof fetch, 'https://box.dev', 'tok')).toEqual(['a1b2c3']);
  });
});
