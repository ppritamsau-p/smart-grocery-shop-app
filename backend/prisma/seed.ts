import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/auth.js';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@smartgrocery.local';
  const adminName = process.env.ADMIN_NAME || 'Shop Admin';
  const adminPassword = process.env.ADMIN_PASSWORD || 'ChangeMeStrongPassword!123';

  const existingAdmin = await prisma.adminUser.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    const passwordHash = await hashPassword(adminPassword);
    await prisma.adminUser.create({
      data: {
        email: adminEmail,
        name: adminName,
        passwordHash,
      },
    });
    console.log(`Created admin user: ${adminEmail}`);
  } else {
    console.log(`Admin user already exists: ${adminEmail}`);
  }

  await prisma.shopSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      shopName: process.env.SHOP_NAME || 'GreenBasket Smart Grocery',
      tagline: 'Fresh groceries, honest prices, direct from our store',
      whatsappNumber: process.env.SHOP_WHATSAPP_NUMBER || '',
      liveWebsiteUrl: process.env.LIVE_WEBSITE_URL || '',
      whatsappWebhookVerifyToken: process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || '',
      currencySymbol: '₹',
    },
  });

  console.log('Seed completed successfully.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
