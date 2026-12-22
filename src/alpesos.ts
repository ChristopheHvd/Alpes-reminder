import { Draft } from './parse';

/** A professional task waiting to reach AlpesOS. Kept on the phone until the drop box has it. */
export type ProTask = { id: string; texte: string; quand: string };

// Baked in at build time from .env.local (never committed). The token can only deposit
// tasks in the drop box, it cannot read them back.
const URL_ = process.env.EXPO_PUBLIC_ALPESOS_DEPOT_URL ?? '';
const TOKEN = process.env.EXPO_PUBLIC_ALPESOS_DEPOT_TOKEN ?? '';

export const proEnabled = () => !!(URL_ && TOKEN);

const pad = (n: number) => String(n).padStart(2, '0');

/** Local wall-clock "YYYY-MM-DDTHH:MM", the format AlpesOS reminders use. */
export function proTask(d: Draft, id: string): ProTask {
  const day = d.day;
  return { id, texte: d.title, quand: `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}T${d.time}` };
}

/**
 * Sends what is waiting, oldest first, and returns the ids the drop box accepted.
 * A task it refuses as invalid (400) is dropped too: sending it again would never work.
 */
export async function sendPro(tasks: ProTask[], f: typeof fetch = fetch, base = URL_, token = TOKEN): Promise<string[]> {
  const done: string[] = [];
  for (const t of tasks) {
    try {
      const r = await f(`${base.replace(/\/+$/, '')}/taches`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(t),
      });
      if (r.ok || r.status === 400) done.push(t.id);
      else break;
    } catch {
      break; // offline: the rest waits for the next try
    }
  }
  return done;
}
