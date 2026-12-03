import { clientIp, deliverSpam, formObject, isEmail, isSameSite, rowsToHtml, sendFormEmail } from "@/lib/forms";
import { rateLimited } from "@/lib/spam/rateLimit";
import { botCheck, checkSpam } from "@/lib/spam/spam";

// Replaces the Thrive "Quick Contact" form on /contact/: name, email, message.
// Spam (src/lib/spam/): rate limit and bot traps get a quiet "ok"; flagged messages never reach the team.
export const maxDuration = 30; // the spam check and the email each time out at 8 s

export async function POST(request: Request) {
  if (!isSameSite(request)) return Response.json({ error: "Please send your message from our website." }, { status: 403 });
  const form = await request.formData();
  const raw = formObject(form);
  if (rateLimited(clientIp(request))) {
    console.info("[contact] rate limited");
    return Response.json({ ok: true });
  }
  const bot = botCheck(raw);
  if (bot) {
    console.info(`[contact] bot dropped (${bot.reasons.join("; ")})`);
    return Response.json({ ok: true });
  }
  const value = (k: string) => (raw[k] ?? "").trim().slice(0, 5000);
  // As on the Thrive form: name and email required, the message optional and up to 350 characters.
  const data = { name: value("name"), email: value("email"), message: value("message").slice(0, 350) };
  if (!data.name || !isEmail(data.email)) {
    return Response.json({ error: "Please fill in your name and a valid email address." }, { status: 400 });
  }
  const rows: [string, string][] = [
    ["Name", data.name],
    ["Email", data.email],
    ["Message", data.message || "(no message)"],
  ];
  const subject = `Website message from ${data.name}`;
  const verdict = await checkSpam("contact", data);
  if (verdict.kind !== "ok") {
    await deliverSpam("contact", subject, rows, verdict.reasons, request.headers.get("host"));
    return Response.json({ ok: true });
  }
  const result = await sendFormEmail({ subject, html: rowsToHtml(rows), replyTo: data.email, host: request.headers.get("host") });
  if (result === "failed") return Response.json({ error: "Your message wasn't sent. Please try again, or call us at 866-846-5123." }, { status: 502 });
  return Response.json({ ok: true });
}
