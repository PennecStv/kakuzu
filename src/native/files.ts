import { Capacitor, registerPlugin } from '@capacitor/core';

interface SaveFilePlugin {
  /** Opens the system's "save to" screen. No uri when the user leaves it. */
  pick: (file: { name: string; type: string }) => Promise<{ uri?: string }>;
  write: (file: { uri: string; content: string }) => Promise<void>;
}

const SaveFile = registerPlugin<SaveFilePlugin>('SaveFile');

function download(name: string, type: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  // Safari and Firefox read the URL after the click returns: revoke it later.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Hands a text file to the user: the browser's download, or in the Android app the system's
 * "save to" screen. True once it is written there; the browser shows its own download.
 */
export async function saveFile(name: string, type: string, content: string): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    const { uri } = await SaveFile.pick({ name, type });
    if (uri) await SaveFile.write({ uri, content });
    return Boolean(uri);
  }
  download(name, type, content);
  return false;
}
