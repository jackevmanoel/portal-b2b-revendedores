import { PrismaClient } from "@prisma/client";
import type { Product as PrismaProduct } from "@prisma/client";
import type { Order, OrderStatus, Product } from "./domain.js";
import type { Store } from "./store.js";

const prisma = new PrismaClient();

/** Prisma devolve badge como string | null; o domínio usa badge opcional. */
function mapProduct(product: PrismaProduct): Product {
  return { ...product, badge: product.badge ?? undefined };
}

function mapOrder(order: any): Order {
  return {
    ...order,
    createdAt: order.createdAt.toISOString(),
    items: order.items.map((item: any) => ({
      productId: item.productId, sku: item.sku, name: item.name,
      category: item.category, quantity: item.quantity,
      baseUnitPriceCents: item.baseUnitPriceCents,
      unitPriceCents: item.unitPriceCents, totalCents: item.totalCents
    }))
  };
}

export class PrismaStore implements Store {
  async findUserByCnpj(cnpj: string) {
    return prisma.user.findUnique({ where: { cnpj } });
  }
  async findResellerByCnpj(cnpj: string) {
    return prisma.reseller.findFirst({ where: { cnpj, active: true } });
  }
  async getReseller(id: string) {
    return prisma.reseller.findUnique({ where: { id } });
  }
  async getPriceTable(id: string) {
    return prisma.priceTable.findUnique({ where: { id } });
  }
  async listProducts() {
    const products = await prisma.product.findMany({
      where: { active: true }, orderBy: { name: "asc" }
    });
    return products.map(mapProduct);
  }
  async getProduct(id: string) {
    const product = await prisma.product.findUnique({ where: { id } });
    return product ? mapProduct(product) : null;
  }
  async getCart(userId: string) {
    const items = await prisma.cartItem.findMany({ where: { userId } });
    return items.map((item: { productId: string; quantity: number }) => ({
      productId: item.productId, quantity: item.quantity
    }));
  }
  async setCartItem(userId: string, productId: string, quantity: number) {
    if (quantity <= 0) {
      await prisma.cartItem.deleteMany({ where: { userId, productId } });
      return;
    }
    await prisma.cartItem.upsert({
      where: { userId_productId: { userId, productId } },
      create: { userId, productId, quantity },
      update: { quantity }
    });
  }
  async clearCart(userId: string) {
    await prisma.cartItem.deleteMany({ where: { userId } });
  }
  async createOrder(order: Order) {
    const created = await prisma.order.create({
      data: {
        id: order.id, code: order.code, resellerId: order.resellerId,
        status: order.status, contactName: order.contactName,
        contactPhone: order.contactPhone, tableTotalCents: order.tableTotalCents,
        subtotalCents: order.subtotalCents, discountCents: order.discountCents,
        freightCents: order.freightCents, totalCents: order.totalCents,
        paymentMethod: order.paymentMethod, paymentLabel: order.paymentLabel,
        paymentDiscountPercent: order.paymentDiscountPercent,
        deliveryMethod: order.deliveryMethod, deliveryLabel: order.deliveryLabel,
        paymentTermDays: order.paymentTermDays,
        deliveryAddress: order.deliveryAddress, note: order.note,
        items: { create: order.items }
      },
      include: { items: true }
    });
    return mapOrder(created);
  }
  async listOrders(resellerId?: string) {
    const list = await prisma.order.findMany({
      where: resellerId ? { resellerId } : undefined,
      include: { items: true },
      orderBy: { createdAt: "desc" }
    });
    return list.map(mapOrder);
  }
  async getOrder(id: string) {
    const order = await prisma.order.findUnique({
      where: { id }, include: { items: true }
    });
    return order ? mapOrder(order) : null;
  }
  async updateOrderStatus(id: string, status: OrderStatus) {
    const order = await prisma.order.update({
      where: { id }, data: { status }, include: { items: true }
    });
    return mapOrder(order);
  }
  async nextOrderCode() {
    const count = await prisma.order.count();
    return `PED-${String(count + 1).padStart(4, "0")}`;
  }
}
