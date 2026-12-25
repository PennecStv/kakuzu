import type { StateStorage } from 'zustand/middleware';

type Listener = () => void;
let listener: Listener | undefined;

/** Called when a change could not be written: the phone is out of room. Returns the unsubscribe. */
export function onSaveError(next: Listener): () => void {
  listener = next;
  return () => {
    if (listener === next) listener = undefined;
  };
}

/**
 * localStorage, made safe to build the store on. A write that fails is reported instead of thrown:
 * thrown, it would stop the form that caused it halfway, or the whole app at launch. A text that
 * cannot be read is put aside, since the next change overwrites it.
 */
export function safeStorage(storage: Storage): StateStorage {
  const write = (name: string, value: string) => {
    try {
      storage.setItem(name, value);
      return true;
    } catch {
      return false;
    }
  };
  return {
    getItem: (name) => {
      const text = storage.getItem(name);
      if (text === null) return null;
      try {
        JSON.parse(text);
        return text;
      } catch {
        write(`${name}-unreadable`, text);
        return null;
      }
    },
    setItem: (name, value) => {
      // Later, so its message comes after the one of the action that failed to save.
      if (!write(name, value)) setTimeout(() => listener?.());
    },
    removeItem: (name) => storage.removeItem(name),
  };
}
