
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

} from "lucide-react-native";
import { useSQLiteContext } from "expo-sqlite";
import {
  Product,
  listProducts,
  getStockByProduct,
  getProductPhotos,
} from "../../src/db/repository";

import { colors } from "../../src/theme";
import { Header } from "../../src/ui";

type ProductWithStock = Product & { stock: number };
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
        style={styles.photoScroll}
        onMomentumScrollEnd={(event) => {
          const offset = event.nativeEvent.contentOffset.x;
          const index = Math.round(offset / 58);
          setActiveIndex(Math.min(index, photos.length - 1));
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

  const load = useCallback(async () => {
    try {
      const products = await listProducts(db, query);

      const withStock = await Promise.all(
        products.map(async (product) => ({
          ...product,
          stock: await getStockByProduct(db, product.id),
        }))
      );

      setItems(withStock);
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
            ) : null}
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
            style={styles.addStockButton}
            onPress={() => openMovement(item.id, "IN")}
          >
            <Plus color="#fff" size={17} />
            <Text style={styles.actionText}>إضافة للمخزون</Text>
          </Pressable>

          <Pressable
            style={[
              styles.sellButton,
              item.stock <= 0 && styles.disabledButton,
            ]}
            onPress={() => openMovement(item.id, "OUT")}
            disabled={item.stock <= 0}
          >
            <Text style={styles.actionText}>بيع</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.page}>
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
        <Search color={colors.muted} size={18} />

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="ابحث بالاسم أو SKU أو الباركود"
          placeholderTextColor={colors.muted}
          style={styles.searchInput}
          textAlign="right"
        />
      </View>

      {/* <View style={styles.filterSection}>
        <Text style={styles.filterTitle}>حالة المخزون</Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            style={[
              styles.filterChip,
              stockFilter === "all" && styles.activeFilterChip,
            ]}
            onPress={() => setStockFilter("all")}
          >
            <Text
              style={[
                styles.filterText,
                stockFilter === "all" && styles.activeFilterText,
              ]}
            >
              الكل ({items.length})
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.filterChip,
              stockFilter === "low" && styles.activeFilterChip,
            ]}
            onPress={() => setStockFilter("low")}
          >
            <Text
              style={[
                styles.filterText,
                stockFilter === "low" && styles.activeFilterText,
              ]}
            >
              مخزون منخفض ({lowStockCount})
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.filterChip,
              stockFilter === "out" && styles.activeFilterChip,
            ]}
            onPress={() => setStockFilter("out")}
          >
            <Text
              style={[
                styles.filterText,
                stockFilter === "out" && styles.activeFilterText,
              ]}
            >
              نفد المخزون ({outOfStockCount})
            </Text>
          </Pressable>
        </ScrollView>
      </View> */}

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
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },

  top: {
    paddingHorizontal: 20,
    paddingTop: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },

  headerContent: {
    flex: 1,
  },

  headerButton: {
    backgroundColor: colors.teal,
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },

  search: {
    marginHorizontal: 20,
    marginTop: 18,
    marginBottom: 10,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 13,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 9,
  },

  searchInput: {
    flex: 1,
    height: 46,
    color: colors.text,
    fontSize: 13,
    writingDirection: "rtl",
  },

  filterSection: {
    marginTop: 7,
    marginBottom: 5,
  },

  // filterTitle: {
  //   color: colors.text,
  //   fontSize: 11,
  //   fontWeight: "800",
  //   textAlign: "right",
  //   marginHorizontal: 20,
  //   marginBottom: 8,
  // },

  filterRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 20,
  },

  filterChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },

  activeFilterChip: {
    backgroundColor: colors.teal,
    borderColor: colors.teal,
  },

  filterText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
  },

  activeFilterText: {
    color: "#fff",
  },

  summary: {
    marginHorizontal: 20,
    marginTop: 7,
    marginBottom: 10,
  },

  summaryText: {
    color: colors.muted,
    fontSize: 11,
    textAlign: "right",
    lineHeight: 18,
  },

  list: {
    paddingHorizontal: 16,
    paddingBottom: 30,
  },

  card: {
    backgroundColor: colors.surface,
    borderRadius: 17,
    marginBottom: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },

  productMain: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },

  photo: {
    width: 58,
    height: 58,
    borderRadius: 13,
    backgroundColor: colors.tealSoft,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },

  // photoImage: {
  //   width: "100%",
  //   height: "100%",
  // },

  details: {
    flex: 1,
    alignItems: "flex-end",
    minWidth: 0,
  },

  name: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
    textAlign: "right",
    width: "100%",
  },

  category: {
    color: colors.teal,
    fontSize: 11,
    marginTop: 4,
    textAlign: "right",
  },

  meta: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 3,
    textAlign: "right",
  },

  price: {
    color: colors.text,
    fontSize: 10,
    fontWeight: "700",
    marginTop: 5,
    textAlign: "right",
  },

  stockContainer: {
    alignItems: "center",
    minWidth: 55,
  },

  stockNumber: {
    color: colors.teal,
    fontWeight: "900",
    fontSize: 19,
  },

  stockUnit: {
    color: colors.muted,
    fontSize: 9,
    marginTop: 2,
  },

  lowStockNumber: {
    color: colors.orange,
  },

  lowStockLabel: {
    color: colors.orange,
    fontSize: 8,
    fontWeight: "700",
    marginTop: 3,
  },

  outStockNumber: {
    color: "#dc2626",
  },

  outStockLabel: {
    color: "#dc2626",
    fontSize: 8,
    fontWeight: "700",
    marginTop: 3,
  },

  actions: {
    flexDirection: "row",
    gap: 9,
    marginTop: 13,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },

  addStockButton: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    backgroundColor: colors.teal,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  sellButton: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    backgroundColor: colors.orange,
    alignItems: "center",
    justifyContent: "center",
  },

  disabledButton: {
    opacity: 0.35,
  },

  actionText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
  },

  emptyContainer: {
    alignItems: "center",
    padding: 35,
    gap: 9,
  },

  emptyTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "700",
  },

  empty: {
    color: colors.muted,
    textAlign: "center",
    fontSize: 12,
    lineHeight: 20,
  },

  resetButton: {
    backgroundColor: colors.teal,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 8,
  },

  resetButtonText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
  },
  dropdownRow: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: 10,
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 12,
    zIndex: 20,
  },

  dropdownWrapper: {
    flex: 1,
    position: "relative",
    zIndex: 20,
  },

  filterTitle: {
    color: colors.text,
    fontSize: 11,
    fontWeight: "800",
    textAlign: "right",
    marginBottom: 7,
  },

  dropdownButton: {
    height: 43,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 10,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 5,
  },

  dropdownText: {
    flex: 1,
    color: colors.text,
    fontSize: 11,
    fontWeight: "700",
    textAlign: "right",
    writingDirection: "rtl",
  },

  dropdownMenu: {
    position: "absolute",
    top: 69,
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 5,
    zIndex: 100,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },

  dropdownScroll: {
    maxHeight: 190,
  },

  dropdownItem: {
    minHeight: 40,
    justifyContent: "center",
    alignItems: "flex-end",
    paddingHorizontal: 12,
    paddingVertical: 9,
  },

  dropdownItemActive: {
    backgroundColor: colors.tealSoft,
  },

  dropdownItemText: {
    color: colors.text,
    fontSize: 11,
    textAlign: "right",
    writingDirection: "rtl",
  },

  dropdownItemTextActive: {
    color: colors.teal,
    fontWeight: "800",
  },
  photoCarousel: {
    width: 58,
    height: 58,
    borderRadius: 13,
    backgroundColor: colors.tealSoft,
    overflow: "hidden",
    position: "relative",
  },

  photoScroll: {
    width: 58,
    height: 58,
  },

  photoImage: {
    width: 58,
    height: 58,
  },

  photoCounter: {
    position: "absolute",
    bottom: 3,
    right: 3,
    backgroundColor: "rgba(0,0,0,0.7)",
    borderRadius: 7,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },

  photoCounterText: {
    color: "#fff",
    fontSize: 8,
    fontWeight: "800",
  },
});
