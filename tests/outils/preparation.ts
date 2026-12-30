// Environnement neutre : aucun message ni paiement réel ne peut partir d'un test.
import { vi } from "vitest";

for (const cle of Object.keys(process.env)) if (/^(WHATSAPP_|ORANGE_|TWILIO_|RESEND_|WAVE_|OTP_|EMAIL_|APP_URL)/.test(cle)) delete process.env[cle];
process.env.LOG_LEVEL ??= "erreur";
// Cookies et en-têtes d'une requête : remplacés par une version en mémoire (tests/outils/navigateur.ts).
vi.mock("next/headers", async () => (await import("./navigateur")).faux);
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), after: () => {} }));
