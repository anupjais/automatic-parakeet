import { Platform, type ViewStyle } from "react-native";

export const shadows: Record<string, ViewStyle> = {
    none: {},

    sm: Platform.select({
        ios: {
            shadowColor: "#000000",
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.06,
            shadowRadius: 2,
        },
        android: {
            elevation: 1,
        },
        default: {},
    })!,

    md: Platform.select({
        ios: {
            shadowColor: "#000000",
            shadowOffset: { width: 0, height: 3 },
            shadowOpacity: 0.08,
            shadowRadius: 6,
        },
        android: {
            elevation: 3,
        },
        default: {},
    })!,

    lg: Platform.select({
        ios: {
            shadowColor: "#000000",
            shadowOffset: { width: 0, height: 5 },
            shadowOpacity: 0.12,
            shadowRadius: 10,
        },
        android: {
            elevation: 6,
        },
        default: {},
    }),
};
