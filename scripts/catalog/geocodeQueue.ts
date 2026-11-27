type Opts = {
  delayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
};

export async function geocodeQueue<I, R>(
  items: I[],
  geocode: (item: I) => Promise<R | null>,
  opts: Opts = {},
): Promise<(R | null)[]> {
  const delayMs = opts.delayMs ?? 1100;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const now = opts.now ?? Date.now;
  const out: (R | null)[] = [];
  let lastStart = 0;
  for (let i = 0; i < items.length; i++) {
    if (i > 0) {
      const wait = delayMs - (now() - lastStart);
      if (wait > 0) await sleep(wait);
    }
    lastStart = now();
    try {
      out.push(await geocode(items[i]));
    } catch {
      out.push(null);
    }
  }
  return out;
}
