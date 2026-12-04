
import nodemailer from 'nodemailer';
import { existsSync } from 'node:fs';
import path from 'node:path';

let transport = null;

export function mailReady() {
  return Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASSWORD &&
    process.env.SMTP_FROM
  );
}

function getTransport() {
  if (!mailReady()) {
    throw new Error('Email xizmati sozlanmagan');
  }

  if (!transport) {
    const port = Number(process.env.SMTP_PORT || 465);

    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD,
      },
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 30000,
    });
  }

  return transport;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);
}

function findLogo() {
  const candidates = [
    path.resolve(process.cwd(), '../client/public/logo.png'),
    path.resolve(process.cwd(), 'client/public/logo.png'),
  ];

  return candidates.find(file => existsSync(file)) || null;
}

function emailTemplate({ subject, text, hasLogo }) {
  const isReset = /parolni tiklash/i.test(subject);
  const isVerify = /email tasdiqlash/i.test(subject);
  const isAdmin = /admin emailni/i.test(subject);

  const title = isReset
    ? 'Parolingizni tiklang'
    : isVerify
      ? 'Emailingizni tasdiqlang'
      : isAdmin
        ? 'Yangi emailni tasdiqlang'
        : subject;

  const description = isReset
    ? 'BEY MOVI akkauntingiz uchun parolni tiklash so‘rovi qabul qilindi.'
    : isVerify
      ? 'BEY MOVI oilasiga xush kelibsiz! Akkauntingizni faollashtirish uchun emailingizni tasdiqlang.'
      : isAdmin
        ? 'Administrator email manzilini o‘zgartirish so‘rovi qabul qilindi.'
        : 'BEY MOVI akkauntingizga oid yangi xabarnoma.';

  const buttonText = isReset
    ? 'PAROLNI TIKLASH'
    : isVerify
      ? 'EMAILNI TASDIQLASH'
      : isAdmin
        ? 'YANGI EMAILNI TASDIQLASH'
        : 'HAVOLANI OCHISH';

  const duration = isVerify ? '60 daqiqa' : '30 daqiqa';

  const linkMatch = text.match(/https?:\/\/[^\s<>"']+/i);
  const link = linkMatch?.[0] || '';
  const safeLink = escapeHtml(link);

  const logo = hasLogo
    ? `<img src="cid:beymovi-logo" alt="BEY MOVI"
         width="150"
         style="display:block;max-width:150px;max-height:70px;object-fit:contain;border:0;">`
    : `<span style="font-size:27px;font-weight:900;letter-spacing:3px;color:#f52232;">
         BEY MOVI
       </span>`;

  const action = link
    ? `
      <table role="presentation" cellpadding="0" cellspacing="0"
             style="margin:30px auto;">
        <tr>
          <td bgcolor="#e50914" style="border-radius:12px;">
            <a href="${safeLink}"
               style="display:inline-block;padding:17px 34px;
               font-size:14px;font-weight:800;color:#ffffff;
               text-decoration:none;letter-spacing:1px;">
              ${buttonText}
            </a>
          </td>
        </tr>
      </table>

      <p style="color:#92929b;font-size:12px;line-height:20px;">
        Tugma ishlamasa, quyidagi havolani brauzerda oching:
      </p>
      <p style="overflow-wrap:anywhere;word-break:break-all;
                font-size:12px;line-height:20px;">
        <a href="${safeLink}" style="color:#ff4351;">
          ${safeLink}
        </a>
      </p>
    `
    : `<p style="color:#d1d1d7;line-height:24px;">
         ${escapeHtml(text).replace(/\n/g, '<br>')}
       </p>`;

  return `
<!DOCTYPE html>
<html lang="uz">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>BEY MOVI</title>
</head>

<body style="margin:0;padding:0;background:#09090c;
             font-family:Arial,Helvetica,sans-serif;">

  <table role="presentation" width="100%"
         cellpadding="0" cellspacing="0"
         style="background:#09090c;padding:36px 12px;">
    <tr>
      <td align="center">

        <table role="presentation" width="100%"
               cellpadding="0" cellspacing="0"
               style="max-width:560px;background:#141417;
                      border:1px solid #303037;
                      border-radius:20px;overflow:hidden;">

          <tr>
            <td style="height:6px;background:#e50914;"></td>
          </tr>

          <tr>
            <td align="center" style="padding:38px 25px 18px;">
              ${logo}
            </td>
          </tr>

          <tr>
            <td align="center" style="padding:12px 30px 0;">
              <p style="color:#ff3443;font-size:11px;
                        font-weight:800;letter-spacing:3px;">
                BEY MOVI SECURITY
              </p>

              <h1 style="font-size:29px;line-height:37px;
                         font-weight:800;color:#ffffff;
                         margin:18px 0;">
                ${escapeHtml(title)}
              </h1>

              <p style="color:#b6b6bf;font-size:15px;
                        line-height:25px;">
                ${escapeHtml(description)}
              </p>
            </td>
          </tr>

          <tr>
            <td align="center" style="padding:0 30px 25px;">
              ${action}

              <div style="background:#21171a;
                          border:1px solid #54232a;
                          padding:16px;border-radius:12px;
                          margin-top:20px;">

                <p style="color:#ffafb5;font-size:13px;
                          line-height:22px;margin:0;">
                  Xavfsizlik uchun ushbu havola
                  <strong>${duration}</strong> amal qiladi
                  va faqat bir marta ishlatiladi.
                </p>
              </div>

              <p style="color:#92929b;font-size:13px;
                        line-height:22px;margin-top:26px;">
                Agar bu so‘rovni siz yubormagan bo‘lsangiz,
                ushbu xatni e’tiborsiz qoldiring.
              </p>
            </td>
          </tr>

          <tr>
            <td align="center"
                style="padding:25px;background:#101013;
                       border-top:1px solid #29292f;">

              <p style="color:#f52232;font-weight:900;
                        font-size:16px;letter-spacing:2px;">
                BEY MOVI
              </p>

              <p style="color:#797983;font-size:12px;
                        line-height:20px;">
                Kino olami yangi darajada.
                <br>
                © ${new Date().getFullYear()} BEY MOVI
              </p>

            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendEmail({ to, subject, text }) {
  if (
    typeof to !== 'string' ||
    !to.includes('@') ||
    !subject ||
    !text
  ) {
    throw new Error('Email ma’lumotlari to‘liq emas');
  }

  const transporter = getTransport();
  const logoPath = findLogo();

  const attachments = logoPath
    ? [{
      filename: 'logo.png',
      path: logoPath,
      cid: 'beymovi-logo',
      contentDisposition: 'inline',
    }]
    : [];

  try {
    const result = await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to,
      subject,
      text,
      html: emailTemplate({
        subject,
        text,
        hasLogo: Boolean(logoPath),
      }),
      attachments,
    });

    if (!result.accepted?.length) {
      throw new Error('SMTP qabul qiluvchi manzilni qabul qilmadi');
    }

    console.log('BEY MOVI: Email SMTP tomonidan qabul qilindi');

    return {
      success: true,
      messageId: result.messageId,
    };
  } catch (error) {
    console.error('BEY MOVI SMTP xatosi:', error.message);
    throw new Error('Email yuborilmadi. SMTP ulanishini tekshiring.');
  }
}
