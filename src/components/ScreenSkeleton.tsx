import styles from "../styles/src-components-ScreenSkeleton.styles";
import { useEffect, useRef } from "react";
import {
  Animated,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import { colors, radius, spacing } from "../theme";

type SkeletonVariant = "dashboard" | "list" | "detail" | "form";

export default function ScreenSkeleton({
  variant = "list",
  showHeader = true,
}: {
  variant?: SkeletonVariant;
  showHeader?: boolean;
}) {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 750,
          useNativeDriver: Platform.OS !== "web",
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 750,
          useNativeDriver: Platform.OS !== "web",
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  const block = (width: `${number}%`, height: number, style?: object) => (
    <Animated.View
      style={[styles.block, { width, height, opacity }, style]}
    />
  );

  return (
    <View
      accessibilityLabel="جارٍ تحميل المحتوى"
      accessibilityRole="progressbar"
      style={styles.screen}
    >
      {showHeader && (
        <View style={styles.header}>
          {block("22%", 48, styles.headerIcon)}
          <View style={styles.headerText}>
            {block("40%", 10)}
            {block("64%", 24)}
            {block("78%", 12)}
          </View>
        </View>
      )}

      {variant === "dashboard" ? (
        <>
          {block("100%", 176, styles.hero)}
          <View style={styles.row}>
            {block("48%", 126, styles.card)}
            {block("48%", 126, styles.card)}
          </View>
          {block("100%", 148, styles.card)}
          {block("100%", 38)}
          {block("100%", 100, styles.card)}
        </>
      ) : variant === "form" ? (
        <>
          {block("100%", 96, styles.card)}
          {block("100%", 54, styles.card)}
          {block("100%", 54, styles.card)}
          {block("100%", 54, styles.card)}
          {block("100%", 54, styles.card)}
          {block("100%", 52, styles.button)}
        </>
      ) : variant === "detail" ? (
        <>
          {block("100%", 230, styles.card)}
          {block("70%", 24)}
          {block("100%", 92, styles.card)}
          {block("100%", 112, styles.card)}
        </>
      ) : (
        <>
          {block("100%", 48, styles.card)}
          {block("100%", 64, styles.card)}
          {block("100%", 64, styles.card)}
          {block("100%", 64, styles.card)}
          {block("100%", 64, styles.card)}
        </>
      )}
    </View>
  );
}

