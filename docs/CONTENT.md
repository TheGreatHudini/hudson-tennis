# Website content and artwork

## Text and verified accomplishments

`src/content.ts` holds the coach biography, coaching experience, highlights, season records, proposed durations, package fallback prices, and FAQs. Only records with `recordVerified: true` appear publicly. Junior/senior records, district placements, and resulting career aggregate statistics are not published. Nominated for captain is not described as appointed captain.

Policy drafts are in `src/App.tsx`; review them professionally before launch. Never add invented reviews, credentials, school affiliations, or court-use permission.

After connecting the backend, Settings → Business & launch → content accepts public overrides for `biography`, `experience`, `email`, `phone`, and `highlights`. These are public fields: never put private customer notes in them. Customer notes have their own private editor. Source configuration remains the fallback and is used for prerendered HTML, so rebuild after changing permanent public copy to keep the static snapshot aligned.

Prices and package offers are editable through their dedicated settings. Unapproved durations remain hidden until both approved and enabled. Prices are entered in dollars; the editor converts them to integer cents for storage. Court hours use weekday toggles and time fields. Launch checks use checkboxes, and public content uses labeled text fields.

## Artwork

The website uses original racket-and-court artwork built into `TennisArtwork` in `src/App.tsx`. No personal photograph or portrait is required. The navy, blue, and lime design is in `src/redesign.css`. There are no photo placeholders or external image dependencies.

## Referrals and reviews

Set `VITE_SITE_URL` to the actual site address. In Admin → Referrals, generate and download the QR PNG; it links to `/lessons`. The interest list and referral source fields are available there. No marketing messages are automatically sent.

After a completed lesson, share `/review` with that customer. They verify their email, submit their own words, and explicitly consent to publication. Admin review approval is required; the homepage review section is hidden when there are no approved, consented reviews.
