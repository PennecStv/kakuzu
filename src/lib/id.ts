/** A random id. crypto.randomUUID only exists over HTTPS, not on a phone opening the dev server over Wi-Fi. */
export function newId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}
