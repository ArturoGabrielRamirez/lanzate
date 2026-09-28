import { prisma } from '@/lib/prisma';

const SUBDOMAIN = process.env.PLAYWRIGHT_TEST_STORE_SUBDOMAIN ?? 'mi-tienda-demo';

async function main() {
  const user = await prisma.user.findUniqueOrThrow({
    where: { email: process.env.PLAYWRIGHT_TEST_EMAIL! },
  });

  const store = await prisma.store.upsert({
    where: { subdomain: SUBDOMAIN },
    update: { ownerId: user.id },
    create: {
      name: 'Tienda Demo Playwright',
      description: 'Tienda de test para screenshots automatizados',
      subdomain: SUBDOMAIN,
      ownerId: user.id,
      isEnabled: true,
      storefrontEnabled: true,
    },
  });

  const existingMainBranch = await prisma.branch.findFirst({
    where: { storeId: store.id, isMain: true },
  });

  if (!existingMainBranch) {
    await prisma.branch.create({
      data: {
        storeId: store.id,
        name: store.name,
        isMain: true,
        supportsDelivery: true,
        supportsPickup: true,
      },
    });
  }

  console.log(`Tienda de test lista: /${SUBDOMAIN} (storeId=${store.id})`);
}

main().finally(() => prisma.$disconnect());
