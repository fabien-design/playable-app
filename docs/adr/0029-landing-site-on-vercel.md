# Landing site on Vercel

Date: 2026-11-30. Status: accepted. Builds on ADR-0027 (Android APK with EAS) and ADR-0028 (app name Sport Near Me).

## Decision

- A one-page site in `site/` presents Sport Near Me and links to the Android APK. It is plain static HTML, CSS and JS: no build step, no framework.
- Hosted on Vercel: a project whose Root Directory is `site`, framework preset "Other", no build command. `site/vercel.json` turns on clean URLs and caches `assets/`.
- The download buttons point to the EAS artifact URL of the latest preview build. After a new `eas build -p android --profile preview`, replace the URL in `site/index.html` (nav, hero, close and phone bar).
- The iPhone button leads to the FAQ answer "Is there an iPhone app?": not on the App Store yet; testers use Expo Go. No Apple badge or App Store look.
- Built with the taste-skill kit (`design-taste-frontend`); only the 18 kit files the page loads are kept in `site/assets`.
- Visuals are the team's phone mock-ups (`Sport_Near_Me_Mockups.pdf`) exported to `site/img/` as WebP (160, 320 and 640 px wide); the logo and favicon are the app icon from `assets/brand/app-icon.svg`.

- Live at https://sport-near-me.vercel.app/ (Vercel project `sport-near-me`), deployed from the PC with `npx vercel --cwd site --prod` until `main` holds `site/`.

## Consequences

- The page says plainly that access states are generated for testing (CLAUDE.md: never present Unverified or demo states as accessible).
- EAS artifact links can expire; if the button stops downloading, rebuild or host the APK elsewhere (e.g. a GitHub release) and update the links.
