export interface MappedProduct {
  id: string;
  name: string;
  slug: string;
  sku?: string;
  brand: string;
  category: string;
  categorySlug: string;
  price: number;
  originalPrice?: number;
  rating: number;
  reviewCount: number;
  images: string[];
  stock: number;
  isFeatured?: boolean;
  description?: string;
  specs: Record<string, any>;
}

const OBJECT_ID_RE = /^[0-9a-f]{24}$/i;

function resolveNamedRef(
  ref: any,
  fallbackName: string
): { name: string; slug: string } {
  if (ref && typeof ref === 'object' && 'name' in ref) {
    return {
      name: String(ref.name),
      slug: ref.slug ? String(ref.slug) : String(ref.name).toLowerCase().replace(/\s+/g, '-'),
    };
  }
  if (typeof ref === 'string' && ref.trim() && !OBJECT_ID_RE.test(ref.trim())) {
    return {
      name: ref,
      slug: ref.toLowerCase().replace(/\s+/g, '-'),
    };
  }
  return {
    name: fallbackName,
    slug: fallbackName.toLowerCase().replace(/\s+/g, '-'),
  };
}

export function mapDbProductToDisplay(p: any): MappedProduct {
  const brandRef = resolveNamedRef(p.brand, 'ElectroStore');
  const categoryRef = resolveNamedRef(p.category, 'Electronics');

  return {
    id: String(p._id),
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    brand: brandRef.name,
    category: categoryRef.name,
    categorySlug: categoryRef.slug,
    price: p.price,
    originalPrice: p.compareAtPrice,
    rating: p.ratings?.avg || 4.8,
    reviewCount: p.ratings?.count || 12,
    images: Array.isArray(p.images)
      ? p.images.map((img: any) => (typeof img === 'string' ? img : img?.url)).filter(Boolean)
      : [],
    stock: p.stock ?? 0,
    isFeatured: Boolean(p.isFeatured),
    description: p.description,
    specs: p.specifications
      ? p.specifications instanceof Map
        ? Object.fromEntries(p.specifications)
        : p.specifications
      : {},
  };
}
