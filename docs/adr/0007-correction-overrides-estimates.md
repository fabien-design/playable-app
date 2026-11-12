# A recent Correction overrides an unconfirmed state

With the Confidence formula alone, one Correction ("Lighting: No") against an estimated Yes (OpenStreetMap + city data) leaves it "Yes (estimated)" at about 0.50 confidence, because two estimate sources outweigh one Correction. A Player who just reported that a fact is wrong would see it unchanged, and the next Player could travel on it. So: if a Correction from the last 90 days disagrees with the top value and no Player or manager confirmed that value (the state is not verified), the state is **Unverified**, with its confidence capped just under the 0.45 threshold. When the Correction's value is itself the top value, it simply wins.

## Consequences

- A fact Players confirmed in the last 180 days still follows the normal weights: one report can't erase several Confirmations, which limits abuse.
- An overridden fact becomes a likely Targeted question (low confidence), so the next Check-in settles it.
- After 90 days the override stops and the normal formula applies again.
