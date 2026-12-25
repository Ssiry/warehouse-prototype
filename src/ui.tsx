
import { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "./theme";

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
    marginBottom: 22,
    alignItems: "flex-end",
  },
  eyebrow: {
    color: colors.teal,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
    textAlign: "right",
  },
  title: {
    color: colors.text,
    fontSize: 29,
    fontWeight: "800",
    marginTop: 7,
    textAlign: "right",
  },
  subtitle: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 5,
    textAlign: "right",
  },
  section: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 12,
    textAlign: "right",
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  metric: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 14,
    minHeight: 100,
  },
  metricTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  metricLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "600",
    textAlign: "right",
    flex: 1,
  },
  metricValue: {
    color: colors.text,
    fontSize: 25,
    fontWeight: "800",
    marginTop: 13,
    textAlign: "right",
  },
});
