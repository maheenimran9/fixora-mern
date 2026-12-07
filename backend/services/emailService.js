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
  const user = (
    process.env.SMTP_USER ||
    process.env.EMAIL_USER ||
    process.env.GMAIL_USER ||
    ''
  ).trim();
  const rawPass =
    process.env.SMTP_PASS ||
    process.env.EMAIL_PASS ||
    process.env.GMAIL_APP_PASSWORD ||
    '';
  const rawHost = (process.env.SMTP_HOST || '').trim();
  const host =
    rawHost || (user.toLowerCase().endsWith('@gmail.com') ? 'smtp.gmail.com' : '');
  const isGmail = host.toLowerCase() === 'smtp.gmail.com';
  const pass = isGmail ? String(rawPass).replace(/\s+/g, '') : String(rawPass);
  const port = Number(process.env.SMTP_PORT) || (isGmail ? 465 : 587);
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? String(process.env.SMTP_SECURE).trim().toLowerCase() === 'true'
      : port === 465;
  const from = (
    process.env.SMTP_FROM ||
    process.env.EMAIL_FROM ||
    user ||
    'no-reply@sahulat.pk'
  ).trim();

  if (!host || !user || !pass) {
    return null;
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
<body style="margin:0;padding:0;background-color:#f4f6f5;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
  <div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e6eae8;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background-color:#185c37;padding:24px 32px;">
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
            <td style="background-color:#f8faf9;padding:20px 32px;border-top:1px solid #e6eae8;font-size:12px;color:#64748b;line-height:1.6;">
              <div>You received this message from Sahulat because of an account action on our marketplace.</div>
              <div style="margin-top:6px;">Need help? Sign in at your Sahulat portal anytime.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendMail({ to, subject, text, html, required = false }) {
  const config = getSmtpConfig();

  if (!config) {
    if (required) {
      const err = new Error(
        'Email delivery service is not configured. Please set SMTP_HOST, SMTP_USER, and SMTP_PASS (or Gmail EMAIL_USER & App Password EMAIL_PASS) in backend environment variables.'
      );
      err.statusCode = 503;
      throw err;
    }
    return { delivered: false, skipped: true };
  }

  const transporter = createTransporter(config);
  try {
    const info = await transporter.sendMail({
      from: config.from.includes('<') ? config.from : `"Sahulat" <${config.from}>`,
      to,
      subject,
      text,
      html
    });
    return {
      delivered: true,
      messageId: info.messageId
    };
  } catch (err) {
    console.error('[SMTP Delivery Error]', err.message);
    if (required) {
      const mailErr = new Error(
        'Unable to deliver verification email right now. Please verify the recipient email address and SMTP credentials.'
      );
      mailErr.statusCode = 502;
      throw mailErr;
    }
    return { delivered: false, error: err.message };
  }
}

export const emailService = {
  isConfigured() {
    return Boolean(getSmtpConfig());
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
        <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#111827;">Verify your Sahulat email</h1>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#334155;">
          Assalam-o-Alaikum <strong>${safeName}</strong>,
        </p>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.65;color:#334155;">
          Enter the 6-digit code below to confirm your email address and ${escapeHtml(rolePurpose)}.
        </p>
        <div style="margin:24px 0;padding:18px 24px;background-color:#ebf7f0;border:1px solid #b7e4cc;border-radius:12px;text-align:center;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#185c37;margin-bottom:6px;">
            Email Verification Code
          </div>
          <div style="font-size:32px;font-weight:800;letter-spacing:0.24em;color:#185c37;font-family:monospace;">
            ${safeCode}
          </div>
        </div>
        <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">
          This code expires in <strong>10 minutes</strong>. Never share this code with anyone.
        </p>
      `
    });

    return sendMail({ to, subject, text, html, required: true });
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
        <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#111827;">Reset your password</h1>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#334155;">
          Assalam-o-Alaikum <strong>${safeName}</strong>,
        </p>
        <p style="margin:0 0 24px;font-size:14px;line-height:1.65;color:#334155;">
          We received a request to reset the password for your Sahulat marketplace account. Click the button below to choose a new password.
        </p>
        <div style="margin:24px 0;text-align:center;">
          <a href="${safeUrl}" style="display:inline-block;padding:13px 26px;background-color:#185c37;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;border-radius:10px;">
            Reset Sahulat Password
          </a>
        </div>
        <p style="margin:0 0 12px;font-size:12px;line-height:1.6;color:#64748b;">
          This single-use link expires in <strong>30 minutes</strong>. If the button does not work, copy and paste this link into your browser:
        </p>
        <p style="margin:0;font-size:12px;word-break:break-all;color:#185c37;">
          ${safeUrl}
        </p>
      `
    });

    return sendMail({ to, subject, text, html, required: true });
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
      'You now carry the Verified Partner badge and can accept customer bookings from your Provider Dashboard.',
      `Login here: ${loginUrl}`
    ].join('\n');

    const html = wrapSahulatEmail({
      title: subject,
      preheader: 'Your Sahulat Service Provider profile has been approved.',
      bodyHtml: `
        <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#185c37;">Your Provider Account is Approved</h1>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#334155;">
          Assalam-o-Alaikum <strong>${safeName}</strong>,
        </p>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.65;color:#334155;">
          Your Sahulat Service Provider application for <strong>${safeBusiness}</strong> has passed verification. Your verified badge is now active on public listings and you can manage bookings from your Provider Dashboard.
        </p>
        <div style="margin:24px 0;text-align:center;">
          <a href="${safeUrl}" style="display:inline-block;padding:13px 26px;background-color:#185c37;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;border-radius:10px;">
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
      'You can sign in to view your status and submit updated verification documents.'
    ].join('\n');

    const html = wrapSahulatEmail({
      title: subject,
      preheader: 'Update regarding your Sahulat Service Provider application.',
      bodyHtml: `
        <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#9f1239;">Application Status Update</h1>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#334155;">
          Assalam-o-Alaikum <strong>${safeName}</strong>,
        </p>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#334155;">
          Thank you for applying to become a service provider on Sahulat for <strong>${safeBusiness}</strong>. After reviewing your submission, your application could not be approved at this time.
        </p>
        <div style="margin:20px 0;padding:16px 20px;background-color:#fff1f2;border:1px solid #fecdd3;border-radius:12px;">
          <div style="font-size:12px;font-weight:700;color:#9f1239;margin-bottom:6px;">Status: Rejected</div>
          <div style="font-size:13px;line-height:1.6;color:#334155;"><strong>Reason:</strong> ${safeReason}</div>
        </div>
        <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">
          Sign in to your Sahulat account anytime to review the feedback and resubmit updated verification details.
        </p>
      `
    });

    return sendMail({ to, subject, text, html });
  }
};
