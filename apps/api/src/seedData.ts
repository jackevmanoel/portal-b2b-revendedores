import bcrypt from "bcryptjs";
import {
  calculateOrderTotals, calculateUnitPriceCents,
  type Order, type PriceTable, type Product, type Reseller, type User
} from "./domain.js";

// Marca, empresas, produtos, preços e pessoas abaixo são fictícios,
// criados apenas para esta demonstração de portfólio.
export const brand = {
  name: "Rota Livre",
  descriptor: "Distribuidora fictícia para demonstração",
  launch: {
    eyebrow: "Lançamento fictício",
    title: "Linha Prisma para organização do dia a dia",
    description: "Novos itens de casa e escritório já disponíveis para revendedores da demonstração.",
    productId: "product-1"
  }
};

export const announcements = [
  {
    id: "announcement-1",
    title: "Janela de pedidos da semana",
    body: "Pedidos fictícios confirmados até quinta entram na rota de separação da sexta-feira.",
    tag: "Operação"
  },
  {
    id: "announcement-2",
    title: "Catálogo de demonstração atualizado",
    body: "Novas categorias e itens foram incluídos apenas para validar busca, filtros e agrupamento.",
    tag: "Catálogo"
  },
  {
    id: "announcement-3",
    title: "Condições comerciais simuladas",
    body: "Pix e boletos exibem descontos fictícios calculados no servidor para fins de portfólio.",
    tag: "Comercial"
  }
];

export const supportMaterials = [
  { id: "material-1", title: "Guia rápido do revendedor", description: "Como montar o pedido, revisar condições e acompanhar o status.", format: "PDF fictício" },
  { id: "material-2", title: "Argumentos de venda por categoria", description: "Roteiro de apoio criado somente para a demonstração.", format: "Apresentação fictícia" },
  { id: "material-3", title: "Fotos e descrições do catálogo", description: "Pacote simulado de mídia para lojas parceiras.", format: "Arquivo fictício" }
];

export const documents = [
  { id: "doc-1", title: "Política comercial da demonstração", description: "Regras fictícias de pedido mínimo, pagamento e entrega.", updatedAt: "2026-12-01" },
  { id: "doc-2", title: "Manual de trocas e avarias", description: "Fluxo simulado para registrar divergências no recebimento.", updatedAt: "2026-11-18" },
  { id: "doc-3", title: "Termos do portal fictício", description: "Texto de exemplo, sem validade comercial ou jurídica.", updatedAt: "2026-11-02" }
];

export const priceTables: PriceTable[] = [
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

export const resellers: Reseller[] = cities.map(([city, state], index) => ({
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

/** Somente o admin usa senha. O revendedor demo entra por CNPJ, responsável e telefone. */
export const users: User[] = [
  {
    id: "user-admin", cnpj: "22222222000122",
    passwordHash: bcrypt.hashSync("admin1234", 10),
    role: "ADMIN", resellerId: null
  }
];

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

export const products: Product[] = Array.from({ length: 40 }, (_, index) => {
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

function seededOrder(
  id: string, resellerIndex: number, status: Order["status"],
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

export const orders: Order[] = [
  seededOrder("order-1", 0, "SENT", [[0, 12], [3, 6]], 1),
  seededOrder("order-2", 1, "APPROVED", [[3, 8]], 2),
  seededOrder("order-3", 2, "SEPARATING", [[6, 5]], 3),
  seededOrder("order-4", 3, "INVOICED", [[9, 10]], 4),
  seededOrder("order-5", 4, "SHIPPED", [[1, 20]], 5),
  seededOrder("order-6", 5, "DELIVERED", [[4, 15]], 8),
  seededOrder("order-7", 0, "DELIVERED", [[7, 6], [0, 10], [12, 8]], 12)
];
