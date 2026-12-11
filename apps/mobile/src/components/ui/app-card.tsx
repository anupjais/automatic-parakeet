import { View, StyleSheet, type ViewProps } from "react-native";

import { radius } from "@/theme/radius";
import { spacing } from "@/theme/spacing";
import { useTheme } from "@/theme/theme-provider";

interface AppCardProps extends ViewProps {
    elevated?: boolean;
}

export function AppCard({
    children,
    elevated = false,
    style,
    ...props
}: AppCardProps) {
    const { theme } = useTheme();

    return (
        <View
            {...props}
            style={[
                styles.card,
                {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                    borderWidth: elevated ? 0 : 1,
                },
                elevated && styles.elevated,
                style,
            ]}
        >
            {children}
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        padding: spacing[4],
        borderRadius: radius.lg,
    },
    elevated: {
        elevation: 2,
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 6,
    },
});
