import { Text, type TextProps, type TextStyle } from "react-native";

import { typography } from "@/theme/typography";
import { useTheme } from "@/theme/theme-provider";

type TextVariant = "heading" | "subheading" | "body" | "caption" | "label";

interface AppTextProps extends TextProps {
    variant?: TextVariant;
    color?: string;
    weight?: "regular" | "medium" | "semibold" | "bold";
    align?: TextStyle["textAlign"];
}

const variants: Record<TextVariant, TextStyle> = {
    heading: {
        fontSize: typography.fontSize["3xl"],
        lineHeight: 36,
    },
    subheading: {
        fontSize: typography.fontSize.xl,
        lineHeight: 28,
    },
    body: {
        fontSize: typography.fontSize.md,
        lineHeight: 24,
    },
    caption: {
        fontSize: typography.fontSize.xs,
        lineHeight: 18,
    },
    label: {
        fontSize: typography.fontSize.sm,
        lineHeight: 20,
    },
};

export function AppText({
    variant = "body",
    color,
    weight = "regular",
    align,
    style,
    ...props
}: AppTextProps) {
    const { theme } = useTheme();

    return (
        <Text
            {...props}
            style={[
                variants[variant],
                {
                    color: color ?? theme.colors.text,
                    fontWeight: typography.fontWeight[weight],
                    textAlign: align,
                },
                style,
            ]}
        />
    );
}
