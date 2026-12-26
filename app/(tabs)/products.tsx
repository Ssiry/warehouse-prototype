
import { useCallback, useMemo, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import {
  Plus,
  Search,
  Package,
  ChevronLeft,
  Printer,
  ChevronDown,
  X,
  ShoppingCart,
} from "lucide-react-native";
import { useSQLiteContext } from "expo-sqlite";
import {
  Product,
  listProductsWithStock,
  getProductPhotos,
} from "../../src/db/repository";

import {
  colors,
  fonts,
  spacing,
  radius,
  typography,
  layout,
} from "../../src/theme";
import { Header } from "../../src/ui";

type ProductWithStock = Product & { stock: number };
type CartItem = {
  product_id: string;
  name: string;
  selling_price: number;
  stock: number;
  quantity: number;
};
type StockFilter = "all" | "low" | "out";
function ProductImageCarousel({ photos }: { photos: string[] }) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (photos.length === 0) {
    return (
      <View style={styles.photo}>
        <Package color={colors.teal} size={23} />
      </View>
    );
  }

  return (
    <View style={styles.photoCarousel}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        nestedScrollEnabled
        directionalLockEnabled
        style={styles.photoScroll}
        onMomentumScrollEnd={(event) => {
          const offset = event.nativeEvent.contentOffset.x;
          const index = Math.round(offset / 64);

          setActiveIndex(
            Math.max(0, Math.min(index, photos.length - 1))
          );
        }}
      >
        {photos.map((uri, index) => (
          <Image
            key={`${uri}-${index}`}
            source={{ uri }}
            style={styles.photoImage}
            resizeMode="cover"
          />
        ))}
      </ScrollView>

      {photos.length > 1 && (
        <View style={styles.photoCounter}>
          <Text style={styles.photoCounterText}>
            {activeIndex + 1}/{photos.length}
          </Text>
        </View>
      )}
    </View>
  );
}

export default function ProductsScreen() {
  const db = useSQLiteContext();

  const [items, setItems] = useState<ProductWithStock[]>([]);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("الكل");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");

  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [stockMenuOpen, setStockMenuOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartTotal = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + item.quantity * item.selling_price,
        0
      ),
    [cart]
  );

  const addToCart = (product: ProductWithStock) => {
    if (product.stock <= 0) return;

    setCart(current => {
      const existing = current.find(
        item => item.product_id === product.id
      );

      if (existing) {
        if (existing.quantity >= product.stock) return current;

        return current.map(item =>
          item.product_id === product.id
            ? { ...item, quantity: item.quantity + 1, stock: product.stock }
            : item
        );
      }

      return [
        ...current,
        {
          product_id: product.id,
          name: product.name,
          selling_price: product.selling_price,
          stock: product.stock,
          quantity: 1,
        },
      ];
    });
  };

  const openCart = () => {
    if (cart.length === 0) return;

    router.push({
      pathname: "/sale-cart",
      params: {
        cart: JSON.stringify(cart),
      },
    });
  };

  const load = useCallback(async () => {
    try {
      const products = await listProductsWithStock(db, query);
      setItems(products);
    } catch (error) {
      console.error("Failed to load products:", error);
    }
  }, [db, query]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const categories = useMemo(() => {
    const values = Array.from(
      new Set(
        items
          .map((item) => item.category?.trim())
          .filter((category): category is string => !!category)
      )
    );

    return ["الكل", ...values];
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const categoryMatch =
        selectedCategory === "الكل" ||
        item.category?.trim() === selectedCategory;

      const lowStock =
        item.minimum_stock > 0 &&
        item.stock <= item.minimum_stock;

      const stockMatch =
        stockFilter === "all"
          ? true
          : stockFilter === "low"
            ? lowStock && item.stock > 0
            : item.stock <= 0;

      return categoryMatch && stockMatch;
    });
  }, [items, selectedCategory, stockFilter]);

  const lowStockCount = items.filter(
    (item) =>
      item.minimum_stock > 0 &&
      item.stock <= item.minimum_stock &&
      item.stock > 0
  ).length;

  const outOfStockCount = items.filter(
    (item) => item.stock <= 0
  ).length;

  const openMovement = (
    productId: string,
    type: "IN" | "OUT"
  ) => {
    router.push({
      pathname: "/movement-form",
      params: {
        productId,
        type,
      },
    });
  };

  const formatMoney = (value: number) =>
    `${Number(value || 0).toLocaleString("en-US", {
      maximumFractionDigits: 2,
    })} ج.م`;

  const renderProduct = ({ item }: { item: ProductWithStock }) => {
    const lowStock =
      item.minimum_stock > 0 &&
      item.stock <= item.minimum_stock;

    return (
      <View style={styles.card}>
        <Pressable
          style={styles.productMain}
          onPress={() =>
            router.push({
              pathname: "/product-details",
              params: { id: item.id },
            })
          }
        >
          <ChevronLeft color={colors.muted} size={19} />

          <View style={styles.stockContainer}>
            <Text
              style={[
                styles.stockNumber,
                lowStock && styles.lowStockNumber,
                item.stock <= 0 && styles.outStockNumber,
              ]}
            >
              {item.stock}
            </Text>

            {item.stock <= 0 ? (
              <Text style={styles.outStockLabel}>نفد المخزون</Text>
            ) : lowStock ? (
              <Text style={styles.lowStockLabel}>مخزون منخفض</Text>
            ) : (
              <Text style={styles.availableStockLabel}>متوفر</Text>
            )}
          </View>

          <View style={styles.details}>
            <Text style={styles.name} numberOfLines={1}>
              {item.name}
            </Text>

            {!!item.category && (
              <Text style={styles.category} numberOfLines={1}>
                {item.category}
              </Text>
            )}

            <Text style={styles.meta} numberOfLines={1}>
              {item.sku ? `SKU: ${item.sku}` : "بدون SKU"}
            </Text>

            <Text style={styles.price}>
              سعر البيع: {formatMoney(item.selling_price)}
            </Text>
          </View>

          <ProductImageCarousel photos={getProductPhotos(item)} />

        </Pressable>

        <View style={styles.actions}>
          <Pressable
            style={({ pressed }) => [
              styles.addStockButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={() => openMovement(item.id, "IN")}
            accessibilityRole="button"
            accessibilityLabel={`إضافة مخزون إلى ${item.name}`}
          >
            <Plus color={colors.white} size={17} />
            <Text style={styles.actionText}>إضافة للمخزون</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.sellButton,
              item.stock <= 0 && styles.disabledButton,
              pressed && item.stock > 0 && styles.buttonPressed,
            ]}
            onPress={() => addToCart(item)}
            disabled={item.stock <= 0}
            accessibilityRole="button"
            accessibilityLabel={`إضافة ${item.name} للسلة`}
          >
            <Plus color={colors.white} size={17} />
            <Text style={styles.actionText}>إضافة للسلة</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <Pressable
      style={styles.page}
      onPress={() => {
        if (categoryMenuOpen || stockMenuOpen) {
          setCategoryMenuOpen(false);
          setStockMenuOpen(false);
        }
      }}
    >
      <View style={styles.top}>
        <Pressable
          style={styles.headerButton}
          onPress={() => router.push("/print-labels")}
        >
          <Printer color="#fff" size={19} />
        </Pressable>

        <View style={styles.headerContent}>
          <Header
            eyebrow="إدارة المخزون"
            title="المنتجات"
            subtitle={`${filteredItems.length} من ${items.length} منتج`}
          />
        </View>

        <Pressable
          style={styles.headerButton}
          onPress={() => router.push("/product-form")}
        >
          <Plus color="#fff" size={21} />
        </Pressable>
      </View>

      <View style={styles.search}>
        <Search color={colors.muted} size={19} />

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="ابحث بالاسم أو SKU أو الباركود"
          placeholderTextColor={colors.muted}
          style={styles.searchInput}
          textAlign="right"
          returnKeyType="search"
          autoCorrect={false}
        />

        {query.length > 0 && (
          <Pressable
            onPress={() => setQuery("")}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="مسح البحث"
          >
            <X color={colors.muted} size={19} />
          </Pressable>
        )}
      </View>

      <View style={styles.dropdownRow}>
        {/* Category dropdown - Right side */}
        <View style={styles.dropdownWrapper}>
          <Text style={styles.filterTitle}>التصنيف</Text>

          <Pressable
            style={styles.dropdownButton}
            onPress={() => {
              setCategoryMenuOpen(!categoryMenuOpen);
              setStockMenuOpen(false);
            }}
          >
            <ChevronDown color={colors.teal} size={17} />
            <Text style={styles.dropdownText} numberOfLines={1}>
              {selectedCategory}
            </Text>
          </Pressable>

          {categoryMenuOpen && (
            <View style={styles.dropdownMenu}>
              <ScrollView
                nestedScrollEnabled
                style={styles.dropdownScroll}
                keyboardShouldPersistTaps="handled"
              >
                {categories.map((category) => {
                  const active = selectedCategory === category;

                  return (
                    <Pressable
                      key={category}
                      style={[
                        styles.dropdownItem,
                        active && styles.dropdownItemActive,
                      ]}
                      onPress={() => {
                        setSelectedCategory(category);
                        setCategoryMenuOpen(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.dropdownItemText,
                          active && styles.dropdownItemTextActive,
                        ]}
                      >
                        {category}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>

        {/* Stock status dropdown - Left side */}
        <View style={styles.dropdownWrapper}>
          <Text style={styles.filterTitle}>حالة المخزون</Text>

          <Pressable
            style={styles.dropdownButton}
            onPress={() => {
              setStockMenuOpen(!stockMenuOpen);
              setCategoryMenuOpen(false);
            }}
          >
            <ChevronDown color={colors.teal} size={17} />
            <Text style={styles.dropdownText} numberOfLines={1}>
              {stockFilter === "all"
                ? "الكل"
                : stockFilter === "low"
                  ? "مخزون منخفض"
                  : "نفد المخزون"}
            </Text>
          </Pressable>

          {stockMenuOpen && (
            <View style={styles.dropdownMenu}>
              {[
                { value: "all", label: `الكل (${items.length})` },
                { value: "low", label: `مخزون منخفض (${lowStockCount})` },
                { value: "out", label: `نفد المخزون (${outOfStockCount})` },
              ].map((option) => {
                const active = stockFilter === option.value;

                return (
                  <Pressable
                    key={option.value}
                    style={[
                      styles.dropdownItem,
                      active && styles.dropdownItemActive,
                    ]}
                    onPress={() => {
                      setStockFilter(option.value as StockFilter);
                      setStockMenuOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownItemText,
                        active && styles.dropdownItemTextActive,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </View>

      {/* <View style={styles.summary}>
        <Text style={styles.summaryText}>
          اضغط على المنتج لعرض تفاصيله، أو استخدم الأزرار لإضافة مخزون أو تسجيل عملية بيع.
        </Text>
      </View> */}

      <FlatList
        data={filteredItems}
        keyExtractor={(item) => item.id}
        renderItem={renderProduct}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Package color={colors.muted} size={34} />
            <Text style={styles.emptyTitle}>لا توجد منتجات</Text>
            <Text style={styles.empty}>
              لا توجد نتائج تطابق البحث أو الفلاتر المحددة.
            </Text>

            <Pressable
              style={styles.resetButton}
              onPress={() => {
                setQuery("");
                setSelectedCategory("الكل");
                setStockFilter("all");
              }}
            >
              <Text style={styles.resetButtonText}>
                إعادة ضبط الفلاتر
              </Text>
            </Pressable>
          </View>
        }
      />
      {cart.length > 0 && (
        <Pressable
          style={styles.cartBar}
          onPress={openCart}
        >
          <View style={styles.cartIcon}>
            <ShoppingCart color={colors.white} size={22} />
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{cartCount}</Text>
            </View>
          </View>

          <View style={styles.cartBarDetails}>
            <Text style={styles.cartBarTitle}>مراجعة سلة البيع</Text>
            <Text style={styles.cartBarSubtitle}>
              {cartCount} قطعة · {cart.length} منتجات
            </Text>
          </View>

          <Text style={styles.cartBarTotal}>
            {formatMoney(cartTotal)}
          </Text>
        </Pressable>
      )}
    </Pressable>
  );
}


const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },

  top: {
    paddingHorizontal: spacing.screen,
    paddingTop: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },

  headerContent: {
    flex: 1,
  },

  headerButton: {
    backgroundColor: colors.primary,
    width: layout.iconButtonSize,
    height: layout.iconButtonSize,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.md,
  },

  search: {
    marginHorizontal: spacing.screen,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    minHeight: 52,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },

  searchInput: {
    flex: 1,
    height: 50,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: typography.body,
    writingDirection: "rtl",
  },

  filterSection: {
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },

  filterRow: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
  },

  filterChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },

  activeFilterChip: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },

  filterText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
  },

  activeFilterText: {
    color: colors.white,
  },

  summary: {
    marginHorizontal: spacing.screen,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },

  summaryText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
    lineHeight: 21,
  },

  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxxl,
  },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },

  productMain: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 72,
  },

  photo: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },

  details: {
    flex: 1,
    alignItems: "flex-end",
    minWidth: 0,
  },

  name: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.subtitle,
    textAlign: "right",
    width: "100%",
  },

  category: {
    color: colors.primary,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.xs,
    textAlign: "right",
  },

  meta: {
    color: colors.muted,
    fontFamily: fonts.english,
    fontSize: typography.caption,
    marginTop: spacing.xs,
    textAlign: "right",
  },

  price: {
    color: colors.dark,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.sm,
    textAlign: "right",
  },

  stockContainer: {
    alignItems: "center",
    minWidth: 58,
  },

  stockNumber: {
    color: colors.primary,
    fontFamily: fonts.english,
    fontSize: typography.title,
  },

  stockUnit: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    marginTop: spacing.xs,
  },

  lowStockNumber: {
    color: colors.warning,
  },

  lowStockLabel: {
    color: colors.warning,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    marginTop: spacing.xs,
  },

  outStockNumber: {
    color: colors.danger,
  },

  outStockLabel: {
    color: colors.danger,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    marginTop: spacing.xs,
  },

  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },

  addStockButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },

  sellButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.md,
    backgroundColor: colors.dark,
    alignItems: "center",
    justifyContent: "center",
  },

  disabledButton: {
    opacity: 0.35,
  },

  actionText: {
    color: colors.white,
    fontFamily: fonts.body,
    fontSize: typography.body,
  },

  emptyContainer: {
    alignItems: "center",
    padding: spacing.xxxl,
    gap: spacing.md,
  },

  emptyTitle: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.heading,
  },

  empty: {
    color: colors.muted,
    fontFamily: fonts.body,
    textAlign: "center",
    fontSize: typography.body,
    lineHeight: 24,
  },

  resetButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    marginTop: spacing.sm,
  },

  resetButtonText: {
    color: colors.white,
    fontFamily: fonts.body,
    fontSize: typography.body,
  },

  dropdownRow: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: spacing.md,
    marginHorizontal: spacing.screen,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    zIndex: 20,
  },

  dropdownWrapper: {
    flex: 1,
    position: "relative",
    zIndex: 20,
  },

  filterTitle: {
    color: colors.dark,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
    marginBottom: spacing.sm,
  },

  dropdownButton: {
    minHeight: 46,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },

  dropdownText: {
    flex: 1,
    color: colors.dark,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
    writingDirection: "rtl",
  },

  dropdownMenu: {
    position: "absolute",
    top: 72,
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.xs,
    zIndex: 100,
    elevation: 8,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },

  dropdownScroll: {
    maxHeight: 190,
  },

  dropdownItem: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "flex-end",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },

  dropdownItemActive: {
    backgroundColor: colors.tealSoft,
  },

  dropdownItemText: {
    color: colors.dark,
    fontFamily: fonts.body,
    fontSize: typography.body,
    textAlign: "right",
    writingDirection: "rtl",
  },

  dropdownItemTextActive: {
    color: colors.primary,
  },

  photoCarousel: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    overflow: "hidden",
    position: "relative",
  },

  photoScroll: {
    width: 64,
    height: 64,
  },

  photoImage: {
    width: 64,
    height: 64,
  },

  photoCounter: {
    position: "absolute",
    bottom: spacing.xs,
    right: spacing.xs,
    backgroundColor: "rgba(40,22,16,0.75)",
    borderRadius: radius.sm,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
  },

  photoCounterText: {
    color: colors.white,
    fontFamily: fonts.english,
    fontSize: typography.caption,
  },
  availableStockLabel: {
    color: colors.success,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    marginTop: spacing.xs,
  },
  buttonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },
  cartBar: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    marginTop: spacing.xs,
    padding: spacing.md,
    minHeight: 70,
    backgroundColor: colors.dark,
    borderRadius: radius.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },

  cartIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  cartBadge: {
    position: "absolute",
    top: -5,
    right: -5,
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
  },

  cartBadgeText: {
    color: colors.dark,
    fontFamily: fonts.english,
    fontSize: 10,
  },

  cartBarDetails: {
    flex: 1,
    alignItems: "flex-end",
  },

  cartBarTitle: {
    color: colors.white,
    fontFamily: fonts.heading,
    fontSize: typography.subtitle,
  },

  cartBarSubtitle: {
    color: colors.secondary,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    marginTop: 3,
  },

  cartBarTotal: {
    color: colors.white,
    fontFamily: fonts.heading,
    fontSize: typography.body,
  },
});
