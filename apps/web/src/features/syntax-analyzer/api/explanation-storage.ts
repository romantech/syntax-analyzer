import { readStoredUserAnalyses } from '@/features/syntax-editor/store/analysis-store';
import type { TAnalysis } from '@/features/syntax-editor/types/analysis';
import type { Language } from '@/i18n/languages';
import type { Explanation } from './get-explanation';

const storeName = 'explanations';

function transaction<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open('syntax-analyzer', 1);
    open.onupgradeneeded = () => open.result.createObjectStore(storeName);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      let tx: IDBTransaction | undefined;
      try {
        tx = db.transaction(storeName, mode);
        tx.onabort = tx.onerror = () => reject(tx?.error);
        const request = run(tx.objectStore(storeName));
        tx.oncomplete = () => resolve(request.result);
      } catch (error) {
        reject(error);
        tx?.abort();
      } finally {
        db.close();
      }
    };
  });
}

// Keys end in the badge type so lists can read keys without loading every explanation.
export function explanationKey({ source, id, sentence }: TAnalysis, language: Language) {
  return [source, id, language, JSON.stringify(sentence)];
}

// All key parts are strings, which sort before the empty array in IndexedDB.
function prefixRange(prefix: string[]) {
  return IDBKeyRange.bound(prefix, [...prefix, []], false, true);
}

export function hasExplanationDetails(data: Explanation) {
  return data.words.length + data.expressions.length + data.grammar.length > 0;
}

export async function readExplanation(key: string[]): Promise<Explanation | null> {
  const data = await transaction('readonly', (store) => store.get(prefixRange(key)));
  if (data === undefined) return null;
  if (
    typeof data?.translation !== 'string' ||
    ![data.words, data.expressions, data.grammar].every(Array.isArray)
  ) {
    throw new Error('Invalid stored explanation');
  }
  return data;
}

export async function readExplanationBadges() {
  const keys = await transaction('readonly', (store) => store.getAllKeys());
  const badges = new Map<string, string>();
  for (const key of keys) {
    if (Array.isArray(key)) badges.set(JSON.stringify(key.slice(0, -1)), String(key.at(-1)));
  }
  return badges;
}

export function saveExplanation(key: string[], data: Explanation) {
  return transaction('readwrite', (store) => {
    const [source, id, language, sentence] = key;
    // A different tab may have deleted the sentence while the request was running.
    if (
      source === 'user' &&
      !readStoredUserAnalyses().some(
        (entry) => entry.id === id && JSON.stringify(entry.sentence) === sentence,
      )
    ) {
      throw new Error('Sentence removed');
    }
    store.delete(prefixRange([source, id, language]));
    return store.put(data, [...key, hasExplanationDetails(data) ? 'notes' : 'translation']);
  });
}

export function deleteUserExplanations(id?: string) {
  return transaction('readwrite', (store) =>
    store.delete(prefixRange(id === undefined ? ['user'] : ['user', id])),
  );
}
