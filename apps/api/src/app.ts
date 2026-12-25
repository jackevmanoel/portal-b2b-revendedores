import cors from "@fastify/cors";
import bcrypt from "bcryptjs";
import Fastify, { type FastifyReply, type FastifyRequest } from "fastify";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  calculateOrderTotals, calculateUnitPriceCents, canTransition, deliveryOptions,
  groupItemsByCategory, normalizeCnpj, normalizePhone, paymentOptions,
  type Order, type OrderStatus, type Role
} from "./domain.js";
import { announcements, brand, documents, supportMaterials } from "./seedData.js";
import { InMemoryStore, type Store } from "./store.js";

interface AuthUser {
  id: string; cnpj: string; role: Role; resellerId: string | null;
  contactName?: string; contactPhone?: string;
}

declare module "fastify" {
  interface FastifyRequest { authUser?: AuthUser }
}

const resellerLoginSchema = z.object({
  cnpj: z.string().min(14),
  contactName: z.string().trim().min(2).max(80),
  contactPhone: z.string().min(10).max(20)
});
const adminLoginSchema = z.object({
  cnpj: z.string().min(14),
  password: z.string().min(6)
});
const cartItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().min(0).max(999)
});
const checkoutSchema = z.object({
  paymentMethod: z.enum(["PIX", "BOLETO_30", "BOLETO_30_60", "BOLETO_30_60_90"]),
  deliveryMethod: z.enum(["PICKUP", "POST", "CARRIER", "OWN_FLEET"]),
  deliveryAddress: z.string().trim().min(10).max(240).optional().default(""),
  note: z.string().max(500).optional().default("")
});
const statusSchema = z.object({
  status: z.enum(["SENT", "APPROVED", "SEPARATING", "INVOICED", "SHIPPED", "DELIVERED", "CANCELLED"])
});

export function buildApp(store: Store = new InMemoryStore()) {
  const app = Fastify({ logger: false });
  const secret = process.env.JWT_SECRET ?? "dev-only-secret-change-in-production";

  app.register(cors, { origin: true });

  function requireAuth(request: FastifyRequest, reply: FastifyReply) {
    const header = request.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      reply.code(401).send({ error: "Não autenticado" });
      return false;
    }
    try {
      request.authUser = jwt.verify(header.slice(7), secret) as AuthUser;
      return true;
    } catch {
      reply.code(401).send({ error: "Sessão inválida ou expirada" });
      return false;
    }
  }

  function issueSession(authUser: AuthUser, reseller: unknown) {
    const token = jwt.sign(authUser, secret, { expiresIn: "8h" });
    return { token, user: authUser, reseller, brand };
  }

  async function pricedCart(user: AuthUser) {
    if (!user.resellerId) throw new Error("Usuário sem revendedor vinculado");
    const reseller = await store.getReseller(user.resellerId);
    if (!reseller) throw new Error("Revendedor não encontrado");
    const table = await store.getPriceTable(reseller.priceTableId);
    if (!table) throw new Error("Tabela de preço não encontrada");
    const cart = await store.getCart(user.id);
    const items = [];
    for (const item of cart) {
      const product = await store.getProduct(item.productId);
      if (!product) continue;
      const unitPriceCents = calculateUnitPriceCents(product, table, item.quantity);
      items.push({
        productId: product.id, sku: product.sku, name: product.name,
        category: product.category, quantity: item.quantity,
        minimumQuantity: product.minimumQuantity, stock: product.stock,
        basePriceCents: product.basePriceCents, unitPriceCents,
        totalCents: unitPriceCents * item.quantity
      });
    }
    const tableTotalCents = items.reduce(
      (sum, item) => sum + item.basePriceCents * item.quantity, 0
    );
    const subtotalCents = items.reduce((sum, item) => sum + item.totalCents, 0);
    const totalsInput = items.map((item) => ({
      category: item.category, quantity: item.quantity,
      baseUnitPriceCents: item.basePriceCents, unitPriceCents: item.unitPriceCents
    }));
    const paymentQuotes = paymentOptions.map((option) => {
      const totals = calculateOrderTotals(totalsInput, option.id, "PICKUP");
      return {
        ...option,
        merchandiseCents: totals.merchandiseCents,
        discountCents: totals.discountCents
      };
    });
    const deliveryQuotes = deliveryOptions.map((option) => ({
      ...option,
      freightCents: items.length
        ? calculateOrderTotals(totalsInput, "PIX", option.id).freightCents
        : 0,
      freightToCombine: option.id === "CARRIER"
    }));
    return {
      items,
      groups: groupItemsByCategory(items),
      tableTotalCents,
      subtotalCents,
      minimumOrderCents: reseller.minimumOrderCents,
      priceTable: table,
      paymentOptions: paymentQuotes,
      deliveryOptions: deliveryQuotes,
      reseller
    };
  }

  async function addOrderItemsToCart(user: AuthUser, source: Order | undefined) {
    if (!source) return null;
    const current = new Map(
      (await store.getCart(user.id)).map((item) => [item.productId, item.quantity])
    );
    for (const item of source.items) {
      const product = await store.getProduct(item.productId);
      if (!product || !product.active) continue;
      const desired = (current.get(item.productId) ?? 0) + item.quantity;
      const quantity = Math.min(Math.max(desired, product.minimumQuantity), product.stock);
      await store.setCartItem(user.id, item.productId, quantity);
    }
    return pricedCart(user);
  }

  app.get("/health", async () => ({ status: "ok" }));

  app.get("/auth/reseller-lookup", async (request, reply) => {
    const query = z.object({ cnpj: z.string().min(14) }).safeParse(request.query);
    if (!query.success) return reply.code(400).send({ error: "Informe um CNPJ válido" });
    const reseller = await store.findResellerByCnpj(normalizeCnpj(query.data.cnpj));
    if (!reseller) return reply.code(404).send({ error: "CNPJ não encontrado nesta demonstração" });
    return {
      companyName: reseller.companyName,
      city: reseller.city,
      state: reseller.state,
      consultantName: reseller.consultantName
    };
  });

  app.post("/auth/reseller-login", async (request, reply) => {
    const parsed = resellerLoginSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "Informe CNPJ, responsável e telefone" });
    const phone = normalizePhone(parsed.data.contactPhone);
    if (phone.length < 10 || phone.length > 11) {
      return reply.code(400).send({ error: "Informe um telefone válido com DDD" });
    }
    const reseller = await store.findResellerByCnpj(normalizeCnpj(parsed.data.cnpj));
    if (!reseller) return reply.code(401).send({ error: "CNPJ não encontrado nesta demonstração" });
    const authUser: AuthUser = {
      id: `reseller-session-${reseller.id}`,
      cnpj: reseller.cnpj,
      role: "RESELLER",
      resellerId: reseller.id,
      contactName: parsed.data.contactName,
      contactPhone: phone
    };
    return issueSession(authUser, reseller);
  });

  app.post("/auth/admin-login", async (request, reply) => {
    const parsed = adminLoginSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "Dados inválidos" });
    const user = await store.findUserByCnpj(normalizeCnpj(parsed.data.cnpj));
    if (!user || user.role !== "ADMIN" || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      return reply.code(401).send({ error: "CNPJ ou senha inválidos" });
    }
    const authUser: AuthUser = {
      id: user.id, cnpj: user.cnpj, role: user.role, resellerId: null
    };
    return issueSession(authUser, null);
  });

  app.get("/me", async (request, reply) => {
    if (!requireAuth(request, reply)) return;
    const user = request.authUser!;
    const reseller = user.resellerId ? await store.getReseller(user.resellerId) : null;
    return { user, reseller, brand };
  });

  app.get("/home", async (request, reply) => {
    if (!requireAuth(request, reply)) return;
    const user = request.authUser!;
    if (user.role !== "RESELLER" || !user.resellerId) {
      return reply.code(403).send({ error: "Home disponível apenas para revendedor" });
    }
    const [products, orders] = await Promise.all([
      store.listProducts(), store.listOrders(user.resellerId)
    ]);
    const categories = [...new Set(products.map((product) => product.category))].map((name) => ({
      name,
      productCount: products.filter((product) => product.category === name).length
    }));
    const frequency = new Map<string, number>();
    for (const order of orders) {
      for (const item of order.items) {
        frequency.set(item.productId, (frequency.get(item.productId) ?? 0) + item.quantity);
      }
    }
    const frequentProductIds = [...frequency.entries()]
      .sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id]) => id);
    return {
      brand,
      categories,
      announcements,
      lastOrder: orders[0] ?? null,
      frequentProductIds
    };
  });

  app.get("/content", async (request, reply) => {
    if (!requireAuth(request, reply)) return;
    return { announcements, materials: supportMaterials, documents };
  });

  app.get("/products", async (request, reply) => {
    if (!requireAuth(request, reply)) return;
    const user = request.authUser!;
    const query = z.object({
      search: z.string().optional(), category: z.string().optional()
    }).parse(request.query);
    let table = null;
    if (user.resellerId) {
      const reseller = await store.getReseller(user.resellerId);
      if (reseller) table = await store.getPriceTable(reseller.priceTableId);
    }
    const products = await store.listProducts();
    const search = query.search?.trim().toLowerCase();
    return products
      .filter((product) =>
        (!search || [product.name, product.sku, product.category]
          .some((value) => value.toLowerCase().includes(search))) &&
        (!query.category || product.category === query.category))
      .map((product) => ({
        ...product,
        unitPriceCents: table
          ? calculateUnitPriceCents(product, table, product.minimumQuantity)
          : product.basePriceCents
      }));
  });

  app.get("/cart", async (request, reply) => {
    if (!requireAuth(request, reply)) return;
    if (request.authUser!.role !== "RESELLER") {
      return reply.code(403).send({ error: "Carrinho disponível apenas para revendedor" });
    }
    return pricedCart(request.authUser!);
  });

  app.post("/cart/items", async (request, reply) => {
    if (!requireAuth(request, reply)) return;
    const user = request.authUser!;
    if (user.role !== "RESELLER") return reply.code(403).send({ error: "Apenas revendedor" });
    const parsed = cartItemSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "Dados inválidos" });
    const product = await store.getProduct(parsed.data.productId);
    if (!product) return reply.code(404).send({ error: "Produto não encontrado" });
    if (parsed.data.quantity > 0 && parsed.data.quantity < product.minimumQuantity) {
      return reply.code(400).send({
        error: `Quantidade mínima deste produto: ${product.minimumQuantity}`
      });
    }
    if (parsed.data.quantity > product.stock) {
      return reply.code(400).send({ error: "Quantidade acima do estoque disponível" });
    }
    await store.setCartItem(user.id, parsed.data.productId, parsed.data.quantity);
    return pricedCart(user);
  });

  app.post("/cart/repeat-last", async (request, reply) => {
    if (!requireAuth(request, reply)) return;
    const user = request.authUser!;
    if (user.role !== "RESELLER" || !user.resellerId) {
      return reply.code(403).send({ error: "Apenas revendedor" });
    }
    const orders = await store.listOrders(user.resellerId);
    const cart = await addOrderItemsToCart(user, orders[0]);
    if (!cart) return reply.code(404).send({ error: "Nenhum pedido anterior encontrado" });
    return cart;
  });

  app.post("/cart/buy-again", async (request, reply) => {
    if (!requireAuth(request, reply)) return;
    const user = request.authUser!;
    if (user.role !== "RESELLER" || !user.resellerId) {
      return reply.code(403).send({ error: "Apenas revendedor" });
    }
    const orders = await store.listOrders(user.resellerId);
    const frequency = new Map<string, { quantity: number; lastOrder: Order }>();
    for (const order of orders) {
      for (const item of order.items) {
        const current = frequency.get(item.productId);
        frequency.set(item.productId, {
          quantity: (current?.quantity ?? 0) + item.quantity,
          lastOrder: current?.lastOrder ?? order
        });
      }
    }
    const topIds = [...frequency.entries()]
      .sort((a, b) => b[1].quantity - a[1].quantity).slice(0, 4).map(([id]) => id);
    if (!topIds.length) return reply.code(404).send({ error: "Nenhum produto comprado antes" });
    const synthetic: Order = {
      ...orders[0],
      items: orders[0].items.filter((item) => topIds.includes(item.productId))
    };
    // Completa com a quantidade mais recente de cada produto frequente.
    synthetic.items = topIds.flatMap((id) => {
      for (const order of orders) {
        const item = order.items.find((candidate) => candidate.productId === id);
        if (item) return [item];
      }
      return [];
    });
    return addOrderItemsToCart(user, synthetic);
  });

  app.post("/orders", async (request, reply) => {
    if (!requireAuth(request, reply)) return;
    const user = request.authUser!;
    if (user.role !== "RESELLER" || !user.resellerId) {
      return reply.code(403).send({ error: "Apenas revendedor pode enviar pedido" });
    }
    const parsed = checkoutSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "Revise pagamento e entrega" });
    const cart = await pricedCart(user);
    if (!cart.items.length) return reply.code(400).send({ error: "Carrinho vazio" });
    const totals = calculateOrderTotals(
      cart.items.map((item) => ({
        category: item.category, quantity: item.quantity,
        baseUnitPriceCents: item.basePriceCents, unitPriceCents: item.unitPriceCents
      })),
      parsed.data.paymentMethod,
      parsed.data.deliveryMethod
    );
    if (totals.merchandiseCents < cart.minimumOrderCents) {
      return reply.code(400).send({
        error: `Pedido mínimo de R$ ${(cart.minimumOrderCents / 100).toFixed(2).replace(".", ",")}`
      });
    }
    const delivery = deliveryOptions.find((option) => option.id === parsed.data.deliveryMethod)!;
    const deliveryAddress = parsed.data.deliveryMethod === "PICKUP"
      ? "Retirada no centro de distribuição fictício"
      : parsed.data.deliveryAddress || cart.reseller.address;
    const order: Order = {
      id: randomUUID(),
      code: await store.nextOrderCode(),
      resellerId: user.resellerId,
      status: "SENT",
      contactName: user.contactName ?? "Responsável pelo pedido",
      contactPhone: user.contactPhone ?? "",
      items: cart.items.map((item) => ({
        productId: item.productId, sku: item.sku, name: item.name,
        category: item.category, quantity: item.quantity,
        baseUnitPriceCents: item.basePriceCents,
        unitPriceCents: item.unitPriceCents, totalCents: item.totalCents
      })),
      tableTotalCents: totals.tableTotalCents,
      subtotalCents: totals.subtotalCents,
      discountCents: totals.discountCents,
      freightCents: totals.freightCents,
      totalCents: totals.totalCents,
      paymentMethod: parsed.data.paymentMethod,
      paymentLabel: totals.payment.label,
      paymentDiscountPercent: totals.payment.discountPercent,
      deliveryMethod: parsed.data.deliveryMethod,
      deliveryLabel: delivery.label,
      paymentTermDays: totals.payment.termDays,
      deliveryAddress,
      note: parsed.data.note,
      createdAt: new Date().toISOString()
    };
    await store.createOrder(order);
    await store.clearCart(user.id);
    return reply.code(201).send(order);
  });

  app.get("/orders", async (request, reply) => {
    if (!requireAuth(request, reply)) return;
    const user = request.authUser!;
    return store.listOrders(user.role === "ADMIN" ? undefined : user.resellerId ?? undefined);
  });

  app.get("/orders/:id", async (request, reply) => {
    if (!requireAuth(request, reply)) return;
    const { id } = request.params as { id: string };
    const order = await store.getOrder(id);
    if (!order) return reply.code(404).send({ error: "Pedido não encontrado" });
    const user = request.authUser!;
    if (user.role !== "ADMIN" && order.resellerId !== user.resellerId) {
      return reply.code(403).send({ error: "Sem acesso a este pedido" });
    }
    return order;
  });

  app.get("/admin/orders", async (request, reply) => {
    if (!requireAuth(request, reply)) return;
    if (request.authUser!.role !== "ADMIN") {
      return reply.code(403).send({ error: "Apenas administrador" });
    }
    const orders = await store.listOrders();
    const enriched = [];
    for (const order of orders) {
      const reseller = await store.getReseller(order.resellerId);
      enriched.push({ ...order, resellerName: reseller?.companyName ?? "Revendedor" });
    }
    return enriched;
  });

  app.patch("/admin/orders/:id/status", async (request, reply) => {
    if (!requireAuth(request, reply)) return;
    if (request.authUser!.role !== "ADMIN") {
      return reply.code(403).send({ error: "Apenas administrador" });
    }
    const parsed = statusSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "Status inválido" });
    const { id } = request.params as { id: string };
    const order = await store.getOrder(id);
    if (!order) return reply.code(404).send({ error: "Pedido não encontrado" });
    const next = parsed.data.status as OrderStatus;
    if (!canTransition(order.status, next)) {
      return reply.code(400).send({
        error: `Transição inválida: ${order.status} para ${next}`
      });
    }
    return store.updateOrderStatus(id, next);
  });

  return app;
}
