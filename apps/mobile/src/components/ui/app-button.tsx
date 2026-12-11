import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    type PressableProps,
    type ViewStyle,
} from "react-native";

import { AppText } from "./app-text";
import { radius } from "@/theme/radius";
import { spacing } from "@/theme/spacing";
import { useTheme } from "@/theme/theme-provider";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost";

type ButtonSize = "small" | "medium" | "large";

interface AppButtonProps extends Omit<PressableProps, "style"> {
    title: string;
    variant?: ButtonVariant;
    size?: ButtonSize;
    loading?: boolean;
    fullWidth?: boolean;
    style?: ViewStyle;
}

export function AppButton({
    title,
    variant = "primary",
    size = "medium",
    loading = false,
    disabled = false,
    fullWidth = false,
    style,
    ...props
}: AppButtonProps) {
    const { theme } = useTheme();

    const backgroundColor = {
        primary: theme.colors.primary,
        secondary: theme.colors.surfaceSecondary,
        outline: "transparent",
        ghost: "transparent",
    }[variant];

    const textColor = {
        primary: theme.colors.primaryForeground,
        secondary: theme.colors.text,
        outline: theme.colors.primary,
        ghost: theme.colors.primary,
    }[variant];

    const paddingVertical = {
        small: spacing[2],
        medium: spacing[3],
        large: spacing[4],
    }[size];

    return (
        <Pressable
            {...props}
            disabled={disabled || loading}
            style={({ pressed }) => [
                styles.button,
                {
                    backgroundColor,
                    paddingVertical,
                    borderColor: theme.colors.primary,
                    borderWidth: variant === "outline" ? 1 : 0,
                    opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
                    width: fullWidth ? "100%" : undefined,
                },
                style,
            ]}
        >
            {loading ? (
                <ActivityIndicator color={textColor} />
            ) : (
                <AppText variant="label" weight="semibold" color={textColor}>
                    {title}
                </AppText>
            )}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: {
        minHeight: 44,
        paddingHorizontal: spacing[5],
        borderRadius: radius.md,
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "row",
    },
});
