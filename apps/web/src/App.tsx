import { useCallback, useEffect, useMemo, useState } from "react";
import { demoApi } from "./demoApi";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3333";
/** Demo online estática (GitHub Pages): dados fictícios no navegador. */
const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true";

type Role = "RESELLER" | "ADMIN";
type View =
  | "home" | "catalog" | "checkout" | "orders" | "announcements"
  | "materials" | "documents" | "account" | "admin";
type OrderStatus =
  | "SENT" | "APPROVED" | "SEPARATING" | "INVOICED"
  | "SHIPPED" | "DELIVERED" | "CANCELLED";

interface Brand {
  name: string; descriptor: string;
  launch: { eyebrow: string; title: string; description: string; productId: string };
}
interface Reseller {
  id: string; cnpj: string; companyName: string; city: string; state: string;
  address: string; consultantName: string; minimumOrderCents: number;
}
interface Session {
  token: string;
  user: {
    id: string; cnpj: string; role: Role; resellerId: string | null;
    contactName?: string; contactPhone?: string;
  };
  reseller: Reseller | null;
  brand: Brand;
}
interface Product {
  id: string; sku: string; name: string; category: string; description: string;
  badge?: string; stock: number; minimumQuantity: number;
  basePriceCents: number; unitPriceCents: number;
}
interface CartItem {
  productId: string; sku: string; name: string; category: string; quantity: number;
  minimumQuantity: number; stock: number; basePriceCents: number;
  unitPriceCents: number; totalCents: number;
}
interface PaymentQuote {
  id: string; label: string; description: string; discountPercent: number;
  merchandiseCents: number; discountCents: number;
}
interface DeliveryQuote {
  id: string; label: string; description: string;
  freightCents: number; freightToCombine: boolean;
}
interface Cart {
  items: CartItem[];
  groups: Array<{ category: string; items: CartItem[]; subtotalCents: number }>;
  tableTotalCents: number; subtotalCents: number; minimumOrderCents: number;
  priceTable: { name: string; discountPercent: number };
  paymentOptions: PaymentQuote[]; deliveryOptions: DeliveryQuote[];
  reseller: Reseller;
}
interface OrderItem {
  sku: string; name: string; category: string; quantity: number;
  baseUnitPriceCents: number; unitPriceCents: number; totalCents: number;
}
interface Order {
  id: string; code: string; status: OrderStatus; createdAt: string;
  contactName: string; items: OrderItem[];
  tableTotalCents: number; subtotalCents: number; discountCents: number;
  freightCents: number; totalCents: number;
  paymentLabel: string; paymentDiscountPercent: number;
  deliveryLabel: string; deliveryAddress: string; note: string;
  resellerName?: string;
}
interface Announcement { id: string; title: string; body: string; tag: string }
interface HomeData {
  brand: Brand;
  categories: Array<{ name: string; productCount: number }>;
  announcements: Announcement[];
  lastOrder: Order | null;
  frequentProductIds: string[];
}
interface ContentData {
  announcements: Announcement[];
  materials: Array<{ id: string; title: string; description: string; format: string }>;
  documents: Array<{ id: string; title: string; description: string; updatedAt: string }>;
}
interface Lookup {
  companyName: string; city: string; state: string; consultantName: string;
}

const statusLabel: Record<OrderStatus, string> = {
  SENT: "Enviado", APPROVED: "Aprovado", SEPARATING: "Separando",
  INVOICED: "Faturado", SHIPPED: "Em entrega", DELIVERED: "Entregue", CANCELLED: "Cancelado"
};
const nextStatus: Partial<Record<OrderStatus, OrderStatus>> = {
  SENT: "APPROVED", APPROVED: "SEPARATING", SEPARATING: "INVOICED",
  INVOICED: "SHIPPED", SHIPPED: "DELIVERED"
};
const categoryTone: Record<string, string> = {
  "Casa e organização": "tone-rose",
  "Escritório": "tone-blue",
  "Acessórios": "tone-amber",
  "Iluminação": "tone-violet",
  "Cozinha": "tone-green",
  "Bem-estar": "tone-teal"
};

function money(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function formatCnpj(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 14);
  return digits
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}
function formatPhone(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

async function api<T>(path: string, session: Session | null, options: RequestInit = {}): Promise<T> {
  if (DEMO_MODE) return demoApi<T>(path, session, options);
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(session ? { Authorization: `Bearer ${session.token}` } : {}),
      ...options.headers
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Erro inesperado");
  return data as T;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(() => {
    const saved = localStorage.getItem("rota-livre-session");
    return saved ? JSON.parse(saved) as Session : null;
  });
  const [view, setView] = useState<View>("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<Cart | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [home, setHome] = useState<HomeData | null>(null);
  const [content, setContent] = useState<ContentData | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [paymentMethod, setPaymentMethod] = useState("PIX");
  const [deliveryMethod, setDeliveryMethod] = useState("OWN_FLEET");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const categories = useMemo(
    () => home?.categories.map((item) => item.name)
      ?? [...new Set(allProducts.map((product) => product.category))],
    [home, allProducts]
  );
  const cartCount = cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
  const selectedPayment = cart?.paymentOptions.find((item) => item.id === paymentMethod);
  const selectedDelivery = cart?.deliveryOptions.find((item) => item.id === deliveryMethod);
  const checkoutTotal = (selectedPayment?.merchandiseCents ?? 0)
    + (selectedDelivery?.freightCents ?? 0);
  const frequentProducts = useMemo(() => {
    if (!home) return [];
    return home.frequentProductIds
      .map((id) => allProducts.find((product) => product.id === id))
      .filter((product): product is Product => Boolean(product));
  }, [home, allProducts]);

  const loadCatalog = useCallback(async () => {
    if (!session) return;
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (category) params.set("category", category);
    setProducts(await api<Product[]>(`/products?${params}`, session));
  }, [session, search, category]);

  const loadAll = useCallback(async () => {
    if (!session) return;
    const isAdmin = session.user.role === "ADMIN";
    const [catalog, orderList, contentData] = await Promise.all([
      api<Product[]>("/products", session),
      api<Order[]>(isAdmin ? "/admin/orders" : "/orders", session),
      api<ContentData>("/content", session)
    ]);
    setAllProducts(catalog);
    setOrders(orderList);
    setContent(contentData);
    if (!isAdmin) {
      const [cartData, homeData] = await Promise.all([
        api<Cart>("/cart", session),
        api<HomeData>("/home", session)
      ]);
      setCart(cartData);
      setHome(homeData);
      setAddress((current) => current || cartData.reseller.address);
    }
  }, [session]);

  useEffect(() => {
    if (!session) return;
    setView(session.user.role === "ADMIN" ? "admin" : "home");
    loadAll().catch((err) => setError(err.message));
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (session) loadCatalog().catch((err) => setError(err.message));
  }, [loadCatalog, session]);

  function saveSession(data: Session) {
    localStorage.setItem("rota-livre-session", JSON.stringify(data));
    setSession(data);
  }

  function logout() {
    localStorage.removeItem("rota-livre-session");
    setSession(null); setCart(null); setOrders([]); setProducts([]);
    setAllProducts([]); setHome(null); setMenuOpen(false); setCartOpen(false);
  }

  function go(next: View) {
    setView(next);
    setMenuOpen(false);
    setCartOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (next === "orders" || next === "admin") {
      loadAll().catch((err) => setError(err.message));
    }
  }

  async function addToCart(product: Product, openDrawer = true) {
    if (!session) return;
    setError(""); setMessage("");
    const quantity = quantities[product.id] ?? product.minimumQuantity;
    const current = cart?.items.find((item) => item.productId === product.id)?.quantity ?? 0;
    try {
      const updated = await api<Cart>("/cart/items", session, {
        method: "POST",
        body: JSON.stringify({ productId: product.id, quantity: current + quantity })
      });
      setCart(updated);
      setMessage(`${product.name} adicionado ao carrinho.`);
      if (openDrawer) setCartOpen(true);
    } catch (err) { setError(err instanceof Error ? err.message : "Erro no carrinho"); }
  }

  async function changeCartItem(productId: string, quantity: number) {
    if (!session) return;
    setError("");
    try {
      setCart(await api<Cart>("/cart/items", session, {
        method: "POST", body: JSON.stringify({ productId, quantity })
      }));
    } catch (err) { setError(err instanceof Error ? err.message : "Erro no carrinho"); }
  }

  async function quickCart(path: "/cart/repeat-last" | "/cart/buy-again", label: string) {
    if (!session) return;
    setError(""); setMessage(""); setLoading(true);
    try {
      setCart(await api<Cart>(path, session, { method: "POST", body: "{}" }));
      setMessage(label);
      setCartOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível montar o carrinho");
    } finally { setLoading(false); }
  }

  async function checkout(event: React.FormEvent) {
    event.preventDefault();
    if (!session) return;
    setError(""); setMessage(""); setLoading(true);
    try {
      const order = await api<Order>("/orders", session, {
        method: "POST",
        body: JSON.stringify({ paymentMethod, deliveryMethod, deliveryAddress: address, note })
      });
      setMessage(`Pedido ${order.code} confirmado. Total ${money(order.totalCents)}.`);
      setNote("");
      await loadAll();
      go("orders");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao confirmar pedido");
    } finally { setLoading(false); }
  }

  async function advanceOrder(order: Order) {
    if (!session) return;
    const next = nextStatus[order.status];
    if (!next) return;
    try {
      await api(`/admin/orders/${order.id}/status`, session, {
        method: "PATCH", body: JSON.stringify({ status: next })
      });
      await loadAll();
    } catch (err) { setError(err instanceof Error ? err.message : "Erro ao atualizar pedido"); }
  }

  async function cancelOrder(order: Order) {
    if (!session) return;
    try {
      await api(`/admin/orders/${order.id}/status`, session, {
        method: "PATCH", body: JSON.stringify({ status: "CANCELLED" })
      });
      await loadAll();
    } catch (err) { setError(err instanceof Error ? err.message : "Erro ao cancelar pedido"); }
  }

  if (!session) return <Login onLogin={saveSession} />;

  const isAdmin = session.user.role === "ADMIN";
  const brandName = session.brand?.name ?? "Rota Livre";

  const menuItems: Array<{ view: View; label: string }> = isAdmin
    ? [
        { view: "admin", label: "Pedidos recebidos" },
        { view: "catalog", label: "Catálogo" },
        { view: "announcements", label: "Comunicados" }
      ]
    : [
        { view: "home", label: "Início" },
        { view: "catalog", label: "Catálogo" },
        { view: "orders", label: "Pedidos" },
        { view: "announcements", label: "Comunicados" },
        { view: "materials", label: "Materiais" },
        { view: "documents", label: "Documentação" },
        { view: "account", label: "Minha conta" }
      ];

  return (
    <div className="shell">
      <header className="topbar">
        <button className="icon-button" aria-label="Abrir menu" onClick={() => setMenuOpen(true)}>
          <span aria-hidden="true">☰</span>
        </button>
        <button className="brand" onClick={() => go(isAdmin ? "admin" : "home")}>
          <span className="brand-mark" aria-hidden="true">RL</span>
          <span>
            <strong>{brandName}</strong>
            <small>{isAdmin ? "Administração" : session.reseller?.companyName}</small>
          </span>
        </button>
        {!isAdmin ? (
          <button className="cart-button" onClick={() => setCartOpen(true)} aria-label="Abrir carrinho">
            Carrinho <strong>{cartCount}</strong>
          </button>
        ) : <span className="admin-chip">Admin</span>}
      </header>

      {menuOpen && (
        <div className="overlay" role="presentation" onClick={() => setMenuOpen(false)}>
          <aside className="drawer drawer-left" aria-label="Menu principal" onClick={(event) => event.stopPropagation()}>
            <div className="drawer-head">
              <span className="brand-mark" aria-hidden="true">RL</span>
              <div>
                <strong>{brandName}</strong>
                <small>{isAdmin ? "Administração" : session.reseller?.companyName}</small>
              </div>
              <button className="icon-button dark" aria-label="Fechar menu" onClick={() => setMenuOpen(false)}>×</button>
            </div>
            <nav className="drawer-nav">
              {menuItems.map((item) => (
                <button
                  key={item.view}
                  className={view === item.view ? "active" : ""}
                  onClick={() => go(item.view)}
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <button className="logout" onClick={logout}>Sair</button>
          </aside>
        </div>
      )}

      {cartOpen && !isAdmin && (
        <div className="overlay" role="presentation" onClick={() => setCartOpen(false)}>
          <aside className="drawer drawer-right" aria-label="Seu carrinho" onClick={(event) => event.stopPropagation()}>
            <div className="drawer-head">
              <h2>Seu carrinho</h2>
              <button className="icon-button dark" aria-label="Fechar carrinho" onClick={() => setCartOpen(false)}>×</button>
            </div>
            {!cart?.items.length ? (
              <div className="drawer-empty">
                <p>Seu carrinho está vazio.</p>
                <button className="primary" onClick={() => go("catalog")}>Ver catálogo</button>
              </div>
            ) : (
              <>
                <div className="drawer-items">
                  {cart.items.map((item) => (
                    <CartLine
                      key={item.productId}
                      item={item}
                      onChange={(quantity) => changeCartItem(item.productId, quantity)}
                    />
                  ))}
                </div>
                <div className="drawer-summary">
                  <p><span>Subtotal com tabela</span><strong>{money(cart.subtotalCents)}</strong></p>
                  <p className="muted">Pagamento e entrega são calculados na confirmação.</p>
                  <button className="primary wide" onClick={() => go("checkout")}>
                    Revisar pedido
                  </button>
                  <button className="ghost wide" onClick={() => go("catalog")}>
                    Continuar comprando
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      <main className="content">
        {error && <p className="alert error" role="alert">{error}</p>}
        {message && <p className="alert success" role="status">{message}</p>}

        {view === "home" && !isAdmin && (
          <>
            <section className="launch">
              <div>
                <p className="eyebrow">{home?.brand.launch.eyebrow ?? "Lançamento fictício"}</p>
                <h1>{home?.brand.launch.title ?? "Novidades para revendedores"}</h1>
                <p>{home?.brand.launch.description}</p>
                <button
                  className="primary"
                  onClick={() => {
                    setCategory("Casa e organização");
                    go("catalog");
                  }}
                >
                  Conhecer lançamento
                </button>
              </div>
              <div className="launch-art" aria-hidden="true">
                <span className="art-card art-card-a">Prisma</span>
                <span className="art-card art-card-b">Organize</span>
                <span className="art-card art-card-c">Revenda</span>
              </div>
            </section>

            <section className="welcome">
              <h2>Bem-vindo de volta</h2>
              <p className="muted">Pedidos, campanhas, materiais e condições comerciais em um só lugar.</p>
              <div className="quick-actions">
                <button
                  disabled={loading || !home?.lastOrder}
                  onClick={() => quickCart("/cart/repeat-last", "Último pedido adicionado ao carrinho.")}
                >
                  <strong>Repetir último pedido</strong>
                  <span>{home?.lastOrder ? `${home.lastOrder.code} · ${money(home.lastOrder.totalCents)}` : "Nenhum pedido anterior"}</span>
                </button>
                <button
                  disabled={loading || !frequentProducts.length}
                  onClick={() => quickCart("/cart/buy-again", "Produtos mais pedidos adicionados ao carrinho.")}
                >
                  <strong>Comprar de novo</strong>
                  <span>Seus produtos mais pedidos</span>
                </button>
              </div>
            </section>

            <section aria-labelledby="categories-title">
              <div className="section-head">
                <h2 id="categories-title">Explore por categoria</h2>
                <button className="link-button" onClick={() => { setCategory(""); go("catalog"); }}>
                  Catálogo completo
                </button>
              </div>
              <div className="category-grid">
                {(home?.categories ?? []).map((item) => (
                  <button
                    key={item.name}
                    className={`category-card ${categoryTone[item.name] ?? "tone-blue"}`}
                    onClick={() => { setCategory(item.name); go("catalog"); }}
                  >
                    <span className="category-initial" aria-hidden="true">{item.name.slice(0, 1)}</span>
                    <strong>{item.name}</strong>
                    <small>{item.productCount} itens fictícios</small>
                  </button>
                ))}
              </div>
            </section>

            {!!frequentProducts.length && (
              <section aria-labelledby="frequent-title">
                <div className="section-head"><h2 id="frequent-title">Comprar de novo</h2></div>
                <div className="grid">
                  {frequentProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      quantity={quantities[product.id] ?? product.minimumQuantity}
                      onQuantity={(quantity) => setQuantities({ ...quantities, [product.id]: quantity })}
                      onAdd={() => addToCart(product)}
                    />
                  ))}
                </div>
              </section>
            )}

            <section aria-labelledby="announcements-title">
              <div className="section-head">
                <h2 id="announcements-title">Comunicados</h2>
                <button className="link-button" onClick={() => go("announcements")}>Ver todos</button>
              </div>
              <div className="notice-list">
                {(home?.announcements ?? []).slice(0, 2).map((item) => (
                  <article className="notice" key={item.id}>
                    <span className="badge">{item.tag}</span>
                    <strong>{item.title}</strong>
                    <p>{item.body}</p>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}

        {view === "catalog" && (
          <>
            <div className="section-head">
              <div>
                <h1>Catálogo</h1>
                <p className="muted">
                  {isAdmin
                    ? "Preço de tabela exibido para administração."
                    : `Preço calculado ${DEMO_MODE ? "pelas regras da demonstração" : "no servidor"} pela tabela ${cart?.priceTable.name ?? ""} (${cart?.priceTable.discountPercent ?? 0}% de desconto).`}
                </p>
              </div>
            </div>
            <label className="search-box">
              <span>Buscar produto, código ou categoria</span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Ex.: organizador, RL-0001, escritório"
              />
            </label>
            <div className="category-tabs" role="tablist" aria-label="Categorias">
              <button
                role="tab" aria-selected={category === ""}
                className={category === "" ? "active" : ""}
                onClick={() => setCategory("")}
              >
                Todas
              </button>
              {categories.map((item) => (
                <button
                  key={item} role="tab" aria-selected={category === item}
                  className={category === item ? "active" : ""}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
            <section className="grid" aria-label="Produtos">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  quantity={quantities[product.id] ?? product.minimumQuantity}
                  onQuantity={(quantity) => setQuantities({ ...quantities, [product.id]: quantity })}
                  onAdd={isAdmin ? undefined : () => addToCart(product)}
                />
              ))}
            </section>
            {!products.length && <p className="empty">Nenhum produto encontrado.</p>}
          </>
        )}

        {view === "checkout" && cart && !isAdmin && (
          <>
            <h1>Seu pedido</h1>
            <p className="muted">
              {cart.reseller.companyName} · CNPJ {formatCnpj(cart.reseller.cnpj)}
              {" "}· Consultor fictício: {cart.reseller.consultantName}
            </p>
            {!cart.items.length ? (
              <div className="empty">
                <p>Seu carrinho está vazio.</p>
                <button className="primary" onClick={() => go("catalog")}>Ver catálogo</button>
              </div>
            ) : (
              <form className="checkout" onSubmit={checkout}>
                <section aria-labelledby="items-title">
                  <h2 id="items-title">Itens por categoria</h2>
                  {cart.groups.map((group) => (
                    <article className="panel group-panel" key={group.category}>
                      <div className="group-head">
                        <h3>{group.category}</h3>
                        <span>{group.items.length} {group.items.length === 1 ? "item" : "itens"}</span>
                      </div>
                      {group.items.map((item) => (
                        <CartLine
                          key={item.productId}
                          item={item}
                          detailed
                          onChange={(quantity) => changeCartItem(item.productId, quantity)}
                        />
                      ))}
                      <p className="group-subtotal">
                        <span>Subtotal {group.category}</span>
                        <strong>{money(group.subtotalCents)}</strong>
                      </p>
                    </article>
                  ))}
                </section>

                <section aria-labelledby="payment-title">
                  <h2 id="payment-title">Pagamento</h2>
                  <div className="option-list">
                    {cart.paymentOptions.map((option) => (
                      <label className={`option-card ${paymentMethod === option.id ? "selected" : ""}`} key={option.id}>
                        <input
                          type="radio" name="payment" value={option.id}
                          checked={paymentMethod === option.id}
                          onChange={() => setPaymentMethod(option.id)}
                        />
                        <span>
                          <strong>{option.label}</strong>
                          <small>{option.description}</small>
                          <em>{option.discountPercent}% de desconto adicional fictício</em>
                        </span>
                        <strong>{money(option.merchandiseCents)}</strong>
                      </label>
                    ))}
                  </div>
                </section>

                <section aria-labelledby="delivery-title">
                  <h2 id="delivery-title">Entrega</h2>
                  <div className="option-list">
                    {cart.deliveryOptions.map((option) => (
                      <label className={`option-card ${deliveryMethod === option.id ? "selected" : ""}`} key={option.id}>
                        <input
                          type="radio" name="delivery" value={option.id}
                          checked={deliveryMethod === option.id}
                          onChange={() => setDeliveryMethod(option.id)}
                        />
                        <span>
                          <strong>{option.label}</strong>
                          <small>{option.description}</small>
                        </span>
                        <strong>
                          {option.freightToCombine
                            ? "A combinar"
                            : option.freightCents ? money(option.freightCents) : "Grátis"}
                        </strong>
                      </label>
                    ))}
                  </div>
                  {deliveryMethod !== "PICKUP" && (
                    <label className="field">
                      Endereço de entrega
                      <input value={address} onChange={(event) => setAddress(event.target.value)} required />
                    </label>
                  )}
                </section>

                <section aria-labelledby="notes-title">
                  <h2 id="notes-title">Observações</h2>
                  <label className="field">
                    <span className="sr-only">Observações do pedido</span>
                    <textarea
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      rows={4}
                      placeholder="CNPJ para nota, prazo especial, endereço alternativo ou outra orientação fictícia..."
                    />
                  </label>
                </section>

                <section className="panel summary" aria-label="Resumo do pedido">
                  <p><span>Total de tabela</span><strong>{money(cart.tableTotalCents)}</strong></p>
                  <p>
                    <span>Descontos aplicados</span>
                    <strong className="discount">− {money(selectedPayment?.discountCents ?? 0)}</strong>
                  </p>
                  <p>
                    <span>Frete</span>
                    <strong>
                      {selectedDelivery?.freightToCombine
                        ? "A combinar"
                        : selectedDelivery?.freightCents ? money(selectedDelivery.freightCents) : "Grátis"}
                    </strong>
                  </p>
                  {(selectedPayment?.merchandiseCents ?? 0) < cart.minimumOrderCents && (
                    <p className="alert error">Pedido mínimo: {money(cart.minimumOrderCents)}</p>
                  )}
                  <p className="total"><span>Total a pagar</span><strong>{money(checkoutTotal)}</strong></p>
                  <button
                    className="primary wide"
                    disabled={loading || (selectedPayment?.merchandiseCents ?? 0) < cart.minimumOrderCents}
                  >
                    {loading ? "Confirmando..." : "Confirmar pedido"}
                  </button>
                  <button type="button" className="ghost wide" onClick={() => go("catalog")}>
                    Continuar comprando
                  </button>
                </section>
              </form>
            )}
          </>
        )}

        {(view === "orders" || view === "admin") && (
          <>
            <h1>{isAdmin ? "Pedidos recebidos" : "Meus pedidos"}</h1>
            <section className="orders">
              {orders.map((order) => (
                <article className="card order-card" key={order.id}>
                  <div className="order-head">
                    <div>
                      <strong>{order.code}</strong>
                      <span>{new Date(order.createdAt).toLocaleDateString("pt-BR")}</span>
                      {order.resellerName && <span>{order.resellerName}</span>}
                    </div>
                    <span className="badge">{statusLabel[order.status]}</span>
                  </div>
                  <ul>
                    {order.items.map((item) => (
                      <li key={`${order.id}-${item.sku}`}>
                        {item.quantity} × {item.name} — {money(item.totalCents)}
                      </li>
                    ))}
                  </ul>
                  <p className="muted">
                    {order.paymentLabel} · {order.deliveryLabel}<br />
                    {order.deliveryAddress}
                  </p>
                  {order.note && <p className="muted">Obs.: {order.note}</p>}
                  <p className="order-total">Total {money(order.totalCents)}</p>
                  {isAdmin && nextStatus[order.status] && (
                    <div className="actions">
                      <button className="primary" onClick={() => advanceOrder(order)}>
                        Avançar para {statusLabel[nextStatus[order.status]!]}
                      </button>
                      {(order.status === "SENT" || order.status === "APPROVED") && (
                        <button className="danger" onClick={() => cancelOrder(order)}>Cancelar</button>
                      )}
                    </div>
                  )}
                </article>
              ))}
              {!orders.length && <p className="empty">Nenhum pedido encontrado.</p>}
            </section>
          </>
        )}

        {view === "announcements" && (
          <>
            <h1>Comunicados</h1>
            <div className="notice-list">
              {(content?.announcements ?? []).map((item) => (
                <article className="notice" key={item.id}>
                  <span className="badge">{item.tag}</span>
                  <strong>{item.title}</strong>
                  <p>{item.body}</p>
                </article>
              ))}
            </div>
          </>
        )}

        {view === "materials" && (
          <>
            <h1>Materiais de apoio</h1>
            <p className="muted">Conteúdos fictícios para demonstrar a área de apoio ao revendedor.</p>
            <div className="grid">
              {(content?.materials ?? []).map((item) => (
                <article className="card" key={item.id}>
                  <p className="eyebrow">{item.format}</p>
                  <h2>{item.title}</h2>
                  <p className="muted">{item.description}</p>
                  <button className="ghost" onClick={() => setMessage("Material fictício: nenhum arquivo real é baixado nesta demonstração.")}>
                    Acessar material
                  </button>
                </article>
              ))}
            </div>
          </>
        )}

        {view === "documents" && (
          <>
            <h1>Documentação</h1>
            <p className="muted">Documentos de exemplo, sem validade comercial ou jurídica.</p>
            <div className="notice-list">
              {(content?.documents ?? []).map((item) => (
                <article className="notice" key={item.id}>
                  <strong>{item.title}</strong>
                  <p>{item.description}</p>
                  <small>Atualizado em {new Date(`${item.updatedAt}T12:00:00`).toLocaleDateString("pt-BR")}</small>
                </article>
              ))}
            </div>
          </>
        )}

        {view === "account" && session.reseller && (
          <>
            <h1>Minha conta</h1>
            <section className="panel account-panel">
              <h2>{session.reseller.companyName}</h2>
              <dl>
                <div><dt>CNPJ</dt><dd>{formatCnpj(session.reseller.cnpj)}</dd></div>
                <div><dt>Responsável pelo pedido</dt><dd>{session.user.contactName}</dd></div>
                <div><dt>Telefone</dt><dd>{formatPhone(session.user.contactPhone ?? "")}</dd></div>
                <div><dt>Consultor fictício</dt><dd>{session.reseller.consultantName}</dd></div>
                <div><dt>Endereço cadastrado</dt><dd>{session.reseller.address}</dd></div>
                <div><dt>Tabela comercial</dt><dd>{cart?.priceTable.name} · {cart?.priceTable.discountPercent}%</dd></div>
                <div><dt>Pedido mínimo</dt><dd>{money(session.reseller.minimumOrderCents)}</dd></div>
              </dl>
              <button className="danger" onClick={logout}>Sair da conta</button>
            </section>
          </>
        )}
      </main>

      {!isAdmin && (
        <nav className="bottom-nav" aria-label="Navegação rápida">
          <button className={view === "home" ? "active" : ""} onClick={() => go("home")}>Início</button>
          <button className={view === "catalog" ? "active" : ""} onClick={() => go("catalog")}>Catálogo</button>
          <button className={view === "orders" ? "active" : ""} onClick={() => go("orders")}>Pedidos</button>
          <button className={view === "account" ? "active" : ""} onClick={() => go("account")}>Conta</button>
        </nav>
      )}

      <footer className="footer">
        <strong>{brandName}</strong>
        <span>Portal fictício de demonstração. Nenhum dado real é usado.</span>
      </footer>
    </div>
  );
}

function ProductCard({
  product, quantity, onQuantity, onAdd
}: {
  product: Product;
  quantity: number;
  onQuantity: (quantity: number) => void;
  onAdd?: () => void;
}) {
  return (
    <article className="card product-card">
      <div className={`product-art ${categoryTone[product.category] ?? "tone-blue"}`} aria-hidden="true">
        <span>{product.name.slice(0, 1)}</span>
        {product.badge && <em>{product.badge}</em>}
      </div>
      <p className="eyebrow">{product.category} · {product.sku}</p>
      <h2>{product.name}</h2>
      <p className="muted">{product.description}</p>
      <p className="muted">Estoque fictício: {product.stock} · Mínimo: {product.minimumQuantity}</p>
      {product.unitPriceCents !== product.basePriceCents && (
        <p className="old-price">{money(product.basePriceCents)}</p>
      )}
      <p className="price">{money(product.unitPriceCents)}</p>
      {onAdd && (
        <div className="buy-row">
          <label>
            Qtd.
            <input
              type="number" min={product.minimumQuantity} max={product.stock}
              value={quantity}
              onChange={(event) => onQuantity(Number(event.target.value))}
            />
          </label>
          <button className="primary" onClick={onAdd}>Adicionar</button>
        </div>
      )}
    </article>
  );
}

function CartLine({
  item, detailed = false, onChange
}: {
  item: CartItem;
  detailed?: boolean;
  onChange: (quantity: number) => void;
}) {
  return (
    <div className="line-item">
      <div className="line-copy">
        <strong>{item.name}</strong>
        <span>{item.sku} · {money(item.unitPriceCents)} un.</span>
        {detailed && item.basePriceCents !== item.unitPriceCents && (
          <span className="old-price">Tabela {money(item.basePriceCents)}</span>
        )}
      </div>
      <div className="quantity-stepper" aria-label={`Quantidade de ${item.name}`}>
        <button
          type="button" aria-label="Diminuir quantidade"
          onClick={() => onChange(item.quantity <= item.minimumQuantity ? 0 : item.quantity - 1)}
        >
          −
        </button>
        <input
          type="number" min={0} max={item.stock} value={item.quantity}
          aria-label="Quantidade"
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <button
          type="button" aria-label="Aumentar quantidade"
          onClick={() => onChange(Math.min(item.stock, item.quantity + 1))}
        >
          +
        </button>
      </div>
      <strong className="line-total">{money(item.totalCents)}</strong>
    </div>
  );
}

function Login({ onLogin }: { onLogin: (session: Session) => void }) {
  const [mode, setMode] = useState<"reseller" | "admin">("reseller");
  const [cnpj, setCnpj] = useState("11.111.111/0001-11");
  const [contactName, setContactName] = useState("Ana Demonstração");
  const [contactPhone, setContactPhone] = useState("(11) 99999-0000");
  const [password, setPassword] = useState("admin1234");
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (mode !== "reseller" || cnpj.replace(/\D/g, "").length !== 14) {
      setLookup(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      api<Lookup>(`/auth/reseller-lookup?cnpj=${encodeURIComponent(cnpj)}`, null)
        .then((data) => { if (!cancelled) setLookup(data); })
        .catch(() => { if (!cancelled) setLookup(null); });
    }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [cnpj, mode]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(""); setLoading(true);
    try {
      const data = mode === "reseller"
        ? await api<Session>("/auth/reseller-login", null, {
            method: "POST",
            body: JSON.stringify({ cnpj, contactName, contactPhone })
          })
        : await api<Session>("/auth/admin-login", null, {
            method: "POST",
            body: JSON.stringify({ cnpj, password })
          });
      onLogin(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao entrar");
    } finally { setLoading(false); }
  }

  function switchMode(next: "reseller" | "admin") {
    setMode(next);
    setError("");
    setCnpj(next === "reseller" ? "11.111.111/0001-11" : "22.222.222/0001-22");
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-brand">
          <span className="brand-mark" aria-hidden="true">RL</span>
          <div>
            <strong>Rota Livre</strong>
            <small>Distribuidora fictícia</small>
          </div>
        </div>
        <p className="eyebrow">Demonstração com dados fictícios</p>
        <h1>Portal do revendedor</h1>
        <p className="muted">
          Catálogo, preço por empresa, condições de pagamento, entrega e pedidos em um só lugar.
        </p>

        <div className="login-tabs" role="tablist" aria-label="Tipo de acesso">
          <button
            role="tab" aria-selected={mode === "reseller"}
            className={mode === "reseller" ? "active" : ""}
            onClick={() => switchMode("reseller")}
          >
            Revendedor
          </button>
          <button
            role="tab" aria-selected={mode === "admin"}
            className={mode === "admin" ? "active" : ""}
            onClick={() => switchMode("admin")}
          >
            Admin
          </button>
        </div>

        <form onSubmit={submit}>
          <label htmlFor="cnpj">CNPJ</label>
          <input
            id="cnpj" value={cnpj} autoComplete="username" required
            onChange={(event) => setCnpj(formatCnpj(event.target.value))}
          />
          {mode === "reseller" && lookup && (
            <div className="lookup-box" role="status">
              <strong>{lookup.companyName}</strong>
              <span>{lookup.city}/{lookup.state} · Consultor fictício: {lookup.consultantName}</span>
            </div>
          )}
          {mode === "reseller" ? (
            <>
              <label htmlFor="contactName">Nome do responsável pelo pedido</label>
              <input
                id="contactName" value={contactName} autoComplete="name" required
                onChange={(event) => setContactName(event.target.value)}
              />
              <label htmlFor="contactPhone">Telefone / WhatsApp</label>
              <input
                id="contactPhone" value={contactPhone} autoComplete="tel" required
                onChange={(event) => setContactPhone(formatPhone(event.target.value))}
              />
              <p className="muted small">
                Na demonstração, o revendedor entra sem senha usando apenas dados fictícios.
              </p>
            </>
          ) : (
            <>
              <label htmlFor="password">Senha do administrador</label>
              <input
                id="password" type="password" value={password}
                autoComplete="current-password" required
                onChange={(event) => setPassword(event.target.value)}
              />
            </>
          )}
          {error && <p className="alert error" role="alert">{error}</p>}
          <button className="primary wide" disabled={loading}>
            {loading ? "Entrando..." : mode === "reseller" ? "Entrar no portal" : "Entrar como admin"}
          </button>
        </form>

        <div className="demo-box">
          <strong>Acessos fictícios</strong>
          <span>Revendedor: 11.111.111/0001-11, qualquer responsável e telefone de demonstração</span>
          <span>Admin: 22.222.222/0001-22 / admin1234</span>
        </div>
      </section>
    </main>
  );
}
