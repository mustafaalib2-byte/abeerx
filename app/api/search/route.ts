import { NextResponse } from 'next/server';
import { ProductService } from '@/services/ProductService';
import { brandSlug } from '@/lib/seo';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q')?.toLowerCase() || '';

    const products = await ProductService.getAllProducts();

    const scored = products.map(p => {
      let score = 0;
      const target = `${p.name} ${p.brand || ''}`.toLowerCase();
      
      if (query) {
        if (target.includes(query)) {
          score += 100;
        } else {
           // Word match
           const words = query.split(' ').filter(Boolean);
           let wordMatches = 0;
           words.forEach(w => { if (target.includes(w)) wordMatches += 1; });
           score += (wordMatches / Math.max(words.length, 1)) * 50;

           // Character match
           let charMatches = 0;
           for (const char of query) {
             if (target.includes(char)) charMatches += 1;
           }
           score += (charMatches / Math.max(query.length, 1)) * 10;
        }
      } else {
         score = p.isAvailable ? 10 : 0;
      }
      return { product: p, score };
    });

    // Best sellers first among equally good matches: up to +25 for the top-selling item
    // (POS sales of the last 90 days), so a strong name match still beats a weak one.
    if (query) {
      for (const s of scored) {
        if (s.score > 0) s.score += Math.min(25, ((s.product.salesScore || 0) / 1000) * 25);
      }
    }

    // Sort by score descending
    scored.sort((a, b) => b.score - a.score);

    // Brands whose name matches what was typed (shown as "Brands" links above the products)
    const brandHits = new Map<string, number>();
    if (query.length >= 2) {
      for (const p of products) {
        const b = (p.brand || '').trim();
        if (b && b.toLowerCase().includes(query)) brandHits.set(b, (brandHits.get(b) || 0) + 1);
      }
    }
    const brands = [...brandHits.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, count]) => ({ name, slug: brandSlug(name), count }));

    // Take top 8 results
    const top = scored.slice(0, 8).map(s => ({
      name: s.product.name,
      brand: s.product.brand,
      image: s.product.images[0] || '/placeholder.jpg',
      slug: s.product.slug || s.product.id.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      price: s.product.price,
      salePrice: s.product.salePrice,
      currency: s.product.currency,
      bestSeller: (s.product.salesScore || 0) >= 200,
    }));

    // ?v=2 answers { products, brands }; the plain answer (a list) is kept for older pages.
    if (searchParams.get('v') === '2') return NextResponse.json({ products: top, brands });
    return NextResponse.json(top);
  } catch (error) {
    console.error("Search API Error:", error);
    return NextResponse.json([], { status: 500 });
  }
}