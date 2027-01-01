import type { StoreCatalog, StoreProduct } from "./types";

declare global {
  interface Window {
    __warehouseCatalogCallback?: (payload: unknown) => void;
  }
}

const API_URL = import.meta.env.VITE_CATALOG_API_URL as string | undefined;

function normalizeCatalog(payload: unknown): StoreCatalog {
  if (!payload || typeof payload !== "object") {
    throw new Error("The store returned an invalid catalog response.");
  }

  const response = payload as {
    ok?: unknown;
    products?: unknown;
    categories?: unknown;
    updatedAt?: unknown;
  };
  if (response.ok !== true || !Array.isArray(response.products) || !Array.isArray(response.categories)) {
    throw new Error("The store returned an invalid catalog response.");
  }

  const products: StoreProduct[] = response.products.flatMap((item): StoreProduct[] => {
    if (!item || typeof item !== "object") return [];
    const product = item as Record<string, unknown>;
    if (typeof product.id !== "string" || typeof product.name !== "string") return [];

    const images = Array.isArray(product.images)
      ? product.images.filter((url): url is string =>
          typeof url === "string" && /^https:\/\//i.test(url.trim())
        ).map(url => url.trim()).slice(0, 10)
      : [];

    return [{
      id: product.id,
      name: product.name,
      category: typeof product.category === "string" ? product.category : "",
      description: typeof product.description === "string" ? product.description : "",
      sellingPrice: Number.isFinite(Number(product.sellingPrice)) ? Number(product.sellingPrice) : 0,
      unit: typeof product.unit === "string" ? product.unit : "pcs",
      available: product.available === true,
      featured: product.featured === true,
      images,
    }];
  });

  return {
    products,
    categories: response.categories.filter((value): value is string => typeof value === "string"),
    updatedAt: typeof response.updatedAt === "string" ? response.updatedAt : undefined,
  };
}

export function loadCatalog(): Promise<StoreCatalog> {
  if (!API_URL) {
    return Promise.resolve({ products: [], categories: [] });
  }

  return new Promise((resolve, reject) => {
    const callbackName = `__warehouseCatalogCallback_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const callbacks = window as unknown as Record<string, ((payload: unknown) => void) | undefined>;
    const script = document.createElement("script");
    const separator = API_URL.includes("?") ? "&" : "?";
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error("The product catalog took too long to respond."));
    }, 15000);

    const cleanup = () => {
      window.clearTimeout(timeout);
      delete callbacks[callbackName];
      script.remove();
    };

    callbacks[callbackName] = (payload) => {
      cleanup();
      try {
        resolve(normalizeCatalog(payload));
      } catch (error) {
        reject(error instanceof Error ? error : new Error("Catalog unavailable."));
      }
    };
    script.onerror = () => {
      cleanup();
      reject(new Error("Could not load the store catalog. Please try again."));
    };
    script.src = `${API_URL}${separator}action=publicCatalog&callback=${callbackName}`;
    document.body.appendChild(script);
  });
}
