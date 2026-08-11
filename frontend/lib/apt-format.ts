/** Clean MITRE-style markdown descriptions for UI */
export function cleanAptDescription(raw?: string | null): string {
  if (!raw) return '';
  let s = raw;
  // [Name](url) → Name
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1');
  // (Citation: ...) remove
  s = s.replace(/\(Citation:[^)]*\)/gi, '');
  // collapse whitespace
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

export function shortDescription(raw?: string | null, max = 180): string {
  const clean = cleanAptDescription(raw);
  if (clean.length <= max) return clean;
  return clean.slice(0, max).replace(/\s+\S*$/, '') + '…';
}
