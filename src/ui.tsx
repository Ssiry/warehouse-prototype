import styles from "./styles/src-ui.styles";
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { fonts, spacing, radius, typography } from "./theme";

export function Header({
  eyebrow,
  title,
  subtitle,
  icon,
  accessory,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  icon?: ReactNode;
  accessory?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.headerActions}>
        {icon ? <View style={styles.headerIcon}>{icon}</View> : null}
        {accessory}
      </View>
      <View style={styles.headerText}>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={
          subtitle === '' ? { display: 'none' } :
            styles.subtitle
        }>{subtitle}</Text>
      </View>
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

