# Competitor conversion teardown — spiceandsail.com vs real peers

Date: 2026-12-24. Sources fetched: easytravel.co.tz (home), africanmeccasafaris.com (home). SafariBookings Zanzibar category 404'd; GetYourGuide blocked bots (403).

## Easy Travel Tanzania (closest peer)
- Header always shows Google 4.9 (250+) + TripAdvisor 5.0 (6500+) and award logos (TripAdvisor 2026, KPAP, Travelife, ATTA, ASTA, TATO).
- Hero contains inline "Get A Free Quote" lead form: Name / Email / WhatsApp Number / Date / Message.
- Every tour card shows: fixed price per person, itinerary Start/Visit/End, "View Itinerary", "Enquire Now", WhatsApp link.
- Dedicated Payment Methods page; Travel Advice hub; massive route-level pages for every beach/area.

## AfricanMecca (bespoke/luxury)
- No prices exposed; trust = 550 reviews + awards + press; CTA funnels to call/email/appointment and "request custom pricing".
- Strong content authority: trip ideas, price guides by tier, room rate guides.

## Spice & Sail current state
- Strengths: published rate ranges + deposit policy + marine fees included (transparency neither peer matches); budget calculator; compare hub; WhatsApp-first; schema/AEO assets (llms.txt, JSON-LD).
- Gaps vs Easy Travel:
  1. No header trust strip with review counts/awards.
  2. No inline lead-capture quote form in hero (WhatsApp panel exists; /api/lead exists but is chat-triggered).
  3. Mobile sticky contact bar not confirmed.
  4. No dedicated Payment Methods page.

## Recommended copy actions (ranked)
1. Header trust strip: Google review count + TripAdvisor/Trustpilot stars → links.
2. Inline hero quote mini-form (name/WhatsApp/date/party) posting to /api/lead, then hand-off to WhatsApp with prefilled text.
3. Sticky mobile bottom action bar (WhatsApp + Call).
4. Payment Methods page documenting DPO/Pesapal flow, deposits, currencies.
