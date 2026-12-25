import { PrismaClient } from "@prisma/client";
import { orders, priceTables, products, resellers, users } from "../src/seedData.js";

const prisma = new PrismaClient();

async function main() {
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.user.deleteMany();
  await prisma.product.deleteMany();
  await prisma.reseller.deleteMany();
  await prisma.priceTable.deleteMany();

  await prisma.priceTable.createMany({ data: priceTables });
  await prisma.reseller.createMany({ data: resellers });
  await prisma.user.createMany({ data: users });
  await prisma.product.createMany({ data: products });
  for (const order of orders) {
    const { items, createdAt, ...data } = order;
    await prisma.order.create({
      data: { ...data, createdAt: new Date(createdAt), items: { create: items } }
    });
  }
  console.log(`Seed fictício criado: ${resellers.length} revendedores, ${products.length} produtos, ${orders.length} pedidos.`);
}

main()
  .catch((error) => { console.error(error); process.exit(1); })
  .finally(() => prisma.$disconnect());
