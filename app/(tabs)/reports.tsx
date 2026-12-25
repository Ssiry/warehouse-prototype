
import { useCallback, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronLeft, ChevronRight, CalendarDays, X } from "lucide-react-native";

import {
  getDashboard,
  DashboardData,
} from "../../src/db/repository";

import {
  colors,
  fonts,
  spacing,
  radius,
  typography,
  layout,
} from "../../src/theme";
import { Header, SectionTitle } from "../../src/ui";

type Period = "day" | "month" | "year";

type FinancialData = {
  inventoryCost: number;
  potentialRevenue: number;
};

type PeriodData = {
  incoming: number;
  outgoing: number;
  salesRevenue: number;
  costOfSales: number;
  grossProfit: number;
  unpricedSales: number;
  transactions: number;
};

type StockValueRow = {
  purchase_price: number;
  selling_price: number;
  stock: number;
};

const emptyPeriod: PeriodData = {
  incoming: 0,
  outgoing: 0,
  salesRevenue: 0,
  costOfSales: 0,
  grossProfit: 0,
  unpricedSales: 0,
  transactions: 0,
};

const emptyFinancials: FinancialData = {
  inventoryCost: 0,
  potentialRevenue: 0,
};

const periodLabels: Record<Period, string> = {
  day: "يومي",
  month: "شهري",
  year: "سنوي",
};

function money(value: number) {
  return `${value.toLocaleString("en-EG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ج.م`;
}

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getPeriodRange(date: Date, period: Period) {
  const start = new Date(date);
  const end = new Date(date);

  if (period === "day") {
    start.setHours(0, 0, 0, 0);
    end.setDate(end.getDate() + 1);
    end.setHours(0, 0, 0, 0);
  } else if (period === "month") {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);

    end.setMonth(end.getMonth() + 1, 1);
    end.setHours(0, 0, 0, 0);
  } else {
    start.setMonth(0, 1);
    start.setHours(0, 0, 0, 0);

    end.setFullYear(end.getFullYear() + 1, 0, 1);
    end.setHours(0, 0, 0, 0);
  }

  return {
    start: start.toISOString(),
    end: end.toISOString(),
  };
}

function getPeriodTitle(date: Date, period: Period) {
  if (period === "day") {
    return date.toLocaleDateString("ar-EG", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  if (period === "month") {
    return date.toLocaleDateString("ar-EG", {
      month: "long",
      year: "numeric",
    });
  }

  return date.getFullYear().toLocaleString("ar-EG");
}

function movePeriod(date: Date, period: Period, direction: number) {
  const next = new Date(date);

  if (period === "day") {
    next.setDate(next.getDate() + direction);
  } else if (period === "month") {
    next.setDate(1);
    next.setMonth(next.getMonth() + direction);
  } else {
    next.setFullYear(next.getFullYear() + direction);
  }

  return next;
}

function SummaryCard({
  label,
  value,
  description,
  accent,
}: {
  label: string;
  value: string;
  description: string;
  accent: string;
}) {
  return (
    <View style={styles.summaryCard}>
      <View style={[styles.summaryAccent, { backgroundColor: accent }]} />
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryDescription}>{description}</Text>
    </View>
  );
}

function ReportRow({
  label,
  value,
  valueColor,
}: {
  label: string;
  value: string;
  valueColor?: string;
}) {
  return (
    <View style={styles.reportRow}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text
        style={[
          styles.rowValue,
          valueColor ? { color: valueColor } : null,
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

export default function ReportsScreen() {
  const db = useSQLiteContext();

  const [period, setPeriod] = useState<Period>("day");
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [popupVisible, setPopupVisible] = useState(false);

  const [data, setData] = useState<DashboardData>({
    products: 0,
    totalUnits: 0,
    lowStock: 0,
    movementsToday: 0,
    recent: [],
  });

  const [periodData, setPeriodData] =
    useState<PeriodData>(emptyPeriod);

  const [financials, setFinancials] =
    useState<FinancialData>(emptyFinancials);

  const [loading, setLoading] = useState(false);

  const range = useMemo(
    () => getPeriodRange(selectedDate, period),
    [selectedDate, period]
  );

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const [
        dashboard,
        stockRows,
        movementSummary,
      ] = await Promise.all([
        getDashboard(db),

        db.getAllAsync<StockValueRow>(
          `SELECT
            p.purchase_price,
            p.selling_price,
            COALESCE(SUM(
              CASE
                WHEN m.type = 'IN' THEN m.quantity
                WHEN m.type = 'OUT' THEN -m.quantity
                WHEN m.type = 'ADJUSTMENT' THEN m.quantity
                ELSE 0
              END
            ), 0) AS stock
           FROM products p
           LEFT JOIN stock_movements m ON m.product_id = p.id
           WHERE p.is_active = 1
           GROUP BY p.id`
        ),

        db.getFirstAsync<{
          incoming: number;
          outgoing: number;
          salesRevenue: number;
          costOfSales: number;
          unpricedSales: number;
          transactions: number;
        }>(
          `SELECT
            COALESCE(SUM(
              CASE WHEN type = 'IN' THEN quantity ELSE 0 END
            ), 0) AS incoming,

            COALESCE(SUM(
              CASE WHEN type = 'OUT' THEN quantity ELSE 0 END
            ), 0) AS outgoing,

            COALESCE(SUM(
              CASE
                WHEN type = 'OUT'
                  AND purchase_price IS NOT NULL
                  AND selling_price IS NOT NULL
                THEN quantity * selling_price
                ELSE 0
              END
            ), 0) AS salesRevenue,

            COALESCE(SUM(
              CASE
                WHEN type = 'OUT'
                  AND purchase_price IS NOT NULL
                  AND selling_price IS NOT NULL
                THEN quantity * purchase_price
                ELSE 0
              END
            ), 0) AS costOfSales,

            COALESCE(SUM(
              CASE
                WHEN type = 'OUT'
                  AND (
                    purchase_price IS NULL
                    OR selling_price IS NULL
                  )
                THEN quantity
                ELSE 0
              END
            ), 0) AS unpricedSales,

            COUNT(*) AS transactions

           FROM stock_movements
           WHERE created_at >= ? AND created_at < ?`,
          range.start,
          range.end
        ),
      ]);

      setData(dashboard);

      const inventoryCost = stockRows.reduce(
        (sum, product) =>
          sum + product.stock * product.purchase_price,
        0
      );

      const potentialRevenue = stockRows.reduce(
        (sum, product) =>
          sum + product.stock * product.selling_price,
        0
      );

      const salesRevenue = movementSummary?.salesRevenue ?? 0;
      const costOfSales = movementSummary?.costOfSales ?? 0;

      setFinancials({
        inventoryCost,
        potentialRevenue,
      });

      setPeriodData({
        incoming: movementSummary?.incoming ?? 0,
        outgoing: movementSummary?.outgoing ?? 0,
        salesRevenue,
        costOfSales,
        grossProfit: salesRevenue - costOfSales,
        unpricedSales: movementSummary?.unpricedSales ?? 0,
        transactions: movementSummary?.transactions ?? 0,
      });
    } catch (error) {
      console.error("Failed to load reports:", error);
    } finally {
      setLoading(false);
    }
  }, [db, range.start, range.end]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const today = localDateString(new Date());
  const selectedDay = localDateString(selectedDate);
  const isCurrentPeriod =
    period === "day"
      ? selectedDay === today
      : period === "month"
        ? selectedDate.getFullYear() === new Date().getFullYear() &&
        selectedDate.getMonth() === new Date().getMonth()
        : selectedDate.getFullYear() === new Date().getFullYear();

  const isProfitable = periodData.grossProfit >= 0;

  const choosePeriod = (nextPeriod: Period) => {
    setPeriod(nextPeriod);
    setPopupVisible(false);
  };

  const goToToday = () => {
    setSelectedDate(new Date());
    setPeriod("day");
    setPopupVisible(false);
  };

  const goToCurrentMonth = () => {
    setSelectedDate(new Date());
    setPeriod("month");
    setPopupVisible(false);
  };

  const goToCurrentYear = () => {
    setSelectedDate(new Date());
    setPeriod("year");
    setPopupVisible(false);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Header
          eyebrow="إدارة المستودع"
          title="التقارير والتحليلات"
          subtitle="تابع الأداء المالي وحركة المخزون"
        />

        {/* Period navigation */}
        <View style={styles.periodPanel}>
          <View style={styles.periodTabs}>
            {(["day", "month", "year"] as Period[]).map(item => {
              const active = period === item;

              return (
                <Pressable
                  key={item}
                  onPress={() => choosePeriod(item)}
                  style={[
                    styles.periodTab,
                    active && styles.periodTabActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.periodTabText,
                      active && styles.periodTabTextActive,
                    ]}
                  >
                    {periodLabels[item]}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.dateNavigation}>
            <Pressable
              onPress={() =>
                setSelectedDate(current =>
                  movePeriod(current, period, -1)
                )
              }
              style={styles.arrowButton}
              hitSlop={8}
            >
              {/* MARK:- Left
               */}
              <ChevronLeft size={21} color={colors.text} />
            </Pressable>

            <Pressable
              style={styles.dateButton}
              onPress={() => setPopupVisible(true)}
            >
              <CalendarDays
                size={17}
                color={colors.teal}
              />
              <Text style={styles.dateText}>
                {getPeriodTitle(selectedDate, period)}
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                setSelectedDate(current =>
                  movePeriod(current, period, 1)
                )
              }
              style={styles.arrowButton}
              hitSlop={8}
              disabled={isCurrentPeriod}
            >
              <ChevronRight
                size={21}
                color={isCurrentPeriod ? colors.border : colors.text}
              />
            </Pressable>
          </View>

          <View style={styles.periodFooter}>
            <Text style={styles.periodFooterText}>
              {isCurrentPeriod
                ? "الفترة الحالية"
                : `عرض التقرير ${periodLabels[period]}`}
            </Text>

            {!isCurrentPeriod && (
              <Pressable onPress={goToToday}>
                <Text style={styles.todayLink}>العودة لليوم</Text>
              </Pressable>
            )}
          </View>
        </View>

        {/* Period activity */}
        {/* <SectionTitle title="ملخص الفترة المحددة" /> */}

        <View style={styles.summaryGrid}>
          <SummaryCard
            label="الكميات المضافة"
            value={`+${periodData.incoming.toLocaleString("en-EG")}`}
            description="إضافة للمخزون"
            accent={colors.teal}
          />

          <SummaryCard
            label="الكميات المباعة"
            value={`−${periodData.outgoing.toLocaleString("en-EG")}`}
            description="بيع من المخزون"
            accent={colors.orange}
          />

          <SummaryCard
            label="إيرادات المبيعات"
            value={money(periodData.salesRevenue)}
            description="إجمالي المبيعات"
            accent={colors.teal}
          />

          <SummaryCard
            label="عدد الحركات"
            value={periodData.transactions.toLocaleString("en-EG")}
            description="عمليات مسجلة"
            accent="#64748B"
          />
        </View>

        {/* Profit */}
        <View style={styles.profitCard}>
          <View style={styles.profitHeader}>

            <View style={styles.profitBadge}>
              <Text style={styles.profitBadgeText}>
                {isProfitable ? "ربح" : "خسارة"}
              </Text>
            </View>
            <View>
              <Text style={styles.profitEyebrow}>
                إجمالي الربح
              </Text>
              <Text style={styles.profitCaption}>
                خلال الفترة المحددة
              </Text>
            </View>
          </View>

          <Text style={styles.profitValue}>
            {money(periodData.grossProfit)}
          </Text>

          <View style={styles.profitDivider} />

          <View style={styles.profitDetails}>
            <View style={styles.profitDetail}>
              <Text style={styles.profitDetailLabel}>
                الإيرادات
              </Text>
              <Text style={styles.profitDetailValue}>
                {money(periodData.salesRevenue)}
              </Text>
            </View>

            <View style={styles.profitDetail}>
              <Text style={styles.profitDetailLabel}>
                تكلفة المبيعات
              </Text>
              <Text style={styles.profitDetailValue}>
                {money(periodData.costOfSales)}
              </Text>
            </View>
          </View>

          {periodData.unpricedSales > 0 && (
            <View style={styles.profitWarning}>
              <Text style={styles.profitWarningText}>
                توجد {periodData.unpricedSales} كمية مباعة بدون أسعار محفوظة،
                ولم تدخل في حساب الأرباح.
              </Text>
            </View>
          )}
        </View>

        {/* Current inventory */}
        <SectionTitle title="قيمة المخزون الحالي" />

        <View style={styles.inventoryCard}>
          <ReportRow
            label="تكلفة المخزون"
            value={money(financials.inventoryCost)}
          />

          <Divider />

          <ReportRow
            label="قيمة البيع المتوقعة"
            value={money(financials.potentialRevenue)}
            valueColor={colors.teal}
          />

          <Text style={styles.infoText}>
            هذه القيم تمثل المخزون الحالي وليست مقيدة بالفترة الزمنية المختارة.
          </Text>
        </View>

        {/* Stock overview */}
        <SectionTitle title="الحالة الحالية للمخزون" />

        <View style={styles.inventoryCard}>
          <View style={styles.currentStats}>
            <View style={styles.currentStat}>
              <Text style={styles.currentStatLabel}>
                المنتجات النشطة
              </Text>
              <Text style={styles.currentStatValue}>
                {data.products.toLocaleString("en-EG")}
              </Text>
            </View>

            <View style={styles.currentStat}>
              <Text style={styles.currentStatLabel}>
                إجمالي الكمية
              </Text>
              <Text style={styles.currentStatValue}>
                {data.totalUnits.toLocaleString("en-EG")}
              </Text>
            </View>

            <View style={styles.currentStat}>
              <Text style={styles.currentStatLabel}>
                مخزون منخفض
              </Text>
              <Text
                style={[
                  styles.currentStatValue,
                  {
                    color:
                      data.lowStock > 0
                        ? colors.warning
                        : colors.teal,
                  },
                ]}
              >
                {data.lowStock.toLocaleString("en-EG")}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.stockStatus,
              data.lowStock > 0
                ? styles.stockStatusWarning
                : styles.stockStatusGood,
            ]}
          >
            <Text
              style={[
                styles.stockStatusText,
                {
                  color:
                    data.lowStock > 0
                      ? colors.warning
                      : colors.teal,
                },
              ]}
            >
              {data.lowStock > 0
                ? "يوجد مخزون يحتاج إلى إعادة التوريد"
                : "جميع المنتجات ضمن مستوى المخزون المحدد"}
            </Text>
          </View>
        </View>

        <Text style={styles.footer}>
          يتم تحديث التقارير تلقائياً عند فتح الصفحة أو تغيير الفترة.
        </Text>
      </ScrollView>

      {/* Period popup */}
      <Modal
        visible={popupVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPopupVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setPopupVisible(false)}
        >
          <Pressable
            style={styles.popup}
            onPress={() => { }}
          >
            <View style={styles.popupHeader}>
              <View>
                <Text style={styles.popupTitle}>
                  الانتقال إلى فترة
                </Text>
                <Text style={styles.popupSubtitle}>
                  اختر الفترة التي تريد عرض تقريرها
                </Text>
              </View>

              <Pressable
                onPress={() => setPopupVisible(false)}
                style={styles.closeButton}
              >
                <X size={19} color={colors.text} />
              </Pressable>
            </View>

            <Text style={styles.popupSectionTitle}>
              الفترات السريعة
            </Text>

            <Pressable
              style={styles.popupOption}
              onPress={goToToday}
            >
              <View style={styles.popupOptionIcon}>
                <CalendarDays size={19} color={colors.teal} />
              </View>
              <View style={styles.popupOptionText}>
                <Text style={styles.popupOptionTitle}>اليوم</Text>
                <Text style={styles.popupOptionDescription}>
                  عرض تقرير اليوم الحالي
                </Text>
              </View>
              <ChevronLeft size={18} color={colors.muted} />
            </Pressable>

            <Pressable
              style={styles.popupOption}
              onPress={goToCurrentMonth}
            >
              <View style={styles.popupOptionIcon}>
                <CalendarDays size={19} color={colors.teal} />
              </View>
              <View style={styles.popupOptionText}>
                <Text style={styles.popupOptionTitle}>هذا الشهر</Text>
                <Text style={styles.popupOptionDescription}>
                  عرض تقرير الشهر الحالي
                </Text>
              </View>
              <ChevronLeft size={18} color={colors.muted} />
            </Pressable>

            <Pressable
              style={styles.popupOption}
              onPress={goToCurrentYear}
            >
              <View style={styles.popupOptionIcon}>
                <CalendarDays size={19} color={colors.teal} />
              </View>
              <View style={styles.popupOptionText}>
                <Text style={styles.popupOptionTitle}>هذه السنة</Text>
                <Text style={styles.popupOptionDescription}>
                  عرض تقرير السنة الحالية
                </Text>
              </View>
              <ChevronLeft size={18} color={colors.muted} />
            </Pressable>

            <Divider />

            <Text style={styles.popupCurrentLabel}>
              الفترة المعروضة حالياً
            </Text>

            <Text style={styles.popupCurrentValue}>
              {getPeriodTitle(selectedDate, period)}
            </Text>

            <Pressable
              style={styles.popupDone}
              onPress={() => setPopupVisible(false)}
            >
              <Text style={styles.popupDoneText}>
                تم
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}


const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
  },

  periodPanel: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginTop: spacing.md,
    marginBottom: spacing.xxl,
  },
  periodTabs: {
    flexDirection: "row",
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.xs,
    gap: spacing.xs,
  },
  periodTab: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
  },
  periodTabActive: {
    backgroundColor: colors.primary,
  },
  periodTabText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
  },
  periodTabTextActive: {
    color: colors.white,
    fontFamily: fonts.heading,
  },
  dateNavigation: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.lg,
  },
  arrowButton: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  dateButton: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  dateText: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.subtitle,
    textAlign: "center",
  },
  periodFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  periodFooterText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.caption,
  },
  todayLink: {
    color: colors.primary,
    fontFamily: fonts.heading,
    fontSize: typography.small,
  },

  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
    marginBottom: spacing.xxl,
  },
  summaryCard: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryAccent: {
    width: 28,
    height: 4,
    borderRadius: radius.full,
    alignSelf: "flex-end",
    marginBottom: spacing.md,
  },
  summaryLabel: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
  },
  summaryValue: {
    color: colors.dark,
    fontFamily: fonts.english,
    fontSize: typography.heading,
    textAlign: "right",
    marginTop: spacing.sm,
    writingDirection: "ltr",
  },
  summaryDescription: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    textAlign: "right",
    marginTop: spacing.xs,
  },

  profitCard: {
    backgroundColor: colors.dark,
    borderRadius: radius.xl,
    padding: spacing.xl,
    marginBottom: spacing.xxl,
  },
  profitHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  profitEyebrow: {
    color: colors.white,
    fontFamily: fonts.heading,
    fontSize: typography.subtitle,
    textAlign: "right",
  },
  profitCaption: {
    color: "#E9D9CE",
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.xs,
    textAlign: "right",
  },
  profitBadge: {
    backgroundColor: "rgba(233,177,98,0.18)",
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  profitBadgeText: {
    color: colors.secondary,
    fontFamily: fonts.heading,
    fontSize: typography.small,
  },
  profitValue: {
    color: colors.white,
    fontFamily: fonts.english,
    fontSize: typography.title,
    marginTop: spacing.xxl,
    marginBottom: spacing.xl,
    textAlign: "right",
    writingDirection: "ltr",
  },
  profitDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  profitDetails: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: spacing.lg,
    gap: spacing.md,
  },
  profitDetail: {
    flex: 1,
  },
  profitDetailLabel: {
    color: "#E9D9CE",
    fontFamily: fonts.body,
    fontSize: typography.caption,
    textAlign: "right",
  },
  profitDetailValue: {
    color: colors.white,
    fontFamily: fonts.english,
    fontSize: typography.body,
    marginTop: spacing.sm,
    textAlign: "right",
    writingDirection: "ltr",
  },
  profitWarning: {
    backgroundColor: "rgba(255,255,255,0.10)",
    padding: spacing.md,
    borderRadius: radius.md,
    marginTop: spacing.lg,
  },
  profitWarningText: {
    color: "#F1E5DD",
    fontFamily: fonts.body,
    fontSize: typography.small,
    lineHeight: 21,
    textAlign: "right",
  },

  inventoryCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    marginBottom: spacing.xxl,
  },
  reportRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.lg,
  },
  rowLabel: {
    flex: 1,
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
  },
  rowValue: {
    color: colors.dark,
    fontFamily: fonts.english,
    fontSize: typography.body,
    textAlign: "left",
    writingDirection: "ltr",
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  infoText: {
    color: colors.muted,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.md,
    fontFamily: fonts.body,
    fontSize: typography.small,
    lineHeight: 21,
    textAlign: "right",
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },

  currentStats: {
    flexDirection: "row",
    paddingVertical: spacing.lg,
    gap: spacing.sm,
  },
  currentStat: {
    flex: 1,
    alignItems: "center",
  },
  currentStatLabel: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    textAlign: "center",
  },
  currentStatValue: {
    color: colors.dark,
    fontFamily: fonts.english,
    fontSize: typography.heading,
    marginTop: spacing.md,
  },
  stockStatus: {
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.md,
  },
  stockStatusWarning: {
    backgroundColor: "#FFF3E8",
  },
  stockStatusGood: {
    backgroundColor: colors.successSoft,
  },
  stockStatusText: {
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "center",
  },

  footer: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    textAlign: "center",
    marginTop: spacing.xs,
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(40,22,16,0.52)",
    justifyContent: "center",
    padding: spacing.xl,
  },
  popup: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    elevation: 10,
  },
  popupHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.xxl,
  },
  popupTitle: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.heading,
    textAlign: "right",
  },
  popupSubtitle: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.sm,
    textAlign: "right",
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  popupSectionTitle: {
    color: colors.muted,
    fontFamily: fonts.heading,
    fontSize: typography.small,
    textAlign: "right",
    marginBottom: spacing.md,
  },
  popupOption: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  popupOptionIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.tealSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  popupOptionText: {
    flex: 1,
  },
  popupOptionTitle: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.body,
    textAlign: "right",
  },
  popupOptionDescription: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    marginTop: spacing.xs,
    textAlign: "right",
  },
  popupCurrentLabel: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.caption,
    textAlign: "center",
    marginTop: spacing.xl,
  },
  popupCurrentValue: {
    color: colors.dark,
    fontFamily: fonts.english,
    fontSize: typography.body,
    textAlign: "center",
    marginTop: spacing.sm,
  },
  popupDone: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
    marginTop: spacing.xl,
  },
  popupDoneText: {
    color: colors.white,
    fontFamily: fonts.heading,
    fontSize: typography.body,
  },
});
