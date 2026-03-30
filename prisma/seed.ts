import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../app/generated/prisma/client'
import bcrypt from 'bcryptjs'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const db = new PrismaClient({ adapter })

async function main() {
  const password = await bcrypt.hash('admin123', 12)

  await db.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: {
      email: 'admin@example.com',
      name: 'Admin',
      password,
      role: 'admin',
      permissions: [
        'view_all_leads',
        'edit_leads',
        'send_emails',
        'manage_campaigns',
        'manage_users',
      ],
    },
  })

  await db.settings.upsert({
    where: { id: 'singleton' },
    update: {},
    create: { id: 'singleton' },
  })

  console.log('Seed complete')
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect())
