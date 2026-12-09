// Shopify Global Catalog (UCP over MCP). No API key: requests carry an agent profile URL.
// Docs: https://shopify.dev/docs/agents/catalog/global-catalog
const ENDPOINT = "https://catalog.shopify.com/api/ucp/mcp";
const AGENT_PROFILE =
  process.env.SHOPIFY_AGENT_PROFILE ??
  "https://shopify.dev/ucp/agent-profiles/examples/2026-08-25/valid-with-capabilities.json";

type Money = { amount: number; currency: string }; // amount is in minor units (cents)

type RawVariant = {
  id: string;
  url?: string;
  price?: Money;
  availability?: { available?: boolean };
  seller?: { name?: string; url?: string };
  checkout_url?: string;
};

type RawProduct = {
  id: string;
  title: string;
  rating?: { value: number; count: number };
  media?: { type: string; url: string; alt_text?: string }[];
  variants?: RawVariant[];
  price_range?: { min: Money; max: Money };
};

export type Product = {
  id: string;
  title: string;
  image: string | null;
  priceCents: number | null;
  currency: string | null;
  available: boolean;
  seller: string | null;
  url: string | null;
  checkoutUrl: string | null;
  rating: number | null;
};

function toProduct(p: RawProduct): Product {
  const v = p.variants?.[0];
  const price = v?.price ?? p.price_range?.min;
  return {
    id: p.id,
    title: p.title,
    image: p.media?.find((m) => m.type === "image")?.url ?? null,
    priceCents: price?.amount ?? null,
    currency: price?.currency ?? null,
    available: v?.availability?.available ?? false,
    seller: v?.seller?.name ?? null,
    url: v?.url ?? null,
    checkoutUrl: v?.checkout_url ?? null,
    rating: p.rating?.value ?? null,
  };
}

export async function searchCatalog(query: string, limit = 10): Promise<Product[]> {
  const body = {
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: {
      name: "search_catalog",
      arguments: {
        meta: { "ucp-agent": { profile: AGENT_PROFILE } },
        catalog: { query, context: { address_country: "US" }, pagination: { limit } },
      },
    },
  };

  // The endpoint occasionally returns a non-result response; retry once before failing.
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    const products: RawProduct[] | undefined = json?.result?.structuredContent?.products;
    if (products) return products.map(toProduct);
    if (attempt === 1) throw new Error(`Catalog search failed: ${JSON.stringify(json?.error ?? json).slice(0, 300)}`);
  }
  return [];
}
