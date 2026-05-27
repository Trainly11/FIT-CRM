import { env } from '../config/env.js';
import { AppError } from '../middleware/errorMiddleware.js';

export async function sendVerificationEmail({ email, token }) {
  if (!env.resendApiKey) {
    throw new AppError('Email service is not configured', 500, 'EMAIL_SERVICE_NOT_CONFIGURED');
  }

  const verificationUrl = createVerificationUrl(token);
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.resendApiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: env.emailFrom,
      to: [email],
      subject: 'Подтвердите email в Trainly',
      html: createVerificationHtml(verificationUrl),
      text: createVerificationText(verificationUrl)
    })
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new AppError(
      payload?.message || 'Failed to send verification email',
      502,
      'EMAIL_SEND_FAILED'
    );
  }

  return response.json().catch(() => ({}));
}

function createVerificationUrl(token) {
  const frontendUrl = String(env.frontendUrl || '').replace(/\/+$/, '');
  return `${frontendUrl}/#verify-email?token=${encodeURIComponent(token)}`;
}

function createVerificationHtml(verificationUrl) {
  return `
    <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #111827;">
      <h1 style="margin: 0 0 16px;">Подтвердите email в Trainly</h1>
      <p>Здравствуйте! Нажмите кнопку ниже, чтобы подтвердить email и начать работу в Trainly.</p>
      <p>
        <a href="${verificationUrl}" style="display: inline-block; padding: 12px 18px; border-radius: 999px; background: #b7ff2a; color: #111827; font-weight: 700; text-decoration: none;">
          Подтвердить email
        </a>
      </p>
      <p>Если кнопка не работает, откройте ссылку вручную:</p>
      <p><a href="${verificationUrl}">${verificationUrl}</a></p>
      <p>Ссылка действует 24 часа.</p>
    </div>
  `;
}

function createVerificationText(verificationUrl) {
  return [
    'Подтвердите email в Trainly.',
    'Откройте ссылку, чтобы подтвердить email и начать работу в Trainly:',
    verificationUrl,
    'Ссылка действует 24 часа.'
  ].join('\n\n');
}
