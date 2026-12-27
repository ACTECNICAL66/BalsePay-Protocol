export function insertCommunityMention(current: string, nickname: string): string {
  const safe = nickname.trim().replace(/^@/, '');
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(safe)) return current;
  const prefix = current && !/\s$/.test(current) ? ' ' : '';
  return `${current}${prefix}@${safe} `;
}
