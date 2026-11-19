export type ResultItem<T, A> =
  | { kind: "featured"; item: T }
  | { kind: "result"; item: T; rank: number }
  | { kind: "ad"; card: A };

const AD_AFTER = 3;

export function composeResults<T extends { id: string }>(
  ranked: T[],
  featured: T | null,
  ad: null,
  isPremium: boolean,
): ResultItem<T, never>[];
export function composeResults<T extends { id: string }, A>(
  ranked: T[],
  featured: T | null,
  ad: A | null,
  isPremium: boolean,
): ResultItem<T, A>[];
export function composeResults<T extends { id: string }, A>(
  ranked: T[],
  featured: T | null,
  ad: A | null,
  isPremium: boolean,
): ResultItem<T, A>[] {
  const out: ResultItem<T, A>[] = [];
  if (featured) out.push({ kind: "featured", item: featured });
  const showAd = ad !== null && !isPremium;
  ranked.forEach((item, i) => {
    out.push({ kind: "result", item, rank: i + 1 });
    if (showAd && i + 1 === AD_AFTER) out.push({ kind: "ad", card: ad });
  });
  if (showAd && ranked.length < AD_AFTER) out.push({ kind: "ad", card: ad });
  return out;
}

export function pickSponsoredCard<C extends { sport: string | null }>(
  cards: C[],
  sport: string | null,
): C | null {
  if (sport !== null) {
    const exact = cards.find((c) => c.sport === sport);
    if (exact) return exact;
  }
  return cards.find((c) => c.sport === null) ?? null;
}
