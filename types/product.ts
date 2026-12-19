export interface ProductVariant {
  sku: string;
  size: string; // e.g., '30ml', '50ml', '100ml'
  price: number;
  salePrice?: number | null;
  stock: number;
  barcode?: string;
  imageUrl?: string;
  isAvailable: boolean;
  isTester?: boolean;
  key?: string; // exact POS item name, used to look up this size's live price & stock
  discountLabel?: string; // badge text of the discount behind salePrice (lib/discounts.ts)
}

export interface Product {
  id: string; // Firebase Node ID or mapped ID
  sku: string;
  name: string;
  brand: string;
  categoryId: string;
  gender: 'Men' | 'Women' | 'Unisex' | 'Gift';
  shortDescription: string;
  description: string;
  descriptionAr?: string;
  testerAvailable?: string; // "Yes" when at least one variant is a tester — drives the shop filter
  price: number; // Base price
  salePrice?: number | null;
  discountPercentage?: number;
  discountLabel?: string; // badge text of the discount behind salePrice (lib/discounts.ts)
  currency: 'KWD';
  totalStock: number;
  isAvailable: boolean;
  images: string[]; // Primary image is first
  videoUrl?: string;
  variants: ProductVariant[];
  fragranceFamily: string;
  topNotes?: string;
  heartNotes?: string;
  baseNotes?: string;
  mainAccord?: string;
  occasion?: string;
  origin?: string;
  size?: string;
  concentration?: string; // EDP, EDT, EDC, Parfum, Extrait de Parfum, ... (see lib/productData.ts)
  tags: string[];
  slug: string;
  legacySlug?: string; // the old address of a product renamed by lib/merchantSafety.ts
  keepOutOfFeeds?: boolean; // left out of the Google Shopping / Meta feed (lib/merchantSafety.ts)
  seoTitle?: string;
  seoDescription?: string;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  salesScore?: number; // best-seller score from the POS (abeerx/settings/searchRank), 0 = no sales
  createdAt: string; // ISO Date String
  updatedAt: string;
}

