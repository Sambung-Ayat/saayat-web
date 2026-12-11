/**
 * Utilities to compare a speech-recognition transcript (plain Arabic, usually
 * without harakat) against Qur'anic text (Uthmani script with diacritics and
 * waqf marks).
 */

const DIACRITICS =
  /[ؐ-ًؚ-ٰٟۖ-ۭ࣓-ࣿـ]/g;

export function normalizeArabic(input: string): string {
  return input
    .replace(DIACRITICS, "")
    .replace(/[ٱآأإٲٳ]/g, "ا") // alef variants -> ا
    .replace(/ى/g, "ي") // ى -> ي
    .replace(/ة/g, "ه") // ة -> ه
    .replace(/ؤ/g, "و") // ؤ -> و
    .replace(/ئ/g, "ي") // ئ -> ي
    .replace(/ء/g, "") // standalone hamza is often dropped by ASR
    .replace(/[^ء-ي\s]/g, " ") // keep Arabic letters only
    .replace(/\s+/g, " ")
    .trim();
}

export function containsArabic(input: string): boolean {
  return /[ء-ي]/.test(input);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let prev = new Array<number>(b.length + 1);
  let curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[b.length];
}

function similarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 0;
  return 1 - levenshtein(a, b) / maxLen;
}

/**
 * Score (0..1) of how well the transcript matches the target verse.
 * Spaces are ignored because ASR often splits/joins words differently.
 * A recitation of only the beginning of a long verse is still accepted,
 * with a small penalty compared to reciting the whole verse.
 */
export function matchScore(transcript: string, target: string): number {
  const t = normalizeArabic(transcript).replace(/\s/g, "");
  const o = normalizeArabic(target).replace(/\s/g, "");
  if (!t || !o) return 0;

  const full = similarity(t, o);
  if (t.length >= o.length) return full;

  const prefix = similarity(t, o.slice(0, t.length)) * 0.9;
  return Math.max(full, prefix);
}

export function findBestMatch<T extends { text: string }>(
  transcript: string,
  candidates: T[],
): { item: T; score: number } | null {
  let best: { item: T; score: number } | null = null;
  for (const item of candidates) {
    const score = matchScore(transcript, item.text);
    if (!best || score > best.score) best = { item, score };
  }
  return best;
}
