import styles from "../../src/styles/app-tabs-products.styles";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  Plus,
  Search,
  Package,
  ChevronDown,
  X,
  ScanLine,
  ChevronRight,
} from "lucide-react-native";
import { useSQLiteContext } from "expo-sqlite";
import {
  Product,
  listProductsWithStock,
  getProductPhotos,
} from "../../src/db/repository";
import { useCartStore } from "../../src/store/cart";

import {
  colors,
} from "../../src/theme";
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
  const params = useLocalSearchParams<{ barcode?: string }>();

  const [items, setItems] = useState<ProductWithStock[]>([]);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("الكل");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");

  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [stockMenuOpen, setStockMenuOpen] = useState(false);
  const setCart = useCartStore((state) => state.setCart);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  };


  useEffect(() => {
    if (typeof params.barcode === "string" && params.barcode.trim()) {
      setQuery(params.barcode.trim());
    }
  }, [params.barcode]);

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
          <ChevronRight color={colors.muted} size={19} />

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
              <Text style={styles.outStockLabel}>نفد </Text>
            ) : lowStock ? (
              <Text style={styles.lowStockLabel}> منخفض</Text>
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

            {/* <Text style={styles.meta} numberOfLines={1}>
              {item.sku ? `SKU: ${item.sku}` : "بدون SKU"}
            </Text> */}

            <Text style={styles.price}>
              {formatMoney(item.selling_price)}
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
        <View style={styles.headerContent}>
          <Header
            eyebrow="إدارة المخزون"
            title="المنتجات"
            subtitle={''}
            icon={
              <Package color={colors.primary} size={21} />
            }
          />
        </View>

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

        <Pressable
          onPress={() => router.push({
            pathname: "/(tabs)/scan",
            params: { returnTo: "/(tabs)/products", searchMode: "1" },
          })}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="البحث باستخدام QR"
        >
          <ScanLine color={colors.primary} size={20} />
        </Pressable>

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
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={colors.teal}
            colors={[colors.teal]}
          />
        }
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
    </Pressable>
  );
}


