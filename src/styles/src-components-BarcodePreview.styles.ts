import { StyleSheet } from "react-native";
import { colors, fonts, layout, radius, spacing, typography } from "../theme";

export default StyleSheet.create({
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
