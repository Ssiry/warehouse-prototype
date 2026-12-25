
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts, spacing, radius, typography } from "./theme";

export function Header({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return (
    <View style={styles.header}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}

export function SectionTitle({ title }: { title: string }) {
  return <Text style={styles.section}>{title}</Text>;
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function MetricCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: ReactNode;
}) {
  return (
    <View style={styles.metric}>
      <View style={styles.metricTop}>
        <Text style={styles.metricLabel}>{label}</Text>
        {icon}
      </View>

      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: spacing.xxl,
    alignItems: "flex-end",
  },

  eyebrow: {
    color: colors.primary,
    fontFamily: fonts.english,
    fontSize: typography.caption,
    letterSpacing: 0.5,
    textAlign: "right",
  },

  title: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.display,
    marginTop: spacing.sm,
    textAlign: "right",
    lineHeight: 42,
  },

  subtitle: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.body,
    marginTop: spacing.xs,
    textAlign: "right",
    lineHeight: 24,
  },

  section: {
    color: colors.dark,
    fontFamily: fonts.heading,
    fontSize: typography.heading,
    marginBottom: spacing.md,
    textAlign: "right",
    lineHeight: 30,
  },

  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },

  metric: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    minHeight: 108,
  },

  metricTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  metricLabel: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: typography.small,
    textAlign: "right",
    flex: 1,
    lineHeight: 21,
  },

  metricValue: {
    color: colors.primary,
    fontFamily: fonts.english,
    fontSize: typography.title,
    marginTop: spacing.lg,
    textAlign: "right",
  },
});
