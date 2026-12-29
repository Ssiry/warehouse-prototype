import styles from "../styles/src-components-BrandSplash.styles";
import { StyleSheet, Text, View } from "react-native";
import Logo from "../../assets/svg/Logo"
// import { colors, fonts, spacing, typography } from "../theme";

export default function BrandSplash() {
  return (
    <View style={styles.screen}>
      <Text style={styles.name}>FLASH LIGHT</Text>
      <Text style={styles.slogan}>إدارة مستودعك بسهولة</Text>
      <View style={styles.logo}>
        <Logo width={148} height={148} />
      </View>
    </View>
  );
}

