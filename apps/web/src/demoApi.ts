/**
 * Camada de dados da demo online (GitHub Pages).
 *
 * A demo pública é estática: não há servidor nem banco. Este módulo
 * reproduz, no navegador, o mesmo contrato da API Fastify e as mesmas
 * regras de domínio de `apps/api/src/domain.ts` (preço por tabela e
 * quantidade, desconto por pagamento, frete, pedido mínimo, agrupamento
 * por categoria e máquina de estados), com os mesmos dados fictícios do
 * seed. Carrinho e pedidos ficam no localStorage do visitante.
 *
 * Rodando localmente sem VITE_DEMO_MODE=true, o front continua falando
 * com a API real em http://localhost:3333.
 */

type Role = "RESELLER" | "ADMIN";
type OrderStatus =
  | "SENT" | "APPROVED" | "SEPARATING" | "INVOICED"
  | "SHIPPED" | "DELIVERED" | "CANCELLED";
type PaymentMethod = "PIX" | "BOLETO_30" | "BOLETO_30_60" | "BOLETO_30_60_90";
type DeliveryMethod = "PICKUP" | "POST" | "CARRIER" | "OWN_FLEET";

interface PriceTable { id: string; name: string; discountPercent: number }
interface Reseller {
  id: string; cnpj: string; companyName: string; city: string; state: string;
  address: string; consultantName: string;
  priceTableId: string; paymentTermDays: number; minimumOrderCents: number; active: boolean;
}
interface Product {
  id: string; sku: string; name: string; category: string; description: string;
  badge?: string; basePriceCents: number; stock: number; minimumQuantity: number; active: boolean;
}
interface OrderItem {
  productId: string; sku: string; name: string; category: string; quantity: number;
  baseUnitPriceCents: number; unitPriceCents: number; totalCents: number;
}
interface Order {
  id: string; code: string; resellerId: string; status: OrderStatus;
  contactName: string; contactPhone: string;
  items: OrderItem[];
  tableTotalCents: number; subtotalCents: number; discountCents: number;
  freightCents: number; totalCents: number;
  paymentMethod: PaymentMethod; paymentLabel: string; paymentDiscountPercent: number;
  deliveryMethod: DeliveryMethod; deliveryLabel: string;
  paymentTermDays: number; deliveryAddress: string; note: string; createdAt: string;
}
interface AuthUser {
  id: string; cnpj: string; role: Role; resellerId: string | null;
  contactName?: string; contactPhone?: string;
}
export interface DemoSession {
  token: string;
  user: AuthUser;
  reseller: unknown;
  brand: typeof brand;
}

// Marca, empresas, produtos, preços e pessoas fictícios (mesmo seed da API).
const brand = {
  name: "Rota Livre",
  descriptor: "Distribuidora fictícia para demonstração",
  launch: {
    eyebrow: "Lançamento fictício",
    title: "Linha Prisma para organização do dia a dia",
    description: "Novos itens de casa e escritório já disponíveis para revendedores da demonstração.",
    productId: "product-1"
  }
};

const announcements = [
  { id: "announcement-1", title: "Janela de pedidos da semana", body: "Pedidos fictícios confirmados até quinta entram na rota de separação da sexta-feira.", tag: "Operação" },
  { id: "announcement-2", title: "Catálogo de demonstração atualizado", body: "Novas categorias e itens foram incluídos apenas para validar busca, filtros e agrupamento.", tag: "Catálogo" },
  { id: "announcement-3", title: "Condições comerciais simuladas", body: "Pix e boletos exibem descontos fictícios para fins de portfólio.", tag: "Comercial" }
];

const supportMaterials = [
  { id: "material-1", title: "Guia rápido do revendedor", description: "Como montar o pedido, revisar condições e acompanhar o status.", format: "PDF fictício" },
  { id: "material-2", title: "Argumentos de venda por categoria", description: "Roteiro de apoio criado somente para a demonstração.", format: "Apresentação fictícia" },
  { id: "material-3", title: "Fotos e descrições do catálogo", description: "Pacote simulado de mídia para lojas parceiras.", format: "Arquivo fictício" }
];

const documents = [
  { id: "doc-1", title: "Política comercial da demonstração", description: "Regras fictícias de pedido mínimo, pagamento e entrega.", updatedAt: "2026-12-01" },
  { id: "doc-2", title: "Manual de trocas e avarias", description: "Fluxo simulado para registrar divergências no recebimento.", updatedAt: "2026-11-18" },
  { id: "doc-3", title: "Termos do portal fictício", description: "Texto de exemplo, sem validade comercial ou jurídica.", updatedAt: "2026-11-02" }
];

const priceTables: PriceTable[] = [
  { id: "table-standard", name: "Padrão", discountPercent: 10 },
  { id: "table-partner", name: "Parceiro", discountPercent: 18 },
  { id: "table-strategic", name: "Estratégico", discountPercent: 25 }
];

const cities: Array<[string, string]> = [
  ["São Paulo", "SP"], ["Campinas", "SP"], ["Santos", "SP"], ["Osasco", "SP"],
  ["Guarulhos", "SP"], ["Curitiba", "PR"], ["Belo Horizonte", "MG"], ["Goiânia", "GO"],
  ["Salvador", "BA"], ["Recife", "PE"], ["Fortaleza", "CE"], ["Porto Alegre", "RS"]
];
const consultants = ["Marina Alves", "Rafael Costa", "Beatriz Lima", "Tiago Rocha"];

const resellers: Reseller[] = cities.map(([city, state], index) => ({
  id: `reseller-${index + 1}`,
  cnpj: index === 0 ? "11111111000111" : String(index + 1).repeat(14).slice(0, 14),
  companyName: `Comércio Horizonte ${String(index + 1).padStart(2, "0")} LTDA`,
  city,
  state,
  address: `Avenida das Amostras, ${120 + index * 10} - ${city}/${state}`,
  consultantName: consultants[index % consultants.length],
  priceTableId: priceTables[index % priceTables.length].id,
  paymentTermDays: [15, 30, 45][index % 3],
  minimumOrderCents: 30_000,
  active: true
}));

const catalog: Array<[string, string, number, string]> = [
  ["Organizador Prisma empilhável", "Casa e organização", 7290, "Módulos encaixáveis para prateleiras e bancadas."],
  ["Garrafa térmica Horizonte 750 ml", "Casa e organização", 5890, "Parede dupla e tampa com vedação para uso diário."],
  ["Caixa translúcida 20 L", "Casa e organização", 4790, "Tampa com travas e espaço para etiqueta."],
  ["Suporte dobrável para notebook", "Escritório", 10490, "Altura ajustável e estrutura leve para transporte."],
  ["Caderno pautado capa dura", "Escritório", 3190, "Folhas pautadas e marcador de página."],
  ["Kit de canetas coloridas com 12", "Escritório", 2690, "Ponta média para escrita e marcação."],
  ["Mochila urbana impermeável", "Acessórios", 16490, "Compartimento acolchoado e bolsos internos."],
  ["Necessaire de viagem", "Acessórios", 4190, "Divisórias internas e tecido de fácil limpeza."],
  ["Guarda-chuva compacto", "Acessórios", 5290, "Abertura manual e capa de transporte."],
  ["Luminária de mesa articulada", "Iluminação", 9290, "Braço ajustável e luz branca neutra."],
  ["Fita LED flexível 5 metros", "Iluminação", 6990, "Recortável, com fonte de alimentação inclusa."],
  ["Abajur de leitura", "Iluminação", 12490, "Cúpula orientável para mesa de cabeceira."],
  ["Conjunto de potes herméticos", "Cozinha", 8490, "Tampas com vedação para despensa e geladeira."],
  ["Tábua de corte reutilizável", "Cozinha", 3890, "Superfície texturizada e alça para pendurar."],
  ["Jarra medidora graduada", "Cozinha", 2490, "Escala visível para receitas e preparo."],
  ["Toalha de microfibra multiuso", "Bem-estar", 1990, "Secagem rápida para treino e viagem."],
  ["Kit de faixas elásticas", "Bem-estar", 4490, "Três intensidades para exercícios em casa."],
  ["Almofada cervical de viagem", "Bem-estar", 5490, "Espuma moldável e capa removível."]
];

const products: Product[] = Array.from({ length: 40 }, (_, index) => {
  const [name, category, price, description] = catalog[index % catalog.length];
  const variation = Math.floor(index / catalog.length) + 1;
  return {
    id: `product-${index + 1}`,
    sku: `RL-${String(index + 1).padStart(4, "0")}`,
    name: variation > 1 ? `${name} · edição ${variation}` : name,
    category,
    description,
    badge: index < 4 ? "Novo" : undefined,
    basePriceCents: price + (variation - 1) * 700,
    stock: 24 + ((index * 17) % 170),
    minimumQuantity: index % 5 === 0 ? 5 : 1,
    active: true
  };
});

// Regras de domínio — espelho de apps/api/src/domain.ts.
const paymentOptions: Array<{
  id: PaymentMethod; label: string; description: string; discountPercent: number; termDays: number;
}> = [
  { id: "PIX", label: "À vista no Pix", description: "Pagamento imediato após a confirmação", discountPercent: 8, termDays: 0 },
  { id: "BOLETO_30", label: "Boleto 30 dias", description: "Uma parcela com vencimento em 30 dias", discountPercent: 5, termDays: 30 },
  { id: "BOLETO_30_60", label: "Boleto 30/60 dias", description: "Duas parcelas mensais", discountPercent: 3, termDays: 60 },
  { id: "BOLETO_30_60_90", label: "Boleto 30/60/90 dias", description: "Três parcelas mensais", discountPercent: 1, termDays: 90 }
];

const deliveryOptions: Array<{ id: DeliveryMethod; label: string; description: string }> = [
  { id: "PICKUP", label: "Retirada no centro de distribuição", description: "Retire após a liberação do pedido" },
  { id: "POST", label: "Correios", description: "Envio postal com rastreio" },
  { id: "CARRIER", label: "Transportadora", description: "Frete calculado e confirmado pela equipe" },
  { id: "OWN_FLEET", label: "Entrega própria", description: "Rota programada da distribuidora fictícia" }
];

const transitions: Record<OrderStatus, OrderStatus[]> = {
  SENT: ["APPROVED", "CANCELLED"],
  APPROVED: ["SEPARATING", "CANCELLED"],
  SEPARATING: ["INVOICED"],
  INVOICED: ["SHIPPED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: []
};

function quantityDiscountPercent(quantity: number): number {
  if (quantity >= 25) return 5;
  if (quantity >= 10) return 3;
  return 0;
}

function calculateUnitPriceCents(product: Product, table: PriceTable, quantity: number): number {
  const afterTable = product.basePriceCents * (1 - table.discountPercent / 100);
  const afterQuantity = afterTable * (1 - quantityDiscountPercent(quantity) / 100);
  return Math.round(afterQuantity);
}

function calculateFreightCents(deliveryMethod: DeliveryMethod, merchandiseCents: number): number {
  if (merchandiseCents <= 0) return 0;
  switch (deliveryMethod) {
    case "PICKUP": return 0;
    case "CARRIER": return 0;
    case "POST": return merchandiseCents >= 120_000 ? 0 : 3_490;
    case "OWN_FLEET": return merchandiseCents >= 80_000 ? 0 : 1_990;
  }
}

interface TotalsInputItem {
  category: string; quantity: number; baseUnitPriceCents: number; unitPriceCents: number;
}

function calculateOrderTotals(
  items: TotalsInputItem[], paymentMethod: PaymentMethod, deliveryMethod: DeliveryMethod
) {
  const payment = paymentOptions.find((option) => option.id === paymentMethod);
  if (!payment) throw new Error("Condição de pagamento inválida");
  const tableTotalCents = items.reduce((sum, item) => sum + item.baseUnitPriceCents * item.quantity, 0);
  const subtotalCents = items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
  const paymentDiscountCents = Math.round(subtotalCents * payment.discountPercent / 100);
  const merchandiseCents = subtotalCents - paymentDiscountCents;
  const freightCents = calculateFreightCents(deliveryMethod, merchandiseCents);
  return {
    tableTotalCents,
    subtotalCents,
    paymentDiscountCents,
    discountCents: tableTotalCents - merchandiseCents,
    merchandiseCents,
    freightCents,
    totalCents: merchandiseCents + freightCents,
    payment
  };
}

function groupItemsByCategory<T extends { category: string; totalCents: number }>(items: T[]) {
  const groups = new Map<string, { category: string; items: T[]; subtotalCents: number }>();
  for (const item of items) {
    const group = groups.get(item.category) ?? { category: item.category, items: [], subtotalCents: 0 };
    group.items.push(item);
    group.subtotalCents += item.totalCents;
    groups.set(item.category, group);
  }
  return [...groups.values()];
}

function normalizeDigits(value: string): string {
  return value.replace(/\D/g, "");
}

function seededOrder(
  id: string, resellerIndex: number, status: OrderStatus,
  lines: Array<[number, number]>, daysAgo: number
): Order {
  const reseller = resellers[resellerIndex];
  const table = priceTables.find((item) => item.id === reseller.priceTableId)!;
  const items = lines.map(([productIndex, quantity]) => {
    const product = products[productIndex];
    const unitPriceCents = calculateUnitPriceCents(product, table, quantity);
    return {
      productId: product.id, sku: product.sku, name: product.name,
      category: product.category, quantity,
      baseUnitPriceCents: product.basePriceCents,
      unitPriceCents, totalCents: unitPriceCents * quantity
    };
  });
  const totals = calculateOrderTotals(items, "PIX", "OWN_FLEET");
  return {
    id,
    code: `PED-${id.replace("order-", "").padStart(4, "0")}`,
    resellerId: reseller.id,
    status,
    contactName: "Responsável fictício",
    contactPhone: "11999990000",
    items,
    tableTotalCents: totals.tableTotalCents,
    subtotalCents: totals.subtotalCents,
    discountCents: totals.discountCents,
    freightCents: totals.freightCents,
    totalCents: totals.totalCents,
    paymentMethod: "PIX",
    paymentLabel: totals.payment.label,
    paymentDiscountPercent: totals.payment.discountPercent,
    deliveryMethod: "OWN_FLEET",
    deliveryLabel: "Entrega própria",
    paymentTermDays: totals.payment.termDays,
    deliveryAddress: reseller.address,
    note: "Pedido fictício de demonstração",
    createdAt: new Date(Date.now() - daysAgo * 86_400_000).toISOString()
  };
}

function seedOrders(): Order[] {
  return [
    seededOrder("order-1", 0, "SENT", [[0, 12], [3, 6]], 1),
    seededOrder("order-2", 1, "APPROVED", [[3, 8]], 2),
    seededOrder("order-3", 2, "SEPARATING", [[6, 5]], 3),
    seededOrder("order-4", 3, "INVOICED", [[9, 10]], 4),
    seededOrder("order-5", 4, "SHIPPED", [[1, 20]], 5),
    seededOrder("order-6", 5, "DELIVERED", [[4, 15]], 8),
    seededOrder("order-7", 0, "DELIVERED", [[7, 6], [0, 10], [12, 8]], 12)
  ];
}

// Estado persistido no navegador do visitante.
interface DemoState {
  carts: Record<string, Record<string, number>>;
  orders: Order[];
  sequence: number;
}

const STATE_KEY = "rota-livre-demo-state-v1";

function loadState(): DemoState {
  try {
    const saved = localStorage.getItem(STATE_KEY);
    if (saved) return JSON.parse(saved) as DemoState;
  } catch { /* estado novo abaixo */ }
  const orders = seedOrders();
  return { carts: {}, orders, sequence: orders.length + 1 };
}

function saveState(state: DemoState) {
  try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch { /* demo segue em memória */ }
}

function pricedCart(state: DemoState, user: AuthUser) {
  if (!user.resellerId) throw new Error("Usuário sem revendedor vinculado");
  const reseller = resellers.find((item) => item.id === user.resellerId);
  if (!reseller) throw new Error("Revendedor não encontrado");
  const table = priceTables.find((item) => item.id === reseller.priceTableId);
  if (!table) throw new Error("Tabela de preço não encontrada");
  const cart = state.carts[user.id] ?? {};
  const items = Object.entries(cart).flatMap(([productId, quantity]) => {
    const product = products.find((item) => item.id === productId);
    if (!product) return [];
    const unitPriceCents = calculateUnitPriceCents(product, table, quantity);
    return [{
      productId: product.id, sku: product.sku, name: product.name,
      category: product.category, quantity,
      minimumQuantity: product.minimumQuantity, stock: product.stock,
      basePriceCents: product.basePriceCents, unitPriceCents,
      totalCents: unitPriceCents * quantity
    }];
  });
  const tableTotalCents = items.reduce((sum, item) => sum + item.basePriceCents * item.quantity, 0);
  const subtotalCents = items.reduce((sum, item) => sum + item.totalCents, 0);
  const totalsInput = items.map((item) => ({
    category: item.category, quantity: item.quantity,
    baseUnitPriceCents: item.basePriceCents, unitPriceCents: item.unitPriceCents
  }));
  const paymentQuotes = paymentOptions.map((option) => {
    const totals = calculateOrderTotals(totalsInput, option.id, "PICKUP");
    return { ...option, merchandiseCents: totals.merchandiseCents, discountCents: totals.discountCents };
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

function addOrderItemsToCart(state: DemoState, user: AuthUser, source: Order | undefined) {
  if (!source) return null;
  const cart = { ...(state.carts[user.id] ?? {}) };
  for (const item of source.items) {
    const product = products.find((candidate) => candidate.id === item.productId);
    if (!product || !product.active) continue;
    const desired = (cart[item.productId] ?? 0) + item.quantity;
    cart[item.productId] = Math.min(Math.max(desired, product.minimumQuantity), product.stock);
  }
  state.carts[user.id] = cart;
  saveState(state);
  return pricedCart(state, user);
}

function requireUser(session: DemoSession | null): AuthUser {
  if (!session) throw new Error("Não autenticado");
  return session.user;
}

/** Mesmo contrato de rotas da API, executado localmente na demo estática. */
export async function demoApi<T>(
  path: string, session: DemoSession | null, options: RequestInit = {}
): Promise<T> {
  const [pathname, queryString] = path.split("?");
  const query = new URLSearchParams(queryString ?? "");
  const method = (options.method ?? "GET").toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : {};
  const state = loadState();

  if (pathname === "/auth/reseller-lookup" && method === "GET") {
    const reseller = resellers.find(
      (item) => item.cnpj === normalizeDigits(query.get("cnpj") ?? "") && item.active
    );
    if (!reseller) throw new Error("CNPJ não encontrado nesta demonstração");
    return {
      companyName: reseller.companyName, city: reseller.city,
      state: reseller.state, consultantName: reseller.consultantName
    } as T;
  }

  if (pathname === "/auth/reseller-login" && method === "POST") {
    const phone = normalizeDigits(String(body.contactPhone ?? ""));
    if (!String(body.contactName ?? "").trim() || phone.length < 10 || phone.length > 11) {
      throw new Error("Informe CNPJ, responsável e telefone válido com DDD");
    }
    const reseller = resellers.find(
      (item) => item.cnpj === normalizeDigits(String(body.cnpj ?? "")) && item.active
    );
    if (!reseller) throw new Error("CNPJ não encontrado nesta demonstração");
    const user: AuthUser = {
      id: `reseller-session-${reseller.id}`, cnpj: reseller.cnpj,
      role: "RESELLER", resellerId: reseller.id,
      contactName: String(body.contactName).trim(), contactPhone: phone
    };
    return { token: "demo-token", user, reseller, brand } as T;
  }

  if (pathname === "/auth/admin-login" && method === "POST") {
    if (normalizeDigits(String(body.cnpj ?? "")) !== "22222222000122" || body.password !== "admin1234") {
      throw new Error("CNPJ ou senha inválidos");
    }
    const user: AuthUser = {
      id: "user-admin", cnpj: "22222222000122", role: "ADMIN", resellerId: null
    };
    return { token: "demo-token", user, reseller: null, brand } as T;
  }

  const user = requireUser(session);

  if (pathname === "/home" && method === "GET") {
    if (user.role !== "RESELLER" || !user.resellerId) {
      throw new Error("Home disponível apenas para revendedor");
    }
    const orders = state.orders.filter((order) => order.resellerId === user.resellerId);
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
    return { brand, categories, announcements, lastOrder: orders[0] ?? null, frequentProductIds } as T;
  }

  if (pathname === "/content" && method === "GET") {
    return { announcements, materials: supportMaterials, documents } as T;
  }

  if (pathname === "/products" && method === "GET") {
    let table: PriceTable | null = null;
    if (user.resellerId) {
      const reseller = resellers.find((item) => item.id === user.resellerId);
      if (reseller) table = priceTables.find((item) => item.id === reseller.priceTableId) ?? null;
    }
    const search = query.get("search")?.trim().toLowerCase();
    const category = query.get("category") ?? "";
    return products
      .filter((product) => product.active)
      .filter((product) =>
        (!search || [product.name, product.sku, product.category]
          .some((value) => value.toLowerCase().includes(search))) &&
        (!category || product.category === category))
      .map((product) => ({
        ...product,
        unitPriceCents: table
          ? calculateUnitPriceCents(product, table, product.minimumQuantity)
          : product.basePriceCents
      })) as T;
  }

  if (pathname === "/cart" && method === "GET") {
    if (user.role !== "RESELLER") throw new Error("Carrinho disponível apenas para revendedor");
    return pricedCart(state, user) as T;
  }

  if (pathname === "/cart/items" && method === "POST") {
    if (user.role !== "RESELLER") throw new Error("Apenas revendedor");
    const product = products.find((item) => item.id === body.productId);
    if (!product) throw new Error("Produto não encontrado");
    const quantity = Number(body.quantity);
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 999) {
      throw new Error("Dados inválidos");
    }
    if (quantity > 0 && quantity < product.minimumQuantity) {
      throw new Error(`Quantidade mínima deste produto: ${product.minimumQuantity}`);
    }
    if (quantity > product.stock) throw new Error("Quantidade acima do estoque disponível");
    const cart = { ...(state.carts[user.id] ?? {}) };
    if (quantity <= 0) delete cart[product.id];
    else cart[product.id] = quantity;
    state.carts[user.id] = cart;
    saveState(state);
    return pricedCart(state, user) as T;
  }

  if (pathname === "/cart/repeat-last" && method === "POST") {
    if (user.role !== "RESELLER" || !user.resellerId) throw new Error("Apenas revendedor");
    const orders = state.orders.filter((order) => order.resellerId === user.resellerId);
    const cart = addOrderItemsToCart(state, user, orders[0]);
    if (!cart) throw new Error("Nenhum pedido anterior encontrado");
    return cart as T;
  }

  if (pathname === "/cart/buy-again" && method === "POST") {
    if (user.role !== "RESELLER" || !user.resellerId) throw new Error("Apenas revendedor");
    const orders = state.orders.filter((order) => order.resellerId === user.resellerId);
    const frequency = new Map<string, number>();
    for (const order of orders) {
      for (const item of order.items) {
        frequency.set(item.productId, (frequency.get(item.productId) ?? 0) + item.quantity);
      }
    }
    const topIds = [...frequency.entries()]
      .sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id]) => id);
    if (!topIds.length) throw new Error("Nenhum produto comprado antes");
    const items = topIds.flatMap((id) => {
      for (const order of orders) {
        const item = order.items.find((candidate) => candidate.productId === id);
        if (item) return [item];
      }
      return [];
    });
    return addOrderItemsToCart(state, user, { ...orders[0], items }) as T;
  }

  if (pathname === "/orders" && method === "POST") {
    if (user.role !== "RESELLER" || !user.resellerId) {
      throw new Error("Apenas revendedor pode enviar pedido");
    }
    const cart = pricedCart(state, user);
    if (!cart.items.length) throw new Error("Carrinho vazio");
    const totals = calculateOrderTotals(
      cart.items.map((item) => ({
        category: item.category, quantity: item.quantity,
        baseUnitPriceCents: item.basePriceCents, unitPriceCents: item.unitPriceCents
      })),
      body.paymentMethod as PaymentMethod,
      body.deliveryMethod as DeliveryMethod
    );
    if (totals.merchandiseCents < cart.minimumOrderCents) {
      throw new Error(
        `Pedido mínimo de R$ ${(cart.minimumOrderCents / 100).toFixed(2).replace(".", ",")}`
      );
    }
    const delivery = deliveryOptions.find((option) => option.id === body.deliveryMethod);
    if (!delivery) throw new Error("Revise pagamento e entrega");
    const order: Order = {
      id: `order-demo-${Date.now()}`,
      code: `PED-${String(state.sequence).padStart(4, "0")}`,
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
      paymentMethod: body.paymentMethod as PaymentMethod,
      paymentLabel: totals.payment.label,
      paymentDiscountPercent: totals.payment.discountPercent,
      deliveryMethod: body.deliveryMethod as DeliveryMethod,
      deliveryLabel: delivery.label,
      paymentTermDays: totals.payment.termDays,
      deliveryAddress: body.deliveryMethod === "PICKUP"
        ? "Retirada no centro de distribuição fictício"
        : String(body.deliveryAddress || cart.reseller.address),
      note: String(body.note ?? ""),
      createdAt: new Date().toISOString()
    };
    state.sequence += 1;
    state.orders.unshift(order);
    delete state.carts[user.id];
    saveState(state);
    return order as T;
  }

  if (pathname === "/orders" && method === "GET") {
    return state.orders.filter(
      (order) => user.role === "ADMIN" || order.resellerId === user.resellerId
    ) as T;
  }

  if (pathname === "/admin/orders" && method === "GET") {
    if (user.role !== "ADMIN") throw new Error("Apenas administrador");
    return state.orders.map((order) => ({
      ...order,
      resellerName: resellers.find((item) => item.id === order.resellerId)?.companyName ?? "Revendedor"
    })) as T;
  }

  const statusMatch = pathname.match(/^\/admin\/orders\/(.+)\/status$/);
  if (statusMatch && method === "PATCH") {
    if (user.role !== "ADMIN") throw new Error("Apenas administrador");
    const order = state.orders.find((item) => item.id === statusMatch[1]);
    if (!order) throw new Error("Pedido não encontrado");
    const next = body.status as OrderStatus;
    if (!transitions[order.status].includes(next)) {
      throw new Error(`Transição inválida: ${order.status} para ${next}`);
    }
    order.status = next;
    saveState(state);
    return order as T;
  }

  throw new Error("Rota não disponível nesta demonstração");
}
