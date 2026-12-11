import { colors } from "./colors";

export const darkTheme = {
    mode: "dark" as const,

    colors: {
        background: "#101820",
        surface: "#192635",
        surfaceSecondary: "#223244",

        primary: colors.gold[500],
        primaryForeground: colors.navy[900],

        accent: colors.gold[300],
        accentForeground: colors.navy[900],

        text: "#F5F4F0",
        textSecondary: "#B5BAC2",
        textMuted: "#858D98",

        border: "#344354",

        success: colors.semantic.success,
        warning: colors.semantic.warning,
        error: colors.semantic.error,
        info: colors.semantic.info,
    },
} as const;
