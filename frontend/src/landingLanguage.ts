export type LandingLanguage = 'es' | 'en';
const storageKey = 'balsepay.landing.language';
export function getLandingLanguage(): LandingLanguage {
  try { return localStorage.getItem(storageKey) === 'en' ? 'en' : 'es'; } catch { return 'es'; }
}
export function saveLandingLanguage(language: LandingLanguage): void {
  try { localStorage.setItem(storageKey, language); } catch { /* The selection remains active for this visit. */ }
}
