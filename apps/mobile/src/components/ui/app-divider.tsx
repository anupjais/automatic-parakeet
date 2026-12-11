import { View, StyleSheet, type ViewProps } from "react-native";

import { useTheme } from "@/theme/theme-provider";

interface AppDividerProps extends ViewProps {
    inset?: number;
    thickness?: number;
}

export function AppDivider({
    inset = 0,
    thickness = 1,
    style,
    ...props
}: AppDividerProps) {
    const { theme } = useTheme();

    return (
        <View
            {...props}
            style={[
                styles.divider,
                {
                    marginHorizontal: inset,
                    height: thickness,
                    backgroundColor: theme.colors.border,
                },
                style,
            ]}
        />
    );
}

const styles = StyleSheet.create({
    divider: {
        width: "100%",
    },
});
