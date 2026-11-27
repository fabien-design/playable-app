# Playable

Playable (project name: *Terrains pour tous*) is a smart sports map for Massachusetts: it tells a player where to play, who to play with, and whether a Venue is really accessible, for every sport, adaptive sports included.

## Language

### Places

**Venue**:
A place where a sport can be played (a court, field, track, pool or center), shown as one pin on the Map.
_Avoid_: Court (too narrow), spot, location, terrain

**Catalog**:
The shared list of real Venues and their sourced facts, kept in Supabase and refreshed by the ingestion command; the app keeps a copy for offline use.
_Avoid_: directory, database, listing

**Venue sheet**:
The full page about one Venue: hours, surface, Accessibility pictograms and upcoming Groups.
_Avoid_: Venue card, fiche, detail page

**Access type**:
The conditions for using a Venue: public, booking required, or members only. Whether it costs money is its Fee.
_Avoid_: availability

**Fee**:
Whether using a Venue costs money: Free, Paid, or Fee not known. Not known is never shown or filtered as free. The Map filter for it is labeled Price. It is the Venue's price, unrelated to Premium.
_Avoid_: Cost, Premium

### Accessibility

**Accessibility pictogram**:
One of the 12 fixed accessibility criteria shown on a Venue sheet (accessible route, gate and entrance, court surface, accessible restroom, changing rooms, accessible parking, seating space, lighting, low-vision aids, deaf and hard of hearing, quiet and sensory, adaptive equipment).
_Avoid_: Icon, badge, feature, criterion

**Pictogram state**:
The value of one Accessibility pictogram for one Venue: Yes, Partial, No or Unverified.
_Avoid_: Status, rating, score

**Unverified**:
The Pictogram state used when the evidence is missing or too old; it is never presented as accessible.
_Avoid_: Unknown, N/A, maybe

**Confirmation**:
A dated statement by a Player that a fact about a Venue is true, the only thing that can make a Pictogram state recent.
_Avoid_: Review, rating, vote

**Confidence**:
How much a fact about a Venue can be trusted, rising with agreeing recent Confirmations and decaying with time.
_Avoid_: Score, accuracy, reliability

**Accessibility profile**:
The optional list of Accessibility pictograms that matter to one Player, used to rank Venues for them.
_Avoid_: Disability, handicap, needs profile

### People and play

**Player**:
Anyone using the app to find Venues, play, or confirm information.
_Avoid_: User (except in technical code), member, athlete

**Organizer**:
The Player who creates a Group and is responsible for it.
_Avoid_: Host, admin, owner

**Group**:
One planned session of one sport at one Venue and time, with a fixed number of places and a waitlist ("Pick-up basketball, today 6 PM").
_Avoid_: Community, team, event, club

**Going**:
A Player who holds one of a Group's places; joining a Group makes a Player Going, or puts them on the Waitlist if it is full.
_Avoid_: I'm going (as a separate action), attending, RSVP

**Waitlist**:
The ordered list of Players waiting for a place in a full Group; the first one gets the next freed place.
_Avoid_: Queue, reserve

**Notice**:
A message on the phone telling a Player that a Group they are in changed: someone joined or left, a place opened, the Organizer left or cancelled, the Group was dissolved (ADR-0025).
_Avoid_: Notification (as a term), alert, message

**Group report**:
A Player's report that a Group is unsafe, not at a public Venue or fake, kept for a moderator; it is about people, unlike a Correction, which is about a Venue's facts.
_Avoid_: Flag, complaint, Correction

**Event**:
An activity published outside the app by an organization (a clinic, an open session, a group run), found and read by the AI, shown with its source link and the date it was found; Players sign up with the organization, not in the app.
_Avoid_: Group (a Group is created in the app), activity, listing

**Adaptive sport**:
A sport or Group set up for disabled Players (wheelchair basketball, boccia…).
_Avoid_: Handisport (French), disabled sport, para-sport

### The improvement loop

**Check-in**:
A Player's "I played here" at a Venue, which unlocks a few targeted questions.
_Avoid_: Visit, session log

**Targeted question**:
A one-tap question asked after a Check-in about the Venue's least certain fact ("Was the lighting good?"); a Check-in asks at most three.
_Avoid_: Survey, quiz, feedback form, review form

**Correction**:
A Player's report that a fact shown about a Venue is wrong or out of date (hours, an Accessibility pictogram, the Venue being gone); it lowers that fact's Confidence.
_Avoid_: Report a problem (as a term), complaint, flag, review

**Points**:
What a Player earns by playing and confirming information; they can only be turned into Donations, never into money for the Player.
_Avoid_: Credits, coins, rewards

**Donation**:
Money given to a partner charity when a Player converts Points, always paid for by a Sponsor (500 points = $5).
_Avoid_: Cashback, payout

**Sponsor**:
An organization (adaptive sport, health, sports equipment) that pays to reach Players and funds Donations.
_Avoid_: Advertiser, partner (too vague)

**Source**:
Where a fact about a Venue comes from: a Player, a Correction, or a public page read by AI, always shown with the fact.
_Avoid_: reference, citation

### Economy

**Premium**:
A paid plan for Players ($34.99/year in the demo, no payment taken) that sells convenience: advanced filters, Booking help, group tools and no Sponsored cards. It never locks safety or accessibility information.
_Avoid_: Pro, subscription plan, paid tier

**Featured Venue**:
A Venue a Sponsor paid to show in its own labeled slot above the ranked results; it never changes the ranking or grants the Accessible badge.
_Avoid_: promoted, boosted, sponsored Venue

**Sponsored card**:
A labeled card from a Sponsor shown in Map results and in Groups for free Players; Premium hides it.
_Avoid_: banner, advert, promo

**Affiliate link**:
A labeled link to gear for a sport on the Venue sheet, where Playable may earn a commission.
_Avoid_: partner link, referral

**Sponsor budget**:
The money a Sponsor has set aside to fund Donations; each Donation takes $5 from it.
_Avoid_: wallet, fund pool
