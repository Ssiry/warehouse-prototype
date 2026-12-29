import { StyleSheet } from "react-native";

const colors = {
  background: "#281610",
  surface: "#382218",
  primary: "#C56930",
  gold: "#E9B162",
  cream: "#F8F7F2",
  muted: "#C8B8A8",
};

export default StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    paddingVertical: 36,
  },
  content: {
    width: "100%",
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  brandBlock: {
    alignItems: "center",
    marginBottom: 34,
  },
  name: {
    color: colors.cream,
    fontSize: 25,
    fontWeight: "900",
    letterSpacing: 3.2,
  },
  englishCaption: {
    color: colors.gold,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 2.4,
    marginTop: 8,
  },
  logoStage: {
    width: 218,
    height: 218,
    alignItems: "center",
    justifyContent: "center",
  },
  logoGlow: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: colors.primary,
  },
  logo: {
    width: 176,
    height: 176,
    alignItems: "center",
    justifyContent: "center",
  },
  footer: {
    alignItems: "center",
    marginTop: 34,
  },
  slogan: {
    color: colors.cream,
    fontSize: 17,
    fontWeight: "700",
    textAlign: "center",
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginTop: 17,
  },
  loadingDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.gold,
  },
  loadingText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "500",
  },
  version: {
    color: "#8D7666",
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 1.8,
  },
});
