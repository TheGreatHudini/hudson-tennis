# Content and photography

## Text and verified accomplishments

`src/content.ts` holds the coach biography, coaching experience, highlights, season records, proposed durations, package fallback prices, and FAQs. Only records with `recordVerified: true` appear publicly. Junior/senior records, district placements, and resulting career aggregate statistics are not published. Nominated for captain is not described as appointed captain.

Policy drafts are in `src/App.tsx`; review them professionally before launch. Never add invented reviews, credentials, school affiliations, or court-use permission.

After connecting the backend, Settings → Business & launch → content accepts public overrides for `biography`, `experience`, `email`, `phone`, `portrait`, `actionPhoto`, and `highlights`. These are public fields: never put private customer notes in them. Customer notes have their own private editor. Source configuration remains the fallback and is used for prerendered HTML, so rebuild after changing permanent public copy to keep the static snapshot aligned.

Prices and package offers are editable through their dedicated settings. Unapproved durations remain hidden until both approved and enabled. Money is entered as integer cents: 4000 means $40. Court hours and complex content fields use a JSON editor with examples in SETUP.md; simple values have individual fields.

## Photographs

1. Export optimized WebP/JPEG files, ideally under 250–400 KB each. Use a portrait crop for the coach image and an action/court crop for the hero.
2. Add them under `public/photos/`, e.g. `hudson-portrait.webp` and `hudson-serving.webp`.
3. Set `portrait: '/photos/hudson-portrait.webp'` and `actionPhoto: '/photos/hudson-serving.webp'` in `src/content.ts`, or the corresponding public content settings.
4. Rebuild and check desktop and mobile crops. Update alt text in `Photo` if the image subject differs.

Until real photos are supplied, the site displays explicitly labeled tennis illustrations. It does not represent stock images or generated people as Hudson. Participant photos require appropriate separate permission.

## Referrals and reviews

Set `VITE_SITE_URL` to the actual site address. In Admin → Referrals, generate and download the QR PNG; it links to `/lessons`. The interest list and referral source fields are available there. No marketing messages are automatically sent.

After a completed lesson, share `/review` with that customer. They verify their email, submit their own words, and explicitly consent to publication. Admin review approval is required; the homepage review section is hidden when there are no approved, consented reviews.
