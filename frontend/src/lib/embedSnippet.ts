/** Embed a static link only; this does not create checkout, callbacks or payment monitoring. */
export function embedSnippet(uri: string): string {
  if (!uri.startsWith('web+stellar:pay?') || /["<>\s]/.test(uri)) throw new Error('URI inválida.');
  const href = uri.replaceAll('&', '&amp;');
  return `<a href="${href}">Abrir solicitud en una wallet compatible</a>`;
}
