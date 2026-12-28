import { create } from "zustand";

export type CartItem = {
  product_id: string;
  name: string;
  selling_price: number;
  stock: number;
  quantity: number;
};

type CartStore = {
  cart: CartItem[];
  setCart: (update: CartItem[] | ((current: CartItem[]) => CartItem[])) => void;
  clearCart: () => void;
};

export const useCartStore = create<CartStore>((set) => ({
  cart: [],
  setCart: (update) =>
    set((state) => ({
      cart: typeof update === "function" ? update(state.cart) : update,
    })),
  clearCart: () => set({ cart: [] }),
}));
