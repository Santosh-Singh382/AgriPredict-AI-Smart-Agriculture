const brandColor = '#15803d';
const softColor = '#dcfce7';

function shell(title, body) {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
  </head>
  <body style="margin:0;padding:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
            <tr>
              <td style="background:${brandColor};padding:28px 32px;text-align:center;">
                <span style="color:#ffffff;font-size:20px;font-weight:bold;">AgriPredict AI</span>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;color:#0f172a;font-size:15px;line-height:1.6;">
                ${body}
              </td>
            </tr>
            <tr>
              <td style="padding:24px 32px;background:${softColor};text-align:center;color:#166534;font-size:13px;">
                Smart decisions for every harvest &middot; support@agripredict.ai
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function verificationEmail(name, link) {
  return shell(
    'Verify your account',
    `
      <h2 style="margin:0 0 12px;font-size:18px;">Welcome, ${name}!</h2>
      <p>Thanks for joining <strong>AgriPredict AI</strong>. Please confirm your email address to activate your account and start exploring smart agriculture insights.</p>
      <p style="text-align:center;margin:28px 0;">
        <a href="${link}" style="background:${brandColor};color:#ffffff;padding:12px 28px;border-radius:10px;text-decoration:none;font-weight:bold;display:inline-block;">Verify Email Address</a>
      </p>
      <p style="color:#64748b;font-size:13px;">This link is valid for <strong>24 hours</strong>. If the button does not work, copy and paste this URL into your browser:</p>
      <p style="color:#64748b;font-size:13px;word-break:break-all;">${link}</p>
    `
  );
}

export function resetPasswordEmail(name, link) {
  return shell(
    'Reset your password',
    `
      <h2 style="margin:0 0 12px;font-size:18px;">Hi ${name},</h2>
      <p>We received a request to reset your <strong>AgriPredict AI</strong> password. Click the button below to choose a new one.</p>
      <p style="text-align:center;margin:28px 0;">
        <a href="${link}" style="background:${brandColor};color:#ffffff;padding:12px 28px;border-radius:10px;text-decoration:none;font-weight:bold;display:inline-block;">Reset Password</a>
      </p>
      <p style="color:#64748b;font-size:13px;">This link is valid for <strong>30 minutes</strong>. If you did not request this, you can safely ignore this email.</p>
      <p style="color:#64748b;font-size:13px;word-break:break-all;">${link}</p>
    `
  );
}
