import nodemailer from 'nodemailer';
import { IS_PRODUCTION } from '../config/env.js';

export interface DeliveryResult {
  delivered: boolean;
  mode: 'email' | 'sms' | 'dev';
  reason?: string;
}

/**
 * Normalizes a phone number into digits for consistent matching and SMS sending.
 */
export function normalizePhoneDigits(phone: string): string {
  return String(phone || '').replace(/\D/g, '');
}

/**
 * Formats an Indian/international phone number to E.164 when possible.
 */
function formatE164Phone(phone: string): string {
  const trimmed = String(phone || '').trim();
  const digits = normalizePhoneDigits(trimmed);
  if (trimmed.startsWith('+') && digits.length >= 10) {
    return `+${digits}`;
  }
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  return `+${digits}`;
}

/**
 * Returns true if at least one email provider (SMTP/Gmail, Brevo, or Resend) is configured.
 */
export function isEmailDeliveryConfigured(): boolean {
  const hasSmtp = Boolean((process.env.SMTP_USER || '').trim() && (process.env.SMTP_PASS || '').trim());
  const hasBrevo = Boolean((process.env.BREVO_API_KEY || '').trim());
  const hasResend = Boolean((process.env.RESEND_API_KEY || '').trim());
  return hasSmtp || hasBrevo || hasResend;
}

/**
 * Returns true if at least one SMS provider (Twilio or Fast2SMS) is configured.
 */
export function isSmsDeliveryConfigured(): boolean {
  const hasTwilio = Boolean(
    (process.env.TWILIO_ACCOUNT_SID || '').trim() &&
      (process.env.TWILIO_AUTH_TOKEN || '').trim() &&
      (process.env.TWILIO_FROM_NUMBER || '').trim()
  );
  const hasFast2Sms = Boolean((process.env.FAST2SMS_API_KEY || '').trim());
  return hasTwilio || hasFast2Sms;
}

/**
 * Sends a 6-digit verification OTP to a user's email address via SMTP/Gmail, Brevo, or Resend.
 * In development without keys, logs OTP to server console.
 */
export async function sendVerificationEmail(
  toEmail: string,
  recipientName: string,
  code: string,
  purpose: 'PASSWORD_RESET' | 'VERIFY_EMAIL'
): Promise<DeliveryResult> {
  const smtpUser = (process.env.SMTP_USER || '').trim();
  const smtpHost = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const rawSmtpPass = (process.env.SMTP_PASS || '').trim();
  const smtpPass = smtpHost.toLowerCase().includes('gmail')
    ? rawSmtpPass.replace(/\s+/g, '')
    : rawSmtpPass;
  const smtpPort = parseInt(process.env.SMTP_PORT || '465', 10) || 465;
  const brevoApiKey = (process.env.BREVO_API_KEY || '').trim();
  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  const configuredFrom = (process.env.EMAIL_FROM || '').trim();
  const emailFrom = (
    configuredFrom ||
    (smtpUser ? `Akshar Mandir <${smtpUser}>` : 'Akshar Mandir <onboarding@resend.dev>')
  ).trim();

  const subject =
    purpose === 'PASSWORD_RESET'
      ? 'Akshar Mandir — Password Reset Verification Code'
      : 'Akshar Mandir — Email Verification Code';

  const html = `
    <div style="font-family: Georgia, serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #eae5e2; border-radius: 16px; background: #fbf9f8; color: #1f1c1b;">
      <h2 style="color: #570000; margin: 0 0 8px;">Akshar Mandir</h2>
      <p style="font-size: 13px; color: #555; margin: 0 0 20px;">Namaste ${recipientName || 'Devotee'},</p>
      <p style="font-size: 14px; line-height: 1.5;">
        Use the verification code below to ${purpose === 'PASSWORD_RESET' ? 'reset your account password' : 'verify your email address'}:
      </p>
      <div style="margin: 20px 0; padding: 16px; text-align: center; background: #570000; color: #fdcc87; font-size: 28px; font-weight: bold; letter-spacing: 6px; border-radius: 12px; font-family: monospace;">
        ${code}
      </div>
      <p style="font-size: 12px; color: #666;">This code expires in 10 minutes. If you did not request this, please ignore this email.</p>
    </div>
  `;

  // 1. Brevo API (HTTPS Port 443 - works on Render Free Tier with any verified sender email in EMAIL_FROM)
  if (brevoApiKey) {
    const senderEmail = configuredFrom.replace(/.*<([^>]+)>.*/, '$1').trim();
    if (!senderEmail) {
      return {
        delivered: false,
        mode: 'email',
        reason: 'Please set EMAIL_FROM in Render Environment to your verified Brevo sender email address.',
      };
    }

    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: 'Akshar Mandir', email: senderEmail },
          to: [{ email: toEmail, name: recipientName || 'Customer' }],
          subject,
          htmlContent: html,
        }),
      });
      if (!res.ok) {
        const errData: any = await res.json().catch(() => null);
        return {
          delivered: false,
          mode: 'email',
          reason: errData?.message || 'Failed to send verification email via Brevo.',
        };
      }
      return { delivered: true, mode: 'email' };
    } catch (err: any) {
      return {
        delivered: false,
        mode: 'email',
        reason: err?.message || 'Failed to contact Brevo email provider.',
      };
    }
  }

  // 2. Resend API (HTTPS Port 443)
  if (resendApiKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: emailFrom,
          to: [toEmail],
          subject,
          html,
        }),
      });

      if (!res.ok) {
        const errData: any = await res.json().catch(() => null);
        return {
          delivered: false,
          mode: 'email',
          reason: errData?.message || 'Failed to send verification email.',
        };
      }

      return { delivered: true, mode: 'email' };
    } catch (err: any) {
      return {
        delivered: false,
        mode: 'email',
        reason: err?.message || 'Failed to contact email provider.',
      };
    }
  }

  // 3. SMTP via Nodemailer (requires Render paid tier or non-blocked SMTP host)
  if (smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass },
      });

      await transporter.sendMail({
        from: emailFrom,
        to: toEmail,
        subject,
        html,
      });

      return { delivered: true, mode: 'email' };
    } catch (err: any) {
      return {
        delivered: false,
        mode: 'email',
        reason: err?.message || 'Failed to send verification email via SMTP.',
      };
    }
  }

  if (!IS_PRODUCTION) {
    console.info(`[DEV EMAIL OTP] To: ${toEmail} | Purpose: ${purpose} | Code: ${code}`);
    return { delivered: true, mode: 'dev' };
  }

  return {
    delivered: false,
    mode: 'email',
    reason:
      'Email service not configured on Render yet. Add SMTP_USER & SMTP_PASS (Gmail App Password), BREVO_API_KEY, or RESEND_API_KEY in Render Environment.',
  };
}

/**
 * Sends a 6-digit SMS OTP via Twilio or Fast2SMS when configured.
 * In development without keys, logs OTP to server console.
 */
export async function sendVerificationSms(
  toPhone: string,
  code: string,
  purpose: 'VERIFY_PHONE' | 'PASSWORD_RESET'
): Promise<DeliveryResult> {
  const twilioSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const twilioToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const twilioFrom = (process.env.TWILIO_FROM_NUMBER || '').trim();
  const fast2smsKey = (process.env.FAST2SMS_API_KEY || '').trim();

  const text =
    purpose === 'PASSWORD_RESET'
      ? `Akshar Mandir password reset OTP: ${code}. Valid for 10 minutes.`
      : `Akshar Mandir mobile verification OTP: ${code}. Valid for 10 minutes.`;

  // 1. Twilio SMS
  if (twilioSid && twilioToken && twilioFrom) {
    try {
      const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
      const body = new URLSearchParams({
        To: formatE164Phone(toPhone),
        From: twilioFrom,
        Body: text,
      });

      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body,
        }
      );

      if (!res.ok) {
        const errData: any = await res.json().catch(() => null);
        return {
          delivered: false,
          mode: 'sms',
          reason: errData?.message || 'Failed to send SMS via Twilio.',
        };
      }

      return { delivered: true, mode: 'sms' };
    } catch (err: any) {
      return {
        delivered: false,
        mode: 'sms',
        reason: err?.message || 'Failed to reach Twilio SMS service.',
      };
    }
  }

  // 2. Fast2SMS (India)
  if (fast2smsKey) {
    try {
      const digits = normalizePhoneDigits(toPhone);
      const tenDigitNumber = digits.length >= 10 ? digits.slice(-10) : digits;

      const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: fast2smsKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'otp',
          variables_values: code,
          numbers: tenDigitNumber,
        }),
      });

      const data: any = await res.json().catch(() => null);
      if (!res.ok || data?.return === false) {
        return {
          delivered: false,
          mode: 'sms',
          reason: data?.message || 'Failed to send SMS via Fast2SMS.',
        };
      }

      return { delivered: true, mode: 'sms' };
    } catch (err: any) {
      return {
        delivered: false,
        mode: 'sms',
        reason: err?.message || 'Failed to reach Fast2SMS service.',
      };
    }
  }

  if (!IS_PRODUCTION) {
    console.info(`[DEV SMS OTP] To: ${toPhone} | Purpose: ${purpose} | Code: ${code}`);
    return { delivered: true, mode: 'dev' };
  }

  return {
    delivered: false,
    mode: 'sms',
    reason: 'SMS gateway is not configured on the server (add TWILIO_* or FAST2SMS_API_KEY in Render Environment).',
  };
}
