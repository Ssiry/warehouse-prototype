import styles from "../../src/styles/app-tabs-reports.styles";
import { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronLeft, ChevronRight, CalendarDays, X, ChartNoAxesCombined } from "lucide-react-native";

import {
  getDashboard,
  DashboardData,
} from "../../src/db/repository";

import {
  colors,

} from "../../src/theme";
import { Header, SectionTitle } from "../../src/ui";
import ResponsiveModal from "../../src/components/ResponsiveModal";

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
    inventoryCost: 0,
    potentialRevenue: 0,
    todaySalesRevenue: 0,
    todayCostOfSales: 0,
    todayGrossProfit: 0,
    todayUnpricedSales: 0,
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
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Header
          eyebrow="إدارة المستودع"
          title="التقارير والتحليلات"
          subtitle="تابع الأداء المالي وحركة المخزون"
          icon={<ChartNoAxesCombined color={colors.primary} size={24} />}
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

              <ChevronRight size={21} color={colors.text} />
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
              <ChevronLeft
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
        <SectionTitle title="ملخص الفترة المحددة" />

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
            label="قيمة البيع المتوقعة"
            value={money(financials.potentialRevenue)}
            valueColor={colors.teal}
          />
          <Divider />
          <ReportRow
            label="تكلفة المخزون"
            value={money(financials.inventoryCost)}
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
      <ResponsiveModal
        visible={popupVisible}
        onRequestClose={() => setPopupVisible(false)}
        contentStyle={styles.popup}
      >
        <View>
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
        </View>
      </ResponsiveModal>
    </SafeAreaView>
  );
}


