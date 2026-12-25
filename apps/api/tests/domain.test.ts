import { describe, expect, it } from "vitest";
import {
  calculateFreightCents, calculateOrderTotals, calculateUnitPriceCents,
  canTransition, groupItemsByCategory, type PriceTable, type Product
} from "../src/domain.js";

const product: Product = {
  id: "p1", sku: "RL-1", name: "Produto fictício", category: "Teste",
  description: "Item de demonstração",
  basePriceCents: 10_000, stock: 100, minimumQuantity: 1, active: true
};
const table: PriceTable = { id: "t1", name: "Parceiro", discountPercent: 18 };

describe("preço por revendedor", () => {
  it("aplica desconto da tabela", () => {
    expect(calculateUnitPriceCents(product, table, 1)).toBe(8_200);
  });
  it("aplica faixa de quantidade depois da tabela", () => {
    expect(calculateUnitPriceCents(product, table, 10)).toBe(7_954);
    expect(calculateUnitPriceCents(product, table, 25)).toBe(7_790);
  });
});

describe("desconto por condição de pagamento", () => {
  const items = [{
    category: "Casa", quantity: 10,
    baseUnitPriceCents: 10_000, unitPriceCents: 8_200
  }];

  it("Pix tem o maior desconto fictício e boleto longo o menor", () => {
    const pix = calculateOrderTotals(items, "PIX", "PICKUP");
    const boleto30 = calculateOrderTotals(items, "BOLETO_30", "PICKUP");
    const boleto90 = calculateOrderTotals(items, "BOLETO_30_60_90", "PICKUP");

    expect(pix.tableTotalCents).toBe(100_000);
    expect(pix.subtotalCents).toBe(82_000);
    expect(pix.paymentDiscountCents).toBe(6_560);
    expect(pix.totalCents).toBe(75_440);
    expect(pix.discountCents).toBe(24_560);
    expect(boleto30.totalCents).toBe(77_900);
    expect(boleto90.totalCents).toBe(81_180);
    expect(pix.totalCents).toBeLessThan(boleto30.totalCents);
    expect(boleto30.totalCents).toBeLessThan(boleto90.totalCents);
  });

  it("soma frete da entrega escolhida ao total", () => {
    const post = calculateOrderTotals(items, "PIX", "POST");
    const ownFleet = calculateOrderTotals(items, "PIX", "OWN_FLEET");
    const carrier = calculateOrderTotals(items, "PIX", "CARRIER");

    expect(post.freightCents).toBe(3_490);
    expect(post.totalCents).toBe(78_930);
    expect(ownFleet.freightCents).toBe(1_990);
    expect(carrier.freightCents).toBe(0);
  });
});

describe("frete por método de entrega", () => {
  it("retirada e transportadora a combinar não entram no total", () => {
    expect(calculateFreightCents("PICKUP", 10_000)).toBe(0);
    expect(calculateFreightCents("CARRIER", 10_000)).toBe(0);
  });
  it("correios e entrega própria têm limites próprios de frete grátis", () => {
    expect(calculateFreightCents("POST", 119_999)).toBe(3_490);
    expect(calculateFreightCents("POST", 120_000)).toBe(0);
    expect(calculateFreightCents("OWN_FLEET", 79_999)).toBe(1_990);
    expect(calculateFreightCents("OWN_FLEET", 80_000)).toBe(0);
  });
});

describe("agrupamento do pedido", () => {
  it("agrupa itens e subtotal por categoria", () => {
    const groups = groupItemsByCategory([
      { category: "Casa", totalCents: 1_000 },
      { category: "Escritório", totalCents: 2_500 },
      { category: "Casa", totalCents: 500 }
    ]);
    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({ category: "Casa", subtotalCents: 1_500 });
    expect(groups[1]).toMatchObject({ category: "Escritório", subtotalCents: 2_500 });
  });
});

describe("máquina de estados do pedido", () => {
  it("permite fluxo válido", () => {
    expect(canTransition("SENT", "APPROVED")).toBe(true);
    expect(canTransition("APPROVED", "SEPARATING")).toBe(true);
    expect(canTransition("SHIPPED", "DELIVERED")).toBe(true);
  });
  it("bloqueia salto e pedido finalizado", () => {
    expect(canTransition("SENT", "DELIVERED")).toBe(false);
    expect(canTransition("DELIVERED", "CANCELLED")).toBe(false);
    expect(canTransition("CANCELLED", "APPROVED")).toBe(false);
  });
});
