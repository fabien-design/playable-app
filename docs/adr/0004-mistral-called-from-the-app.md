# The app calls Mistral directly (demo only)

**Status: superseded by ADR-0006** (Mistral dropped its free plan; Gemini is used instead).


AI search sends the Player's sentence straight from the phone to Mistral's API (free mode, `mistral-small-latest`), with the key in a local `.env` (`EXPO_PUBLIC_MISTRAL_API_KEY`). There is no backend in the first prototype (ADR-0003) and the app only runs on the team's phones. A built-in rule-based parser takes over when the call fails, is rate-limited or there is no key, so the demo never depends on the network.

## Consequences

- Any key shipped in an app can be extracted. Before anyone outside the team installs the app, move the call behind a small server-side proxy and rotate the key.
- Mistral's free mode may use requests for training: never send personal data in the prompt.
