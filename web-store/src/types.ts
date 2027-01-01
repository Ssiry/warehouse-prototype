export interface StoreProduct {
  id: string;
  name: string;
  sku?: string;
  category: string;
  description: string;
  sellingPrice: number;
  unit: string;
  available: boolean;
  featured: boolean;
  images: string[];
}

export interface StoreCatalog {
  products: StoreProduct[];
  categories: string[];
  updatedAt?: string;
}