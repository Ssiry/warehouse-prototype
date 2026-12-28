import styles from "../styles/src-components-AppAlert.styles";
import { useEffect, useState } from "react";
import {
  Alert as NativeAlert,
  Pressable,
  Text,
  View,
  type AlertButton,
} from "react-native";
import { AlertCircle, Check, X } from "lucide-react-native";
import ResponsiveModal from "./ResponsiveModal";
import { colors } from "../theme";

type AppAlertOptions = {
  cancelable?: boolean;
  onDismiss?: () => void;
};

type AlertRequest = {
  title: string;
  message?: string;
  buttons: AlertButton[];
  options?: AppAlertOptions;
};

type AlertHandler = (request: AlertRequest) => void;

let activeAlertHandler: AlertHandler | null = null;

export const Alert = {
  alert(
    title: string,
    message?: string,
    buttons?: AlertButton[],
    options?: AppAlertOptions
  ) {
    const request = {
      title,
      message,
      buttons: buttons?.length ? buttons : [{ text: "حسنًا" }],
      options,
    };

    if (activeAlertHandler) {
      activeAlertHandler(request);
    } else {
      NativeAlert.alert(title, message, buttons, options);
    }
  },
};

export function AppAlertPresenter() {
  const [request, setRequest] = useState<AlertRequest | null>(null);

  useEffect(() => {
    activeAlertHandler = setRequest;
    return () => {
      if (activeAlertHandler === setRequest) activeAlertHandler = null;
    };
  }, []);

  const dismiss = () => {
    const onDismiss = request?.options?.onDismiss;
    setRequest(null);
    onDismiss?.();
  };

  const pressButton = (button: AlertButton) => {
    setRequest(null);
    button.onPress?.();
  };

  return (
    <ResponsiveModal
      visible={request !== null}
      onRequestClose={() => {
        if (request?.options?.cancelable !== false) dismiss();
      }}
      contentStyle={styles.card}
    >
      {request && (
        <View>
          <View style={styles.header}>
            <View style={styles.icon}>
              <AlertCircle size={23} color={colors.primary} />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="إغلاق"
              onPress={dismiss}
              style={styles.closeButton}
            >
              <X size={18} color={colors.muted} />
            </Pressable>
          </View>

          <Text style={styles.title}>{request.title}</Text>
          {!!request.message && (
            <Text style={styles.message}>{request.message}</Text>
          )}

          <View style={styles.actions}>
            {request.buttons.map((button, index) => {
              const destructive = button.style === "destructive";
              const cancel = button.style === "cancel";
              const preferred = button.isPreferred;
              return (
                <Pressable
                  key={`${button.text || "action"}-${index}`}
                  accessibilityRole="button"
                  onPress={() => pressButton(button)}
                  style={({ pressed }) => [
                    styles.action,
                    destructive && styles.destructiveAction,
                    cancel && styles.cancelAction,
                    preferred && styles.preferredAction,
                    pressed && styles.pressed,
                  ]}
                >
                  {preferred && <Check size={16} color={colors.white} />}
                  <Text
                    style={[
                      styles.actionText,
                      destructive && styles.destructiveText,
                      cancel && styles.cancelText,
                      preferred && styles.preferredText,
                    ]}
                  >
                    {button.text || "حسنًا"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </ResponsiveModal>
  );
}

