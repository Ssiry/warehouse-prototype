import { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Logo from "../../assets/svg/Logo";
import styles from "../styles/src-components-BrandSplash.styles";

export default function BrandSplash() {
  const entrance = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(entrance, {
      toValue: 1,
      duration: 850,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 850,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    pulseAnimation.start();

    return () => pulseAnimation.stop();
  }, [entrance, pulse]);

  const logoScale = entrance.interpolate({
    inputRange: [0, 1],
    outputRange: [0.82, 1],
  });
  const logoOpacity = entrance;
  const glowOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.18, 0.55],
  });
  const glowScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.92, 1.12],
  });

  return (
    <View style={styles.screen}>
      <View style={styles.content}>
        <Animated.View
          style={[
            styles.brandBlock,
            {
              opacity: logoOpacity,
              transform: [
                {
                  translateY: entrance.interpolate({
                    inputRange: [0, 1],
                    outputRange: [14, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <Text style={styles.name}>FLASH LIGHT</Text>
          <Text style={styles.englishCaption}>WAREHOUSE MANAGEMENT</Text>
        </Animated.View>

        <View style={styles.logoStage}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.logoGlow,
              {
                opacity: glowOpacity,
                transform: [{ scale: glowScale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.logo,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          >
            <Logo width={154} height={154} />
          </Animated.View>
        </View>

        <Animated.View
          style={[
            styles.footer,
            {
              opacity: logoOpacity,
              transform: [
                {
                  translateY: entrance.interpolate({
                    inputRange: [0, 1],
                    outputRange: [10, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <Text style={styles.slogan}>إدارة مستودعك بسهولة</Text>
          <View style={styles.loadingRow}>
            <Animated.View
              style={[styles.loadingDot, { opacity: glowOpacity }]}
            />
            <Text style={styles.loadingText}>جاري تجهيز مستودعك</Text>
          </View>
        </Animated.View>
      </View>
      <Text style={styles.version}>FLASH LIGHT · INVENTORY</Text>
    </View>
  );
}
