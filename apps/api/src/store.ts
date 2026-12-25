import type {
  CartItem, Order, OrderStatus, PriceTable, Product, Reseller, User
} from "./domain.js";
import { orders, priceTables, products, resellers, users } from "./seedData.js";

export interface Store {
  findUserByCnpj(cnpj: string): Promise<User | null>;
  findResellerByCnpj(cnpj: string): Promise<Reseller | null>;
  getReseller(id: string): Promise<Reseller | null>;
  getPriceTable(id: string): Promise<PriceTable | null>;
  listProducts(): Promise<Product[]>;
  getProduct(id: string): Promise<Product | null>;
  getCart(userId: string): Promise<CartItem[]>;
  setCartItem(userId: string, productId: string, quantity: number): Promise<void>;
  clearCart(userId: string): Promise<void>;
  createOrder(order: Order): Promise<Order>;
  listOrders(resellerId?: string): Promise<Order[]>;
  getOrder(id: string): Promise<Order | null>;
  updateOrderStatus(id: string, status: OrderStatus): Promise<Order | null>;
  nextOrderCode(): Promise<string>;
}

/** Modo demo sem banco: mesmo contrato da implementação Prisma. */
export class InMemoryStore implements Store {
  private carts = new Map<string, Map<string, number>>();
  private orderList: Order[] = structuredClone(orders);
  private sequence = orders.length + 1;

  async findUserByCnpj(cnpj: string) {
    return users.find((user) => user.cnpj === cnpj) ?? null;
  }
  async findResellerByCnpj(cnpj: string) {
    return resellers.find((reseller) => reseller.cnpj === cnpj && reseller.active) ?? null;
  }
  async getReseller(id: string) {
    return resellers.find((reseller) => reseller.id === id) ?? null;
  }
  async getPriceTable(id: string) {
    return priceTables.find((table) => table.id === id) ?? null;
  }
  async listProducts() { return products.filter((product) => product.active); }
  async getProduct(id: string) {
    return products.find((product) => product.id === id) ?? null;
  }
  async getCart(userId: string) {
    const cart = this.carts.get(userId) ?? new Map();
    return [...cart.entries()].map(([productId, quantity]) => ({ productId, quantity }));
  }
  async setCartItem(userId: string, productId: string, quantity: number) {
    const cart = this.carts.get(userId) ?? new Map<string, number>();
    if (quantity <= 0) cart.delete(productId);
    else cart.set(productId, quantity);
    this.carts.set(userId, cart);
  }
  async clearCart(userId: string) { this.carts.delete(userId); }
  async createOrder(order: Order) {
    this.orderList.unshift(structuredClone(order));
    return order;
  }
  async listOrders(resellerId?: string) {
    return this.orderList.filter((order) => !resellerId || order.resellerId === resellerId);
  }
  async getOrder(id: string) {
    return this.orderList.find((order) => order.id === id) ?? null;
  }
  async updateOrderStatus(id: string, status: OrderStatus) {
    const order = this.orderList.find((item) => item.id === id);
    if (!order) return null;
    order.status = status;
    return order;
  }
  async nextOrderCode() {
    const code = `PED-${String(this.sequence).padStart(4, "0")}`;
    this.sequence += 1;
    return code;
  }
}
