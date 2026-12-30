import styles from "../styles/src-components-QuickActions.styles";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Keyboard,
  PanResponder,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { router, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSQLiteContext } from "expo-sqlite";
import { Plus, Printer, ScanLine, X } from "lucide-react-native";
import { colors, fonts, radius, spacing, typography } from "../theme";
import ResponsiveModal from "./ResponsiveModal";

function isStoredPosition(value: unknown): value is { x: number; y: number } {
  return (
    typeof value === "object" &&
    value !== null &&
    "x" in value &&
    typeof value.x === "number" &&
    "y" in value &&
    typeof value.y === "number"
  );
}

export default function QuickActions() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const db = useSQLiteContext();
  const { width, height } = useWindowDimensions();
  const frameWidth = Math.min(width, 768);
  const fabSize = 58;
  const [open, setOpen] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [position, setPosition] = useState({
    x: frameWidth - spacing.lg - fabSize,
    y: height - insets.bottom - 88 - fabSize,
  });
  const positionRef = useRef(position);
  const dragStart = useRef(position);
  const dragged = useRef(false);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => {
      setKeyboardVisible(true);
      setOpen(false);
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const clampPosition = (candidate: { x: number; y: number }) => ({
      x: Math.max(8, Math.min(frameWidth - fabSize - 8, candidate.x)),
      y: Math.max(insets.top + 8, Math.min(height - insets.bottom - fabSize - 8, candidate.y)),
    });
    db.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_settings WHERE key = ?",
      "quick_actions_position"
    ).then((row) => {
      if (!active) return;
      if (!row) {
        const next = clampPosition(positionRef.current);
        positionRef.current = next;
        setPosition(next);
        return;
      }
      try {
        const saved: unknown = JSON.parse(row.value);
        if (!isStoredPosition(saved)) return;
        const next = clampPosition(saved);
        positionRef.current = next;
        setPosition(next);
      } catch (error) {
        console.error("Could not read the saved quick actions position:", error);
      }
    }).catch((error: unknown) => {
      console.error("Could not load the saved quick actions position:", error);
    });
    return () => { active = false; };
  }, [db, fabSize, frameWidth, height, insets.bottom, insets.top]);

  const savePosition = useCallback((next: { x: number; y: number }) => {
    db.runAsync(
      "INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
      "quick_actions_position",
      JSON.stringify(next)
    ).catch((error: unknown) => {
      console.error("Could not save the quick actions position:", error);
    });
  }, [db]);

  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, gesture) =>
      Math.abs(gesture.dx) > 3 || Math.abs(gesture.dy) > 3,
    onPanResponderGrant: () => {
      dragged.current = false;
      dragStart.current = positionRef.current;
    },
    onPanResponderMove: (_, gesture) => {
      if (Math.abs(gesture.dx) > 5 || Math.abs(gesture.dy) > 5) {
        dragged.current = true;
      }
      const next = {
        x: Math.max(8, Math.min(frameWidth - fabSize - 8, dragStart.current.x + gesture.dx)),
        y: Math.max(insets.top + 8, Math.min(height - insets.bottom - fabSize - 8, dragStart.current.y + gesture.dy)),
      };
      positionRef.current = next;
      setPosition(next);
    },
    onPanResponderRelease: () => {
      if (dragged.current) {
        savePosition(positionRef.current);
      } else {
        setOpen(true);
      }
    },
  }), [frameWidth, fabSize, height, insets.bottom, insets.top, savePosition]);

  const go = (path: "/product-form" | "/print-labels" | "/(tabs)/scan") => {
    setOpen(false);
    router.push(path);
  };

  return (
    <>
      {!keyboardVisible && (
        pathname !== "/sale-cart" &&
        pathname !== "/cart" &&
        pathname !== "/sale-details" && (
          <View
            {...panResponder.panHandlers}
            accessibilityRole="button"
            accessibilityLabel="اسحب لتحريك زر الإجراءات السريعة أو اضغط لفتحه"
            style={[styles.fab, { left: position.x, top: position.y }]}
          >
            <Plus size={22} color={colors.white} />
          </View>
        )
      )}

      <ResponsiveModal
        visible={open}
        onRequestClose={() => setOpen(false)}
        variant="sheet"
        contentStyle={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}
      >
        <View style={{
          width: "100%",
          alignSelf: "stretch"
        }}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>إجراءات سريعة</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="إغلاق"
              onPress={() => setOpen(false)}
              style={styles.closeButton}
            >
              <X size={19} color={colors.dark} />
            </Pressable>
          </View>

          <QuickAction
            icon={<ScanLine size={21} color={colors.primary} />}
            title="مسح QR أو باركود"
            subtitle="فتح منتج أو فاتورة باستخدام الرمز"
            onPress={() => go("/(tabs)/scan")}
          />
          <QuickAction
            icon={<Printer size={21} color={colors.primary} />}
            title="طباعة ملصقات"
            subtitle="اختيار منتج وتجهيز ملصقات QR"
            onPress={() => go("/print-labels")}
          />
          <QuickAction
            icon={<Plus size={21} color={colors.primary} />}
            title="إضافة منتج"
            subtitle="تسجيل منتج جديد في المخزون"
            onPress={() => go("/product-form")}
          />
        </View>
      </ResponsiveModal>
    </>
  );
}

function QuickAction({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
    >
      <View style={styles.actionIcon}>{icon}</View>
      <View style={styles.actionText}>
        <Text style={styles.actionTitle}>{title}</Text>
        <Text style={styles.actionSubtitle}>{subtitle}</Text>
      </View>
    </Pressable>
  );
}

