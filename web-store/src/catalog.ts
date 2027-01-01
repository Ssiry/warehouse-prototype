import type { StoreCatalog } from "./types";

declare global {
  interface Window {
    __warehouseCatalogCallback?: (payload: StoreCatalog) => void;
  }
}

const API_URL = import.meta.env.VITE_CATALOG_API_URL as string | undefined;

export function loadCatalog(): Promise<StoreCatalog> {
  if (!API_URL) {
    return Promise.resolve({ products: [], categories: [] });
  }

  return new Promise((resolve, reject) => {
    const callbackName = "__warehouseCatalogCallback";
    const script = document.createElement("script");
    const separator = API_URL.includes("?") ? "&" : "?";
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error("The product catalog took too long to respond."));
    }, 15000);

    const cleanup = () => {
      window.clearTimeout(timeout);
      delete window[callbackName];
      script.remove();
    };

    window[callbackName] = (payload) => {
      cleanup();
      resolve(payload);
    };
    script.onerror = () => {
      cleanup();
      reject(new Error("Could not load the store catalog. Please try again."));
    };
    script.src = `${API_URL}${separator}action=publicCatalog&callback=${callbackName}`;
    document.body.appendChild(script);
  });
}