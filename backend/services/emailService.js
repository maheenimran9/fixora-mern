import nodemailer from 'nodemailer';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure =
    String(process.env.SMTP_SECURE || '').trim().toLowerCase() === 'true' ||
    port === 465;
  const user = (process.env.SMTP_USER || '').trim();
  const pass = process.env.SMTP_PASS || '';
  const from = (process.env.SMTP_FROM || user || 'no-reply@sahulat.pk').trim();

  if (!host || !user || !pass) {
    const err = new Error(
      'Email delivery service is not configured. Please set SMTP_HOST, SMTP_USER, and SMTP_PASS in backend/.env.'
    );
    err.statusCode = 503;
    err.expose = true;
    throw err;
  }

  return { host, port, secure, user, pass, from };
}

function createTransporter(config) {
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass
    },
    tls: {
      rejectUnauthorized: process.env.SMTP_TLS_REJECT_UNAUTHORIZED !== 'false'
    }
  });
}

function wrapSahulatEmail({ title, preheader, bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f6f5f1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1c1917;">
  <div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e7e5e4;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background-color:#14532d;padding:24px 32px;">
              <div style="font-size:22px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;">Sahulat</div>
              <div style="font-size:12px;color:#bbf7d0;margin-top:4px;">Pakistan's Trusted Home &amp; Neighborhood Services Marketplace</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#faf9f6;padding:20px 32px;border-top:1px solid #e7e5e4;font-size:12px;color:#78716c;line-height:1.6;">
              <div>You received this message from Sahulat because of an account action on our marketplace.</div>
              <div style="margin-top:6px;">Need help? Reply to this email or sign in at your Sahulat portal.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendMail({ to, subject, text, html }) {
  const config = getSmtpConfig();
  const transporter = createTransporter(config);

  try {
    const info = await transporter.sendMail({
      from: config.from.includes('<') ? config.from : `"Sahulat" <${config.from}>`,
      to,
      subject,
      text,
      html
    });
    return info;
  } catch (err) {
    console.error('[SMTP Error] Failed to send email:', err.message);
    const wrapped = new Error(
      'Unable to send email via SMTP right now. Please verify SMTP credentials in backend/.env.'
    );
    wrapped.statusCode = 502;
    wrapped.expose = true;
    throw wrapped;
  }
}

export const emailService = {
  isConfigured() {
    return Boolean(
      (process.env.SMTP_HOST || '').trim() &&
        (process.env.SMTP_USER || '').trim() &&
        (process.env.SMTP_PASS || '')
    );
  },

  async sendVerificationCodeEmail({ to, name, code, role }) {
    const safeName = escapeHtml(name || 'Member');
    const safeCode = escapeHtml(code);
    const rolePurpose =
      role === 'Provider'
        ? 'complete your Sahulat Service Provider application and submit it for verification'
        : 'find services, book trusted providers, and manage your bookings on Sahulat';

    const subject = `Your Sahulat verification code: ${code}`;
    const text = [
      `Assalam-o-Alaikum ${name || 'Member'},`,
      '',
      `Welcome to Sahulat! Use the 6-digit verification code below to verify your email address and ${rolePurpose}:`,
      '',
      `Verification Code: ${code}`,
      '',
      'This code expires in 10 minutes. If you did not create a Sahulat account, you can safely ignore this email.'
    ].join('\n');

    const html = wrapSahulatEmail({
      title: subject,
      preheader: `Use code ${code} to verify your Sahulat account.`,
      bodyHtml: `
        <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#1c1917;">Verify your Sahulat email</h1>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#44403c;">
          Assalam-o-Alaikum <strong>${safeName}</strong>,
        </p>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.65;color:#44403c;">
          Enter the 6-digit code below to confirm your email address and ${escapeHtml(rolePurpose)}.
        </p>
        <div style="margin:24px 0;padding:18px 24px;background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;text-align:center;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#166534;margin-bottom:6px;">
            Email Verification Code
          </div>
          <div style="font-size:32px;font-weight:800;letter-spacing:0.24em;color:#14532d;font-family:monospace;">
            ${safeCode}
          </div>
        </div>
        <p style="margin:0;font-size:13px;line-height:1.6;color:#57534e;">
          This code expires in <strong>10 minutes</strong>. Never share this code with anyone.
        </p>
      `
    });

    return sendMail({ to, subject, text, html });
  },

  async sendPasswordResetEmail({ to, name, resetUrl }) {
    const safeName = escapeHtml(name || 'Member');
    const safeUrl = escapeHtml(resetUrl);
    const subject = 'Reset your Sahulat account password';

    const text = [
      `Assalam-o-Alaikum ${name || 'Member'},`,
      '',
      'We received a request to reset your Sahulat account password.',
      'Use the link below within 30 minutes to set a new password:',
      resetUrl,
      '',
      'If you did not request a password reset, no action is needed and your current password remains unchanged.'
    ].join('\n');

    const html = wrapSahulatEmail({
      title: subject,
      preheader: 'Reset your Sahulat password using this single-use link.',
      bodyHtml: `
        <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#1c1917;">Reset your password</h1>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#44403c;">
          Assalam-o-Alaikum <strong>${safeName}</strong>,
        </p>
        <p style="margin:0 0 24px;font-size:14px;line-height:1.65;color:#44403c;">
          We received a request to reset the password for your Sahulat marketplace account. Click the button below to choose a new password.
        </p>
        <div style="margin:24px 0;text-align:center;">
          <a href="${safeUrl}" style="display:inline-block;padding:13px 26px;background-color:#14532d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;border-radius:10px;">
            Reset Sahulat Password
          </a>
        </div>
        <p style="margin:0 0 12px;font-size:12px;line-height:1.6;color:#57534e;">
          This single-use link expires in <strong>30 minutes</strong>. If the button does not work, copy and paste this link into your browser:
        </p>
        <p style="margin:0;font-size:12px;word-break:break-all;color:#14532d;">
          ${safeUrl}
        </p>
      `
    });

    return sendMail({ to, subject, text, html });
  },

  async sendProviderApprovalEmail({ to, name, businessName, loginUrl }) {
    const safeName = escapeHtml(name || 'Partner');
    const safeBusiness = escapeHtml(businessName || 'your service profile');
    const safeUrl = escapeHtml(loginUrl);
    const subject = 'Your Sahulat Service Provider application is approved';

    const text = [
      `Assalam-o-Alaikum ${name || 'Partner'},`,
      '',
      `Great news! Your Sahulat Service Provider application for ${businessName || 'your profile'} has been approved by our team.`,
      'You can now log in to your Provider Dashboard to track service requests and accept customer bookings.',
      `Login here: ${loginUrl}`
    ].join('\n');

    const html = wrapSahulatEmail({
      title: subject,
      preheader: 'Your Sahulat Service Provider profile has been approved.',
      bodyHtml: `
        <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#14532d;">Your Provider Account is Approved</h1>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#44403c;">
          Assalam-o-Alaikum <strong>${safeName}</strong>,
        </p>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.65;color:#44403c;">
          Your Sahulat Service Provider application for <strong>${safeBusiness}</strong> has passed review. Customers can now book your services and you can track and manage service requests from your Provider Dashboard.
        </p>
        <div style="margin:24px 0;text-align:center;">
          <a href="${safeUrl}" style="display:inline-block;padding:13px 26px;background-color:#14532d;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;border-radius:10px;">
            Open Provider Dashboard
          </a>
        </div>
      `
    });

    return sendMail({ to, subject, text, html });
  },

  async sendProviderRejectionEmail({ to, name, businessName, reason }) {
    const safeName = escapeHtml(name || 'Applicant');
    const safeBusiness = escapeHtml(businessName || 'your service profile');
    const safeReason = escapeHtml(
      reason || 'Submitted service details or verification references could not be verified.'
    );
    const subject = 'Update on your Sahulat Service Provider application';

    const text = [
      `Assalam-o-Alaikum ${name || 'Applicant'},`,
      '',
      `Thank you for applying to become a Service Provider on Sahulat (${businessName || 'Provider Application'}).`,
      `Application Status: Rejected`,
      `Reviewer Note: ${reason || 'Submitted service details or verification references could not be verified.'}`,
      '',
      'You can sign in to view your application status details.'
    ].join('\n');

    const html = wrapSahulatEmail({
      title: subject,
      preheader: 'Update regarding your Sahulat Service Provider application.',
      bodyHtml: `
        <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#9f1239;">Application Status Update</h1>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#44403c;">
          Assalam-o-Alaikum <strong>${safeName}</strong>,
        </p>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#44403c;">
          Thank you for applying to become a service provider on Sahulat for <strong>${safeBusiness}</strong>. After reviewing your submission, your application could not be approved at this time.
        </p>
        <div style="margin:20px 0;padding:16px 20px;background-color:#fff1f2;border:1px solid #fecdd3;border-radius:12px;">
          <div style="font-size:12px;font-weight:700;color:#9f1239;margin-bottom:6px;">Status: Rejected</div>
          <div style="font-size:13px;line-height:1.6;color:#44403c;"><strong>Reason:</strong> ${safeReason}</div>
        </div>
        <p style="margin:0;font-size:13px;line-height:1.6;color:#57534e;">
          Sign in to your Sahulat account anytime to review your application status.
        </p>
      `
    });

    return sendMail({ to, subject, text, html });
  }
};
