import { getCache } from "@vercel/functions";
import type { SnapshotStore } from "./sheets-repository.ts";

const TTL_S = 30 * 24 * 60 * 60;

// Ostatnia dobra wersja treści w Vercel Runtime Cache. To pamięć podręczna, nie kopia zapasowa:
// platforma może ją usunąć wcześniej. Lokalnie pakiet sam przechodzi na pamięć procesu.
export function runtimeSnapshots(): SnapshotStore {
  const cache = () => getCache({ namespace: "arkusz-ostatnia-dobra" });
  return {
    async load(tab) {
      const value = await cache().get(tab);
      return Array.isArray(value) ? (value as Record<string, string>[]) : null;
    },
    async save(tab, rows) {
      await cache().set(tab, rows, { ttl: TTL_S, name: `arkusz-${tab}` });
    },
  };
}
