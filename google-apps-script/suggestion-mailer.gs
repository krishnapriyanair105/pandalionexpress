/* =========================================================
   PANDALION — Suggest Box mailer (Google Apps Script)
   Paste this into a new Apps Script project while signed in as hellopandalion@gmail.com.
   Every Suggest Box note is then emailed FROM hellopandalion@gmail.com TO the address below.
   Setup steps: see README.md → "Suggest Box emails from hellopandalion@gmail.com".
   ========================================================= */

const SEND_TO = "pandalionindia@gmail.com";   // where the notes arrive
const MAX_PER_HOUR = 30;                       // simple spam brake
const SITE = "https://pandalion.in";           // your website (the email banner picture loads from here)

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const clip = (v, n) => String(v || "").trim().slice(0, n);
    const name = clip(d.name, 120);
    const email = clip(d.email, 160);
    const mobile = clip(d.mobile, 20);
    const message = clip(d.message, 5000);
    const page = clip(d.page, 300);
    if (!message) return reply({ ok: false, error: "empty message" });
    if (d.website) return reply({ ok: true });            // hidden "website" box filled in = a bot

    // spam brake: at most MAX_PER_HOUR emails per hour
    const cache = CacheService.getScriptCache();
    const count = Number(cache.get("sent") || 0);
    if (count >= MAX_PER_HOUR) return reply({ ok: false, error: "too many notes right now" });
    cache.put("sent", String(count + 1), 3600);

    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const when = Utilities.formatDate(new Date(), "Asia/Kolkata", "d MMM yyyy, h:mm a");
    const htmlBody = cuteEmail({ name, email, mobile, message, page, when, validEmail, esc });
    const body = `A new note for Pandalion 💌\n\nName: ${name || "-"}\nEmail: ${email || "-"}\nMobile: ${mobile || "-"}\n\nMessage:\n${message}\n\nPage: ${page}\nReceived: ${when} (IST)`;

    const mail = {
      to: SEND_TO,
      subject: "💌 New Pandalion suggestion from " + (name || "someone"),
      body: body,
      htmlBody: htmlBody,
      name: "Pandalion"                                    // sender name shown in Gmail
    };
    if (validEmail) mail.replyTo = email;   // pressing Reply in Gmail answers the visitor
    MailApp.sendEmail(mail);
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

// The cute email: banner, message bubble, little detail cards and a reply button.
function cuteEmail(d) {
  const font = "'Fredoka','Nunito','Trebuchet MS','Segoe UI',Arial,sans-serif";
  const e = d.esc;
  const who = d.name || "Someone";
  const card = (icon, label, value, bg, border) =>
    `<tr><td style="padding:0 0 10px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${bg};border:2px solid ${border};border-radius:18px">
        <tr>
          <td width="54" style="padding:12px 0 12px 14px;vertical-align:middle">
            <div style="width:40px;height:40px;line-height:40px;border-radius:50%;background:#ffffff;text-align:center;font-size:21px">${icon}</div>
          </td>
          <td style="padding:12px 16px 12px 6px;vertical-align:middle;font-family:${font}">
            <div style="font-size:11px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;color:#8a9285">${label}</div>
            <div style="font-size:16px;font-weight:bold;color:#2f3a2e;word-break:break-word">${value}</div>
          </td>
        </tr>
      </table>
    </td></tr>`;
  const link = (href, text) => `<a href="${href}" style="color:#d9536f;text-decoration:none">${text}</a>`;
  const mobileDigits = String(d.mobile || "").replace(/\D/g, "");
  let pageLabel = d.page;
  try { pageLabel = d.page.replace(/^https?:\/\//, "").replace(/\/$/, ""); } catch (_) {}
  const reply = d.validEmail
    ? `<tr><td align="center" style="padding:8px 0 4px">
        <a href="mailto:${e(d.email)}?subject=${encodeURIComponent("Re: Your note to Pandalion 🐼🦁")}"
           style="display:inline-block;background:#7fb07d;color:#ffffff;font-family:${font};font-size:16px;font-weight:bold;text-decoration:none;padding:14px 30px;border-radius:999px;border-bottom:4px solid #5b8c5a">
           💌 Reply to ${e(who)}</a>
      </td></tr>` : "";

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#fff6e8">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff6e8">
 <tr><td align="center" style="padding:26px 12px">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border:3px solid #f5e3c3;border-radius:28px;overflow:hidden">
   <tr><td style="padding:0;background:#ffe4ec">
     <img src="${SITE}/assets/img/email/header.png" width="600" alt="🐼💌🦁 The panda and the lion with a letter" style="display:block;width:100%;max-width:600px;height:auto;border:0">
   </td></tr>
   <tr><td style="padding:26px 30px 6px;font-family:${font};text-align:center">
     <div style="display:inline-block;background:#fff1cc;color:#b07a1d;font-size:12px;font-weight:bold;letter-spacing:1.5px;padding:6px 14px;border-radius:999px">💡 SUGGEST BOX</div>
     <h1 style="margin:14px 0 6px;font-size:28px;line-height:1.2;color:#2f3a2e">You've got a little note! 💌</h1>
     <p style="margin:0;font-size:15px;color:#66705f">${e(who)} just dropped a note in the Pandalion Suggest Box.</p>
   </td></tr>
   <tr><td style="padding:20px 30px 8px">
     <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fffaf0;border:2px dashed #f7c65c;border-radius:24px">
       <tr><td style="padding:18px 22px 20px;font-family:${font}">
         <div style="font-size:12px;font-weight:bold;letter-spacing:1.5px;color:#b07a1d;margin-bottom:8px">💬 THEIR MESSAGE</div>
         <div style="font-size:18px;line-height:1.6;color:#2f3a2e;white-space:pre-wrap;word-break:break-word">${e(d.message)}</div>
       </td></tr>
     </table>
   </td></tr>
   <tr><td style="padding:14px 30px 4px">
     <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
       ${card("🐼", "Name", e(d.name || "Not shared"), "#eef8eb", "#cfe8c8")}
       ${card("✉️", "Email", d.validEmail ? link("mailto:" + e(d.email), e(d.email)) : e(d.email || "Not shared"), "#eaf6ff", "#cde7fb")}
       ${card("📱", "Mobile", mobileDigits ? link("tel:" + mobileDigits, e(d.mobile)) : "Not shared", "#fff0f5", "#fbd3e0")}
       ${card("🌸", "Sent from", d.page ? link(e(d.page), e(pageLabel)) : "-", "#f5f0ff", "#e1d6fb")}
       ${card("🕐", "Received", e(d.when) + " (IST)", "#fff8e6", "#f6e3b0")}
     </table>
   </td></tr>
   ${reply}
   <tr><td style="padding:22px 30px 26px;text-align:center;font-family:${font}">
     <div style="font-size:22px;letter-spacing:6px">🎋🐼💛🦁🎋</div>
     <p style="margin:8px 0 0;font-size:13px;color:#8a9285">With love from the Pandalion village<br>
     ${link(SITE, SITE.replace(/^https?:\/\//, ""))}</p>
   </td></tr>
  </table>
 </td></tr>
</table>
</body></html>`;
}

// Opening the web app link in a browser shows this, handy for checking it's live.
function doGet() {
  return reply({ ok: true, info: "Pandalion Suggest Box mailer is running 🐼" });
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Run this once from the editor (select testMail → Run) to give permission and send yourself a test email.
function testMail() {
  MailApp.sendEmail(SEND_TO, "🐼 Pandalion mailer test", "If you can read this, the Suggest Box mailer works!", { name: "Pandalion" });
}

// Run this to see the cute email design with sample details.
function testCuteMail() {
  doPost({ postData: { contents: JSON.stringify({
    name: "Panda Tester", email: "hellopandalion@gmail.com", mobile: "9847012345",
    message: "This is a sample note to check how the cute email looks! 🐼🦁", page: SITE + "/index.html"
  }) } });
}

// Run this to check which Google account sends the emails, and how many are left today.
function whoAmI() {
  console.log("Script runs as: " + Session.getEffectiveUser().getEmail());
  console.log("Emails left today: " + MailApp.getRemainingDailyQuota());
}
