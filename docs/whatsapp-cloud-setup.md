# WhatsApp Business Cloud Setup (`/api/whatsapp-webhook`)

Spice & Sail runs a native two-way WhatsApp Business Cloud webhook in Cloudflare Pages Functions (`functions/api/whatsapp-webhook.js` -> `src/lib/api/whatsapp-webhook.js`).

## How It Works
1. **Autonomous Concierge Tier (24/7, guarded):**
   - Incoming guest messages are deduplicated (`wa_msg:<wamid>` in `SNS_KV`), language-detected (`en`, `fr`, `it`, `de`, `pl`, `ar`, `ru`), and routed through `runConciergeTurn()` (`src/lib/api/chat.js`).
   - Verified transfer rates, tour quotes, area advice, and travel FAQs reply immediately with WhatsApp formatting (`*bold*`, absolute `spiceandsail.com` URLs).
2. **Human-in-the-Loop Approval Gate:**
   - Booking confirmations (`book`), live room/date availability checks (`availability`, `hotel_stay`), custom/large-group requests, and media/voice notes are saved as `wa_approval:WA-XXXXXX` in `SNS_KV`.
   - The guest receives the catalogue rate plus a transparent *"Pending Team Confirmation"* status (never prematurely confirmed or charged).
   - Numbers listed in `STAFF_APPROVER_WHATSAPP` receive an interactive WhatsApp message with 3 buttons:
     - `✅ Approve` — generates a canonical `SP-YYYY-NNNNNN` lead in `SNS_KV`, calculates deposit instructions (`0%` transfers, `20%` sea tours, `30%` safaris/packages via `payment-link.js`), and notifies the guest.
     - `⏸️ Check / Hold` — marks `on_hold` and updates the guest that the desk is checking live availability.
     - `❌ Decline` — marks `declined` and sends a polite alternative-dates reply.
   - Staff can also reply with a custom override quote: `QUOTE WA-XXXXXX 180 Optional note for the guest`.

## Meta Business Manager Setup
1. Create a **Business** app at [developers.facebook.com](https://developers.facebook.com/) and add the **WhatsApp** product.
2. Under **Business Settings → System Users**, generate a non-expiring token with `whatsapp_business_messaging` and `whatsapp_business_management`.
3. Copy your **Phone Number ID** (start with Meta's free Test Number, then add your production WhatsApp Business number).
4. Set the 5 Cloudflare Pages production secrets:
   ```bash
   npx wrangler pages secret put WHATSAPP_VERIFY_TOKEN
   npx wrangler pages secret put WHATSAPP_APP_SECRET
   npx wrangler pages secret put WHATSAPP_ACCESS_TOKEN
   npx wrangler pages secret put WHATSAPP_PHONE_NUMBER_ID
   npx wrangler pages secret put STAFF_APPROVER_WHATSAPP
   ```
   (`STAFF_APPROVER_WHATSAPP` example: `255672450934,255655830226`).
5. In Meta **App Dashboard → WhatsApp → Configuration → Webhook**:
   - **Callback URL:** `https://spiceandsail.com/api/whatsapp-webhook`
   - **Verify token:** same value as `WHATSAPP_VERIFY_TOKEN`
   - Subscribe to the **`messages`** webhook field.

> **Important:** Attaching a phone number directly to Meta Cloud API disconnects it from the standard WhatsApp Business mobile app unless Meta Coexistence is enabled on your WABA. Keep guest-facing Cloud API on its dedicated number (`+255 707 939 265`) and receive staff approval prompts on personal staff numbers (`+255 672 450 934` / `+255 655 830 226`).
