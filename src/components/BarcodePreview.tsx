
import { useEffect, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { code128 } from "@bwip-js/react-native";
import type { DataURL } from "@bwip-js/react-native";
import { colors } from "../theme";

type Props = {
    value: string;
};

export default function BarcodePreview({ value }: Props) {
    const [barcodeImage, setBarcodeImage] = useState<DataURL | null>(null);
    const [error, setError] = useState(false);

    useEffect(() => {
        let active = true;

        async function generate() {
            if (!value.trim()) {
                setBarcodeImage(null);
                return;
            }

            try {
                setError(false);

                const result = await code128({
                    bcid: "code128",
                    text: value.trim(),
                    scale: 3,
                    height: 15,
                    includetext: false,
                    padding: 8,
                });

                if (active) setBarcodeImage(result);
            } catch (err) {
                console.error("Barcode generation failed:", err);
                if (active) {
                    setBarcodeImage(null);
                    setError(true);
                }
            }
        }

        generate();

        return () => {
            active = false;
        };
    }, [value]);

    return (
        <View style={styles.container}>
            {barcodeImage ? (
                <Image
                    source={{ uri: barcodeImage.uri }}
                    style={styles.image}
                    resizeMode="contain"
                />
            ) : (
                <Text style={styles.message}>
                    {error ? "تعذر إنشاء الباركود" : "جارٍ إنشاء الباركود..."}
                </Text>
            )}

            <Text style={styles.value}>{value}</Text>
            <Text style={styles.caption}>Code 128</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: "#FFFFFF",
        borderRadius: 10,
        padding: 12,
        alignItems: "center",
        marginTop: 12,
    },
    image: {
        width: "100%",
        height: 95,
    },
    message: {
        color: colors.muted,
        padding: 25,
        fontSize: 12,
    },
    value: {
        color: "#172B28",
        fontSize: 14,
        fontWeight: "800",
        letterSpacing: 1.5,
        marginTop: 5,
    },
    caption: {
        color: "#71817D",
        fontSize: 10,
        marginTop: 4,
    },
});
