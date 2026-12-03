export type EmailDelivery = "sending" | "accepted" | "failed" | "unknown" | "skipped";

export type SavedInquiry = {
  id: string;
  listing_id: string;
  buyer_email: string;
  message: string;
};

type EmailConfig = {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
};

export type EmailListingPhoto = { data: Uint8Array; type: string };

type SellerInquiry = {
  id: string;
  buyerEmail: string;
  sellerEmail: string;
  message: string;
  listing: { title: string; price: number; category: string; location: string; description: string };
  loadPhoto: () => Promise<EmailListingPhoto | null>;
};

export function sellerEmailConfig(getEnv: (name: string) => string | undefined): EmailConfig {
  return {
    clientId: getEnv("GOOGLE_CLIENT_ID")?.trim() ?? "",
    clientSecret: getEnv("GOOGLE_CLIENT_SECRET")?.trim() ?? "",
    refreshToken: getEnv("GOOGLE_REFRESH_TOKEN")?.trim() ?? "",
  };
}

export function initialEmailDelivery(config: EmailConfig): EmailDelivery | null {
  if (!config.clientId && !config.clientSecret && !config.refreshToken) return null;
  const missing = [
    ["GOOGLE_CLIENT_ID", config.clientId],
    ["GOOGLE_CLIENT_SECRET", config.clientSecret],
    ["GOOGLE_REFRESH_TOKEN", config.refreshToken],
  ].filter(([, value]) => !value).map(([name]) => name);
  if (missing.length === 0) return "sending";
  console.warn("Marketplace Gmail configuration is incomplete", { missing });
  return "failed";
}

export function sameInquiry(saved: SavedInquiry, submitted: Omit<SavedInquiry, "id">) {
  return saved.listing_id === submitted.listing_id && saved.buyer_email === submitted.buyer_email &&
    saved.message === submitted.message;
}

const mailbox = /^[a-z0-9!#$%&'*+/=?^_\x60{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_\x60{|}~-]+)*@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;

function base64(value: string | Uint8Array) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  const chunks = [];
  // Use a multiple of three so only the last chunk can introduce base64 padding.
  const chunkSize = 24_576;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))));
  }
  return chunks.join("");
}

const crlf = "\r\n";
const emailImageExtension: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function preserveLines(value: string) {
  return escapeHtml(value).replace(/\r\n|\r|\n/g, "<br>");
}

function encodePart(value: string | Uint8Array) {
  return base64(value).match(/.{1,76}/g)?.join(crlf) ?? "";
}

function listingSubject(title: string) {
  const characters = Array.from(title.replace(/\s+/gu, " ").trim());
  const visible = characters.length > 72 ? [...characters.slice(0, 71), "…"] : characters;
  const words = [];
  for (let offset = 0; offset < visible.length; offset += 8) {
    words.push(`=?UTF-8?B?${base64(visible.slice(offset, offset + 8).join(""))}?=`);
  }
  return words.join(`${crlf} `);
}

function renderInquiryEmail(inquiry: SellerInquiry, photoId: string | null) {
  const { buyerEmail, message, listing } = inquiry;
  const price = new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2,
  }).format(listing.price);
  const details = [listing.category, listing.location].filter(Boolean).join(" · ");
  const text = [
    "New buyer inquiry",
    `Buyer: ${buyerEmail}`,
    "",
    message,
    "",
    "Your listing",
    listing.title,
    price,
    details,
    listing.description,
    "",
    "Reply to this email to contact the buyer.",
  ].join(crlf);
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>New buyer inquiry</title>
  <style>
    @media (max-width: 480px) {
      .email-frame { padding: 0 !important; }
      .email-content { padding: 24px 20px !important; }
      .listing-photo-cell { width: 88px !important; }
      .listing-photo { width: 88px !important; height: 88px !important; }
    }
  </style>
</head>
<body style="margin:0;background:#f4f6f9;color:#1a2130;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f4f6f9">
    <tr><td class="email-frame" align="center" style="padding:32px 16px;">
      <!--[if mso]><table role="presentation" width="600" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="max-width:600px;border:1px solid #e2e6eb;border-radius:12px;">
        <tr><td style="padding:18px 28px;border-bottom:1px solid #e2e6eb;font-size:18px;font-weight:bold;letter-spacing:-0.3px;">Marketplace</td></tr>
        <tr><td class="email-content" style="padding:28px;">
          <h1 style="margin:0 0 8px;font-size:26px;line-height:32px;letter-spacing:-0.6px;">New buyer inquiry</h1>
          <p style="margin:0 0 16px;color:#536176;font-size:14px;line-height:21px;overflow-wrap:anywhere;">From ${escapeHtml(buyerEmail)}</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#edf4ff" style="border-radius:12px;table-layout:fixed;">
            <tr><td style="padding:16px 18px;color:#1a2130;font-size:16px;line-height:25px;overflow-wrap:anywhere;word-break:break-word;">${preserveLines(message)}</td></tr>
          </table>
          <p style="margin:12px 0 24px;color:#536176;font-size:14px;line-height:21px;">Reply to this email to contact the buyer.</p>
          <h2 style="margin:0 0 14px;padding-top:20px;border-top:1px solid #e2e6eb;font-size:15px;line-height:22px;">Your listing</h2>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="table-layout:fixed;">
            <tr>
              ${photoId ? `<td class="listing-photo-cell" width="110" valign="top" style="width:110px;padding-right:14px;">
                <img class="listing-photo" src="cid:${photoId}" alt="Photo of ${escapeHtml(listing.title)}" width="110" height="110" style="display:block;width:110px;height:110px;object-fit:cover;background:#f4f6f9;border-radius:8px;color:#536176;font-size:12px;">
              </td>` : ""}
              <td valign="middle" style="overflow-wrap:anywhere;word-break:break-word;">
                <h3 style="margin:0 0 4px;font-size:19px;line-height:24px;">${escapeHtml(listing.title)}</h3>
                <p style="margin:0 0 4px;font-size:17px;line-height:23px;font-weight:bold;">${escapeHtml(price)}</p>
                <p style="margin:0;color:#536176;font-size:14px;line-height:20px;">${escapeHtml(details)}</p>
              </td>
            </tr>
          </table>
          ${listing.description ? `<p style="margin:14px 0 0;color:#3d495a;font-size:14px;line-height:22px;overflow-wrap:anywhere;word-break:break-word;">${preserveLines(listing.description)}</p>` : ""}
        </td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`;
  return { text, html };
}

function buildInquiryMessage(inquiry: SellerInquiry, photo: EmailListingPhoto | null) {
  const alternative = `alt-${crypto.randomUUID()}`;
  const related = `photo-${crypto.randomUUID()}`;
  const photoId = photo ? `${related}@marketplace.invalid` : null;
  const { text, html } = renderInquiryEmail(inquiry, photoId);
  const htmlPart = [
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    encodePart(html),
  ];
  return [
    "From: me",
    `To: ${inquiry.sellerEmail}`,
    `Reply-To: ${inquiry.buyerEmail}`,
    `Subject: Inquiry: ${listingSubject(inquiry.listing.title)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${alternative}"`,
    "",
    `--${alternative}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    encodePart(text),
    `--${alternative}`,
    ...(photo ? [
      `Content-Type: multipart/related; type="text/html"; boundary="${related}"`,
      "",
      `--${related}`,
      ...htmlPart,
      `--${related}`,
      `Content-Type: ${photo.type}`,
      "Content-Transfer-Encoding: base64",
      `Content-ID: <${photoId}>`,
      `Content-Disposition: inline; filename="listing-photo.${emailImageExtension[photo.type]}"`,
      "",
      encodePart(photo.data),
      `--${related}--`,
    ] : htmlPart),
    `--${alternative}--`,
    "",
  ].join(crlf);
}

const oauthErrors = new Set([
  "deleted_client", "disabled_client", "invalid_client", "invalid_grant", "invalid_request",
  "invalid_scope", "unauthorized_client",
]);
const gmailReasons = new Set([
  "accessNotConfigured", "authError", "badRequest", "dailyLimitExceeded", "domainPolicy",
  "forbidden", "insufficientPermissions", "invalidArgument", "rateLimitExceeded", "userRateLimitExceeded",
]);

export async function sendSellerEmail(
  config: EmailConfig,
  inquiry: SellerInquiry,
): Promise<EmailDelivery> {
  const invalidBuyer = !mailbox.test(inquiry.buyerEmail);
  const invalidSeller = !mailbox.test(inquiry.sellerEmail);
  if (invalidBuyer || invalidSeller) {
    console.warn("Marketplace Gmail invalid address", { inquiryId: inquiry.id, invalidBuyer, invalidSeller });
    return "failed";
  }

  let accessToken: string;
  try {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        refresh_token: config.refreshToken,
        grant_type: "refresh_token",
      }),
      signal: AbortSignal.timeout(8_000),
    });
    const token = await response.json().catch(() => null);
    if (!response.ok || typeof token?.access_token !== "string" || !token.access_token) {
      const reason = oauthErrors.has(token?.error) ? token.error : undefined;
      console.warn("Marketplace Gmail OAuth token exchange failed", {
        inquiryId: inquiry.id, status: response.status, reason,
      });
      return "failed";
    }
    accessToken = token.access_token;
  } catch {
    console.warn("Marketplace Gmail OAuth connection failed", { inquiryId: inquiry.id });
    return "failed";
  }

  const loadedPhoto = await inquiry.loadPhoto().catch(() => {
    console.warn("Marketplace listing photo could not be loaded for email", { inquiryId: inquiry.id });
    return null;
  });
  const photo = loadedPhoto && Object.hasOwn(emailImageExtension, loadedPhoto.type) &&
    loadedPhoto.data.length > 0 && loadedPhoto.data.length <= 5 * 1024 * 1024 ? loadedPhoto : null;
  const message = buildInquiryMessage(inquiry, photo);
  const raw = base64(message).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");

  try {
    const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ raw }),
      signal: AbortSignal.timeout(8_000),
    });
    if (response.ok) return "accepted";
    const result = await response.json().catch(() => null);
    const providerReason = result?.error?.errors?.[0]?.reason;
    const providerMessage = result?.error?.message;
    const mentionsSender = typeof providerMessage === "string" && /\b(from|sender)\b/i.test(providerMessage);
    const reason = gmailReasons.has(providerReason) ? providerReason : undefined;
    console.warn("Marketplace Gmail API send failed", {
      inquiryId: inquiry.id, status: response.status, reason, mentionsSender,
    });
    return response.status >= 500 ? "unknown" : "failed";
  } catch {
    console.warn("Marketplace Gmail send connection failed", { inquiryId: inquiry.id });
    return "unknown";
  }
}
