import styles from "../styles/src-components-ResponsiveModal.styles";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
  useWindowDimensions,
} from "react-native";
import { colors, radius, spacing } from "../theme";

type ResponsiveModalProps = {
  visible: boolean;
  onRequestClose: () => void;
  children: React.ReactNode;
  variant?: "sheet" | "dialog";
  contentStyle?: StyleProp<ViewStyle>;
};

export default function ResponsiveModal({
  visible,
  onRequestClose,
  children,
  variant = "dialog",
  contentStyle,
}: ResponsiveModalProps) {
  const { width, height } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 768;
  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      return;
    }

    if (!mounted) return;

    const animation = Animated.timing(progress, {
      toValue: 0,
      duration: 180,
      useNativeDriver: Platform.OS !== "web",
    });
    animation.start(({ finished }) => {
      if (finished) setMounted(false);
    });
    return () => animation.stop();
  }, [visible, mounted, progress]);

  useEffect(() => {
    if (!mounted || !visible) return;

    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 220,
      useNativeDriver: Platform.OS !== "web",
    });
    animation.start();
    return () => animation.stop();
  }, [mounted, visible, progress]);

  const sheet = variant === "sheet" && !isDesktop;

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onRequestClose}
    >
      <View
        style={[
          styles.root,
          sheet ? styles.rootSheet : styles.rootDialog,
          isDesktop && styles.rootDesktop,
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[styles.backdrop, { opacity: progress }]}
        />
        <Pressable
          accessible={false}
          style={StyleSheet.absoluteFill}
          onPress={onRequestClose}
        />
        <Animated.View
          style={[
            styles.panel,
            sheet ? styles.sheetPanel : styles.dialogPanel,
            isDesktop && styles.desktopPanel,
            {
              maxHeight: Math.max(0, height - 32),
              opacity: progress,
              transform: [
                {
                  translateY: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [sheet ? 24 : 10, 0],
                  }),
                },
              ],
            },
            contentStyle,
          ]}
        >
          <View onStartShouldSetResponder={() => true}>{children}</View>
        </Animated.View>
      </View>
    </Modal>
  );
}

