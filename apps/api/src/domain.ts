export type Role = "RESELLER" | "ADMIN";
export type OrderStatus =
  | "SENT" | "APPROVED" | "SEPARATING" | "INVOICED"
  | "SHIPPED" | "DELIVERED" | "CANCELLED";
export type PaymentMethod = "PIX" | "BOLETO_30" | "BOLETO_30_60" | "BOLETO_30_60_90";
export type DeliveryMethod = "PICKUP" | "POST" | "CARRIER" | "OWN_FLEET";

export interface PriceTable { id: string; name: string; discountPercent: number }
export interface Reseller {
  id: string; cnpj: string; companyName: string; city: string; state: string;
  address: string; consultantName: string;
  priceTableId: string; paymentTermDays: number; minimumOrderCents: number; active: boolean;
}
export interface User {
  id: string; cnpj: string; passwordHash: string; role: Role; resellerId: string | null;
}
export interface Product {
  id: string; sku: string; name: string; category: string; description: string;
  badge?: string; basePriceCents: number; stock: number; minimumQuantity: number; active: boolean;
}
export interface CartItem { productId: string; quantity: number }
export interface OrderItem {
  productId: string; sku: string; name: string; category: string; quantity: number;
  baseUnitPriceCents: number; unitPriceCents: number; totalCents: number;
}
export interface Order {
  id: string; code: string; resellerId: string; status: OrderStatus;
  contactName: string; contactPhone: string;
  items: OrderItem[];
  tableTotalCents: number; subtotalCents: number; discountCents: number;
  freightCents: number; totalCents: number;
  paymentMethod: PaymentMethod; paymentLabel: string; paymentDiscountPercent: number;
  deliveryMethod: DeliveryMethod; deliveryLabel: string;
  paymentTermDays: number; deliveryAddress: string; note: string; createdAt: string;
}

export interface PaymentOption {
  id: PaymentMethod; label: string; description: string; discountPercent: number; termDays: number;
}
export interface DeliveryOption {
  id: DeliveryMethod; label: string; description: string;
}

/** Percentuais fictícios próprios deste projeto de demonstração. */
export const paymentOptions: PaymentOption[] = [
  { id: "PIX", label: "À vista no Pix", description: "Pagamento imediato após a confirmação", discountPercent: 8, termDays: 0 },
  { id: "BOLETO_30", label: "Boleto 30 dias", description: "Uma parcela com vencimento em 30 dias", discountPercent: 5, termDays: 30 },
  { id: "BOLETO_30_60", label: "Boleto 30/60 dias", description: "Duas parcelas mensais", discountPercent: 3, termDays: 60 },
  { id: "BOLETO_30_60_90", label: "Boleto 30/60/90 dias", description: "Três parcelas mensais", discountPercent: 1, termDays: 90 }
];

export const deliveryOptions: DeliveryOption[] = [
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

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return transitions[from].includes(to);
}

export function quantityDiscountPercent(quantity: number): number {
  if (quantity >= 25) return 5;
  if (quantity >= 10) return 3;
  return 0;
}

/**
 * Preço final sempre calculado no servidor.
 * Ordem documentada: preço de tabela -> desconto da tabela do revendedor
 * -> desconto por faixa de quantidade. Valores em centavos.
 */
export function calculateUnitPriceCents(
  product: Product, table: PriceTable, quantity: number
): number {
  const afterTable = product.basePriceCents * (1 - table.discountPercent / 100);
  const afterQuantity = afterTable * (1 - quantityDiscountPercent(quantity) / 100);
  return Math.round(afterQuantity);
}

export function calculateFreightCents(
  deliveryMethod: DeliveryMethod, merchandiseCents: number
): number {
  if (merchandiseCents <= 0) return 0;
  switch (deliveryMethod) {
    case "PICKUP": return 0;
    case "CARRIER": return 0; // a combinar, não entra no total confirmado no portal
    case "POST": return merchandiseCents >= 120_000 ? 0 : 3_490;
    case "OWN_FLEET": return merchandiseCents >= 80_000 ? 0 : 1_990;
  }
}

export interface TotalsInputItem {
  category: string; quantity: number; baseUnitPriceCents: number; unitPriceCents: number;
}

export function calculateOrderTotals(
  items: TotalsInputItem[], paymentMethod: PaymentMethod, deliveryMethod: DeliveryMethod
) {
  const payment = paymentOptions.find((option) => option.id === paymentMethod);
  if (!payment) throw new Error("Condição de pagamento inválida");
  const tableTotalCents = items.reduce(
    (sum, item) => sum + item.baseUnitPriceCents * item.quantity, 0
  );
  const subtotalCents = items.reduce(
    (sum, item) => sum + item.unitPriceCents * item.quantity, 0
  );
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

export function groupItemsByCategory<T extends { category: string; totalCents: number }>(items: T[]) {
  const groups = new Map<string, { category: string; items: T[]; subtotalCents: number }>();
  for (const item of items) {
    const group = groups.get(item.category) ?? { category: item.category, items: [], subtotalCents: 0 };
    group.items.push(item);
    group.subtotalCents += item.totalCents;
    groups.set(item.category, group);
  }
  return [...groups.values()];
}

export function normalizeCnpj(value: string): string {
  return value.replace(/\D/g, "");
}

export function normalizePhone(value: string): string {
  return value.replace(/\D/g, "");
}
