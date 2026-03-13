import { Resend } from "resend";
import type { EventBrief } from "@/types/intake";
import type { Quote } from "@/types/quote";

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = process.env.RESEND_FROM_EMAIL ?? "ajanlat@eventstuff.hu";
const STAFF_EMAIL = process.env.STAFF_EMAIL ?? "info@eventstuff.hu";

// ── EventBrief emails ───────────────────────────────────────────────────────

export async function sendBriefConfirmationToClient(
  brief: EventBrief,
  sessionId: string
) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const briefLines = [
    `Rendezvény: ${brief.eventName} (${brief.eventType})`,
    `Dátum: ${brief.eventDate}`,
    `Helyszín: ${brief.venueName}, ${brief.venueAddress}`,
    `Vendégszám: ${brief.guestCount} fő`,
    `Felállítás: ${brief.setupRequired ? "Igen" : "Nem"}`,
    ``,
    `Felszerelések:`,
    ...brief.equipment.map(
      (e) => `  - ${e.name}: ${e.quantity} db${e.notes ? ` (${e.notes})` : ""}`
    ),
    brief.specialRequirements
      ? `\nKülönleges igények: ${brief.specialRequirements}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  await resend.emails.send({
    from: FROM,
    to: brief.clientEmail,
    subject: `Igényfelmérő összefoglaló — ${brief.eventName}`,
    text: `Kedves ${brief.clientName}!

Köszönjük, hogy kitöltötte az igényfelmérőnket. Az alábbiakban összefoglaljuk a megadott adatokat:

${briefLines}

Az Event Stuff csapata hamarosan felveszi Önnel a kapcsolatot az ajánlattal.

Üdvözlettel,
Az Event Stuff csapata
https://eventstuff.hu`,
  });
}

export async function sendBriefNotificationToStaff(
  brief: EventBrief,
  sessionId: string
) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const briefJson = JSON.stringify(brief, null, 2);

  await resend.emails.send({
    from: FROM,
    to: STAFF_EMAIL,
    subject: `[Új igényfelmérő] ${brief.clientName} — ${brief.eventName}`,
    text: `Új ügyfél igényfelmérő érkezett.

Ügyfél: ${brief.clientName} (${brief.clientCompany ?? "magánszemély"})
Email: ${brief.clientEmail}
Telefon: ${brief.clientPhone}
Rendezvény: ${brief.eventName} — ${brief.eventDate}
Helyszín: ${brief.venueName}

Admin link: ${appUrl}/leads

---
RAW BRIEF:
${briefJson}`,
  });
}

// ── Quote emails ────────────────────────────────────────────────────────────

export async function sendQuoteToClient(quote: Quote, brief: EventBrief) {
  if (!brief.clientEmail) return;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const tiers = quote.tiers!;

  await resend.emails.send({
    from: FROM,
    to: brief.clientEmail,
    subject: `Ajánlat — ${brief.eventName} | Event Stuff Kft.`,
    text: `Kedves ${brief.clientName}!

Köszönjük érdeklődését! Örömmel küldjük ajánlatunkat a(z) ${brief.eventName} rendezvényhez.

Három csomagot kínálunk:

🔹 ${tiers.basic.name} — ${tiers.basic.total.toLocaleString("hu-HU")} HUF + ÁFA
${tiers.basic.tagline}

🔸 ${tiers.middle.name} — ${tiers.middle.total.toLocaleString("hu-HU")} HUF + ÁFA
${tiers.middle.tagline}

⭐ ${tiers.premium.name} — ${tiers.premium.total.toLocaleString("hu-HU")} HUF + ÁFA
${tiers.premium.tagline}

A részletes, itemizált ajánlatot csatoltuk PDF formátumban.
Az ajánlat érvényes: ${quote.valid_until ?? "14 napig"}.

Kérdés esetén hívjon minket, vagy válaszoljon erre az emailre!

Üdvözlettel,
Az Event Stuff csapata
+36 ...
info@eventstuff.hu`,
  });
}

// ── Follow-up emails ────────────────────────────────────────────────────────

export async function sendFollowUp(
  to: string,
  subject: string,
  body: string
): Promise<boolean> {
  try {
    await resend.emails.send({ from: FROM, to, subject, text: body });
    return true;
  } catch {
    return false;
  }
}
