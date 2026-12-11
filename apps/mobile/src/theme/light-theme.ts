import { colors } from "./colors";

export const lightTheme = {
    mode: "light" as const,

    colors: {
        background: colors.neutral[50],
        surface: colors.neutral[0],
        surfaceSecondary: colors.neutral[100],

        primary: colors.navy[900],
        primaryForeground: colors.neutral[0],

        accent: colors.gold[500],
        accentForeground: colors.navy[900],

        text: colors.neutral[900],
        textSecondary: colors.neutral[600],
        textMuted: colors.neutral[400],

        border: colors.neutral[200],

        success: colors.semantic.success,
        warning: colors.semantic.warning,
        error: colors.semantic.error,
        info: colors.semantic.info,
    },
} as const;
