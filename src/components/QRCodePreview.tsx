
import React from "react";
import { View, StyleSheet } from "react-native";
import QRCode from "react-native-qrcode-svg";

type QRCodePreviewProps = {
    productId: string;
    size?: number;
};

export default function QRCodePreview({
    productId,
    size = 180,
}: QRCodePreviewProps) {
    const value = `warehouse://product/${productId}`;

    return (
        <View style={styles.container}>
            <QRCode
                value={value}
                size={size}
                color="#111827"
                backgroundColor="#FFFFFF"
                quietZone={10}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: "center",
        justifyContent: "center",
        padding: 12,
        backgroundColor: "#FFFFFF",
        borderRadius: 12,
    },
});

