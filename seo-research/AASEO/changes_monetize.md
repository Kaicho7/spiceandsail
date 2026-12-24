# changes_monetize.md — every file changed and why (Monetize task)

All changes on branch `seo-research` (commit `08c79c3` + analytics commit `df6c2b1`).

| File | Change | Why |
|---|---|---|
| `src/pages/packages/stay-and-sail-le-paradis.njk` | **new**: Stay & Sail package (Le Paradis + spice farm + Safari Blue) with WhatsApp CTA; price = TODO_OWNER | cross-sell / packages lever |
| `src/pages/groups-corporate.njk` | **new**: group/corporate + B2B hotel-desk page (licensed operator facts; rates TODO_OWNER) | B2B lever |
| `src/pages/hotel-partners.njk` | **new**: partner referral page listing 5 confirmed partners (Le Paradis, Mkeka, The One, Stone Town View, The Island Stonetown) + programme description; commission TODO_OWNER | hotel-partner referral lever |
| `public/js/sns-ga4-config.js` | register `booking_click`, `enquiry_submit` events | conversion measurement |
| `public/js/main.js` | fire `enquiry_submit` (contact + airport forms) and `booking_click` ("Check price & book") | conversion measurement |
| `public/js/eco-swahili.js` | fire `booking_click` + `enquiry_submit` on booking-form handoff | conversion measurement |
| `seo-research/MONETIZE.md` | funnel audit, ranked levers, assumptions, errors, GBP prep, seasonal flags | deliverable |
| `seo-research/owner_todo.md` | every price/policy/approval the owner must supply | deliverable |
| `seo-research/PR_DESCRIPTION_MONETIZE.md` | PR description | deliverable |

No prices, reviews, awards or availability invented. No external API write calls made. No GBP API used.
