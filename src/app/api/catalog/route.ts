import { searchCatalog } from "@/lib/catalog";

// GET /api/catalog?q=reading+lamp&limit=5
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");
  if (!q) return Response.json({ error: "Missing ?q=" }, { status: 400 });

  const limit = Math.min(Number(searchParams.get("limit") ?? 10), 50);
  const products = await searchCatalog(q, limit);
  return Response.json({ query: q, count: products.length, products });
}
