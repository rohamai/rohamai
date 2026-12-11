const FA = '۰۱۲۳۴۵۶۷۸۹';
const AR = '٠١٢٣٤٥٦٧٨٩';

export function normalizeFa(input) {
  return String(input ?? '')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, (d) => String(FA.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)))
    .replace(/\u200c/g, ' ')
    .replace(/[إأآا]/g, 'ا')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();
}

export function includesFa(haystack, needle) {
  const n = normalizeFa(needle);
  if (!n) return true;
  return normalizeFa(haystack).includes(n);
}
