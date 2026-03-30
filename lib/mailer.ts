import nodemailer from 'nodemailer'
import { db } from '@/lib/db'

interface EmailOptions {
  to: string
  subject: string
  text: string
}

export async function sendEmailAlert(options: EmailOptions): Promise<void> {
  const settings = await db.settings.findUnique({ where: { id: 'singleton' } })

  if (!settings?.smtpHost || !settings?.smtpUser || !settings?.smtpPass) {
    // SMTP not configured — skip silently
    return
  }

  const transporter = nodemailer.createTransport({
    host: settings.smtpHost,
    port: settings.smtpPort ?? 587,
    secure: (settings.smtpPort ?? 587) === 465,
    auth: {
      user: settings.smtpUser,
      pass: settings.smtpPass,
    },
  })

  await transporter.sendMail({
    from: settings.smtpUser,
    to: options.to,
    subject: options.subject,
    text: options.text,
  })
}
