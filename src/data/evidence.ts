// Evidence (observations) for one field of a Venue, newest first.
import { and, desc, eq } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";

import type { FieldKey, ObservationValue } from "@/domain/catalog";
import type { ObservationSource } from "@/domain/confidence";
import { db } from "@/db/client";
import { observations } from "@/db/schema";

export type EvidenceItem = {
  source: ObservationSource;
  value: ObservationValue;
  observedAt: string;
  sourceName: string | null;
  sourceUrl: string | null;
  quote: string | null;
};

export function useFieldEvidence(venueId: string, field: FieldKey): EvidenceItem[] {
  const { data } = useLiveQuery(
    db
      .select({
        source: observations.source,
        value: observations.value,
        observedAt: observations.observedAt,
        sourceName: observations.sourceName,
        sourceUrl: observations.sourceUrl,
        quote: observations.quote,
      })
      .from(observations)
      .where(and(eq(observations.venueId, venueId), eq(observations.field, field)))
      .orderBy(desc(observations.observedAt)),
    [venueId, field],
  );
  return data;
}
