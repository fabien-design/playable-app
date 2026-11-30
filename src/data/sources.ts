// Shared sources: the pages Sport Near Me already read (team or Players), from observations and events.
import { isNotNull } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { useMemo } from "react";

import { db } from "@/db/client";
import { events, observations } from "@/db/schema";
import { dedupeSources, type SharedSource } from "@/domain/sourceUrl";

type Row = { url: string | null; name: string | null };

function hostOf(url: string): string {
  try {
    return new URL(url.includes("://") ? url : `https://${url}`).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Maps raw rows to sources named by their name or host, without duplicates or non-web links. */
export function toSharedSources(rows: readonly Row[]): SharedSource[] {
  const mapped: SharedSource[] = [];
  for (const r of rows) {
    if (!r.url) continue;
    mapped.push({ url: r.url, name: r.name?.trim() || hostOf(r.url) });
  }
  return dedupeSources(mapped);
}

export function useSharedSources(): SharedSource[] {
  const { data: obs } = useLiveQuery(
    db
      .selectDistinct({ url: observations.sourceUrl, name: observations.sourceName })
      .from(observations)
      .where(isNotNull(observations.sourceUrl)),
  );
  const { data: evs } = useLiveQuery(
    db.selectDistinct({ url: events.sourceUrl, name: events.sourceName }).from(events),
  );
  return useMemo(() => toSharedSources([...(obs ?? []), ...(evs ?? [])]), [obs, evs]);
}
