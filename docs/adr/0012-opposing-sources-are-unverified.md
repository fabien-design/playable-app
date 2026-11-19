# Opposing sources give Unverified, no separate "Conflicting" state

Date: 2026-11-16 (Slice 9, human decision at gate-ai). Status: accepted. Amends ADR-0010.

## Context

ADR-0010 said a disagreement between the AI and the parser "marks the fact Conflicting". The domain (`src/domain/confidence`) has no Conflicting state: opposing facts lower Confidence below the threshold, which gives Unverified. Example: Boston Common Lighting (Tennis City says lighted, the cometoboston tennis page says "No Lighting").

## Options weighed

1. Add a Conflicting Pictogram state (new UI, new domain rule, new tests).
2. Keep Unverified, show both sources in the evidence. Chosen by the user ("we accept the unverified statement").

## Decision

- Opposing facts give Unverified. Both facts stay visible as evidence on the Venue sheet.
- No Conflicting state is added.

## Consequences

- Unverified is still never shown or ranked as accessible.
- If a Conflicting state is wanted later, it needs a new ADR.
