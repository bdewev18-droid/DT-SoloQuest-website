import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const ADMIN_EMAIL = "bdewev18@gmail.com";
const SITE_URL = "https://bdewev18-droid.github.io/DT-SoloQuest-website";
const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.bdewev18.dicethronesolo";
const PLAY_TESTING_URL =
  "https://play.google.com/apps/testing/com.bdewev18.dicethronesolo";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapEmailLayout(title: string, badge: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:24px 12px;background:#0d1018;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f8fafc;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:0 auto;background:#131620;border:1px solid rgba(226,232,240,0.2);border-radius:16px;overflow:hidden;">
    <tr>
      <td style="padding:22px 24px;background:linear-gradient(135deg,#1b1f2e 0%,#131620 100%);border-bottom:1px solid rgba(255,226,45,0.25);">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td width="64" valign="middle">
              <img src="${SITE_URL}/app_icon.png" alt="Dice Throne Solo Quest" width="56" height="56" style="display:block;border-radius:12px;border:1px solid rgba(255,226,45,0.45);" />
            </td>
            <td style="padding-left:14px;" valign="middle">
              <div style="display:inline-block;padding:3px 10px;border-radius:999px;background:rgba(255,226,45,0.14);border:1px solid rgba(255,226,45,0.45);color:#ffe22d;font-size:11px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;">
                ${escapeHtml(badge)}
              </div>
              <h1 style="margin:6px 0 0;font-size:20px;line-height:1.25;color:#ffffff;">${escapeHtml(title)}</h1>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:0;">
        <img src="${SITE_URL}/screens/hp-01.jpg" alt="Dice Throne Solo Quest" width="620" style="display:block;width:100%;max-height:210px;object-fit:cover;border-bottom:1px solid rgba(226,232,240,0.12);" />
      </td>
    </tr>
    <tr>
      <td style="padding:24px;">
        ${bodyHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:18px 24px;background:#0f121b;border-top:1px solid rgba(226,232,240,0.12);font-size:12px;color:#94a3b8;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td valign="middle">
              <strong style="color:#e2e8f0;">Dice Throne Solo Quest</strong><br />
              Un souci ? Contactez <a href="mailto:${ADMIN_EMAIL}" style="color:#ffe22d;text-decoration:none;">${ADMIN_EMAIL}</a>
            </td>
            <td align="right" valign="middle">
              <img src="${SITE_URL}/naxarus_head.png" alt="Naxarus" width="38" height="38" style="border-radius:50%;border:1px solid rgba(255,107,74,0.5);" />
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function createGmailTransporter(appPassword: string) {
  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: ADMIN_EMAIL,
      pass: appPassword.replace(/\s+/g, ""),
    },
  });
}

async function sendGmailEmail(
  appPassword: string,
  to: string,
  subject: string,
  html: string,
  existingTransporter?: ReturnType<typeof createGmailTransporter>,
) {
  const transporter = existingTransporter ?? createGmailTransporter(appPassword);

  await transporter.sendMail({
    from: `Dice Throne Solo Quest <${ADMIN_EMAIL}>`,
    to,
    replyTo: ADMIN_EMAIL,
    subject,
    text: htmlToPlainText(html),
    html,
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const gmailAppPassword = Deno.env.get("GMAIL_APP_PASSWORD");

    if (!gmailAppPassword) {
      return new Response(
        JSON.stringify({ ok: false, error: "GMAIL_APP_PASSWORD not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const authHeader = req.headers.get("Authorization") ?? "";
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } },
    );

    const {
      data: { user },
    } = await supabaseClient.auth.getUser();

    const body = await req.json();
    const action = String(body.action || "");
    const targetEmail = String(body.email || user?.email || "").trim().toLowerCase();
    const displayName = String(body.displayName || targetEmail).trim();
    const experience = String(body.experience || "").trim();
    const motivation = String(body.motivation || "").trim();

    if (!targetEmail) {
      return new Response(
        JSON.stringify({ ok: false, error: "Missing email" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (action === "application_received") {
      // 1. E-mail à l'administrateur (bdewev18@gmail.com)
      const adminHtml = wrapEmailLayout(
        "Nouvelle demande Bêta Fermée",
        "Admin · Nouvelle inscription",
        `
        <p style="margin:0 0 14px;font-size:15px;color:#e2e8f0;">
          Un nouveau joueur souhaite rejoindre les bêta-testeurs de <strong>Dice Throne Solo Quest</strong> :
        </p>
        <div style="padding:14px 16px;background:#1b1f2e;border:1px solid rgba(255,226,45,0.35);border-radius:12px;margin-bottom:16px;">
          <p style="margin:0 0 6px;color:#ffffff;"><strong>Pseudo :</strong> ${escapeHtml(displayName)}</p>
          <p style="margin:0 0 6px;color:#ffe22d;"><strong>Gmail à ajouter dans Play Console :</strong> ${escapeHtml(targetEmail)}</p>
          ${experience ? `<p style="margin:0 0 6px;color:#cbd5e1;"><strong>Expérience :</strong> ${escapeHtml(experience)}</p>` : ""}
          ${motivation ? `<p style="margin:0;color:#cbd5e1;"><strong>Note :</strong> ${escapeHtml(motivation)}</p>` : ""}
        </div>
        <a href="${SITE_URL}/admin?tab=testers" style="display:inline-block;padding:12px 20px;background:#ffe22d;color:#111827;font-weight:800;text-decoration:none;border-radius:10px;">
          Valider dans l'Admin du site →
        </a>
        `,
      );

      // 2. E-mail de confirmation au demandeur
      const userHtml = wrapEmailLayout(
        "Demande bien reçue !",
        "Bêta Fermée · Confirmation",
        `
        <p style="margin:0 0 14px;font-size:15px;color:#e2e8f0;">
          Bonjour <strong>${escapeHtml(displayName)}</strong>,
        </p>
        <p style="margin:0 0 14px;font-size:14px;color:#cbd5e1;line-height:1.6;">
          Nous avons bien reçu votre inscription pour rejoindre les <strong>bêta-testeurs de Dice Throne Solo Quest</strong> sur Google Play Store (phase bêta fermée).
        </p>
        <div style="padding:14px 16px;background:#1b1f2e;border:1px solid rgba(226,232,240,0.2);border-radius:12px;margin-bottom:16px;">
          <p style="margin:0 0 6px;color:#ffffff;font-weight:700;">Prochaines étapes :</p>
          <p style="margin:0;color:#cbd5e1;font-size:13.5px;line-height:1.55;">
            1. Votre accès à l'<strong>Espace Testeur du site</strong> (remontée de bugs &amp; suivi du backlog) est actif dès maintenant.<br />
            2. Votre adresse <strong>${escapeHtml(targetEmail)}</strong> va être ajoutée à la liste officielle des testeurs Google Play.<br />
            3. Vous recevrez un <strong>nouvel e-mail dès que votre accès Play Store est validé</strong> avec le lien de téléchargement.
          </p>
        </div>
        <a href="${SITE_URL}/espace-testeur" style="display:inline-block;padding:11px 18px;background:#ffe22d;color:#111827;font-weight:800;text-decoration:none;border-radius:10px;margin-bottom:16px;">
          Ouvrir l'Espace Testeur (remonter un bug) →
        </a>
        <p style="margin:0;font-size:13px;color:#94a3b8;">
          En cas de question, vous pouvez répondre directement ou écrire à <a href="mailto:${ADMIN_EMAIL}" style="color:#ffe22d;">${ADMIN_EMAIL}</a>.
        </p>
        `,
      );

      const transporter = createGmailTransporter(gmailAppPassword);

      await sendGmailEmail(
        gmailAppPassword,
        targetEmail,
        "Dice Throne Solo Quest — Demande de bêta bien reçue !",
        userHtml,
        transporter,
      );

      await sendGmailEmail(
        gmailAppPassword,
        ADMIN_EMAIL,
        `[Solo Quest] Nouvelle inscription bêta : ${displayName} (${targetEmail})`,
        adminHtml,
        transporter,
      );

      return new Response(
        JSON.stringify({ ok: true }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (action === "application_approved") {
      if ((user?.email || "").toLowerCase() !== ADMIN_EMAIL) {
        return new Response(
          JSON.stringify({ ok: false, error: "Admin only" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const approvedHtml = wrapEmailLayout(
        "Votre accès Bêta est activé !",
        "Bêta Fermée · Accès Validé",
        `
        <p style="margin:0 0 14px;font-size:15px;color:#e2e8f0;">
          Bonjour <strong>${escapeHtml(displayName)}</strong>,
        </p>
        <p style="margin:0 0 16px;font-size:14px;color:#cbd5e1;line-height:1.6;">
          Bonne nouvelle : votre adresse <strong>${escapeHtml(targetEmail)}</strong> vient d'être validée pour la <strong>bêta fermée de Dice Throne Solo Quest</strong> !
        </p>
        <div style="padding:16px;background:#1b1f2e;border:1px solid rgba(255,226,45,0.4);border-radius:12px;margin-bottom:18px;">
          <p style="margin:0 0 10px;color:#ffe22d;font-weight:800;font-size:14px;">Installer l'application Android :</p>
          <p style="margin:0 0 14px;color:#cbd5e1;font-size:13.5px;line-height:1.55;">
            1. Ouvrez d'abord le lien d'invitation bêta avec ce compte Google (${escapeHtml(targetEmail)}).<br />
            2. Téléchargez ensuite l'application directement depuis le Google Play Store.
          </p>
          <a href="${PLAY_TESTING_URL}" style="display:inline-block;padding:11px 18px;background:#e2e8f0;color:#111827;font-weight:800;text-decoration:none;border-radius:10px;margin-right:8px;margin-bottom:8px;">
            1. Accepter l'invitation Bêta →
          </a>
          <a href="${PLAY_STORE_URL}" style="display:inline-block;padding:11px 18px;background:#ffe22d;color:#111827;font-weight:800;text-decoration:none;border-radius:10px;margin-bottom:8px;">
            2. Télécharger sur Google Play ↓
          </a>
        </div>
        <p style="margin:0;font-size:13px;color:#94a3b8;">
          Un souci pour accéder au Play Store ? Écrivez-moi à <a href="mailto:${ADMIN_EMAIL}" style="color:#ffe22d;">${ADMIN_EMAIL}</a>.
        </p>
        `,
      );

      await sendGmailEmail(
        gmailAppPassword,
        targetEmail,
        "Dice Throne Solo Quest — Votre accès Google Play Bêta est prêt !",
        approvedHtml,
      );

      return new Response(
        JSON.stringify({ ok: true }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({ ok: false, error: "Unknown action" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ ok: false, error: String(error) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
