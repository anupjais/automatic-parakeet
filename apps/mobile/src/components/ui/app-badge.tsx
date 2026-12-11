import { StyleSheet, View } from "react-native";

import { AppText } from "./app-text";
import { radius } from "@/theme/radius";
import { spacing } from "@/theme/spacing";
import { useTheme } from "@/theme/theme-provider";

type BadgeVariant = "neutral" | "success" | "warning" | "error" | "info";

interface AppBadgeProps {
    label: string;
    variant?: BadgeVariant;
}

export function AppBadge({ label, variant = "neutral" }: AppBadgeProps) {
    const { theme } = useTheme();

    const variants = {
        neutral: {
            backgroundColor: theme.colors.surfaceSecondary,
            color: theme.colors.textSecondary,
        },
        success: {
            backgroundColor: "#EAF5EF",
            color: theme.colors.success,
        },
        warning: {
            backgroundColor: "#FBF2E3",
            color: theme.colors.warning,
        },
        error: {
            backgroundColor: "#FBECEC",
            color: theme.colors.error,
        },
        info: {
            backgroundColor: "#EAF1F9",
            color: theme.colors.info,
        },
    };

    const colors = variants[variant];

    return (
        <View
            style={[styles.badge, { backgroundColor: colors.backgroundColor }]}
        >
            <AppText variant="caption" weight="semibold" color={colors.color}>
                {label}
            </AppText>
        </View>
    );
}

const styles = StyleSheet.create({
    badge: {
        alignSelf: "flex-start",
        paddingHorizontal: spacing[3],
        paddingVertical: spacing[1],
        borderRadius: radius.full,
    },
});
