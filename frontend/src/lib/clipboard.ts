/** Copy only on user action. Callers must provide a manual fallback on failure. */
export async function copyText(text: string, clipboard: Pick<Clipboard, 'writeText'> | undefined): Promise<void> {
  if (!clipboard?.writeText) throw new Error('El portapapeles no está disponible. Seleccioná y copiá el texto manualmente.');
  try { await clipboard.writeText(text); }
  catch { throw new Error('No se pudo copiar. Seleccioná y copiá el texto manualmente.'); }
}
