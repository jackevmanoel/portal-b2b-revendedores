import { buildApp } from "./app.js";
import { InMemoryStore } from "./store.js";

async function main() {
  let store = new InMemoryStore();
  let mode = "demo em memória (dados fictícios)";
  if (process.env.DATABASE_URL) {
    const { PrismaStore } = await import("./prismaStore.js");
    store = new PrismaStore() as unknown as InMemoryStore;
    mode = "PostgreSQL via Prisma";
  }
  const app = buildApp(store);
  const port = Number(process.env.PORT ?? 3333);
  await app.listen({ port, host: "0.0.0.0" });
  console.log(`API do Portal B2B em http://localhost:${port} - ${mode}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
