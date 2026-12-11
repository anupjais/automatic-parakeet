import type { PropsWithChildren, ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";

import { useTheme } from "@/theme/theme-provider";

interface ScreenProps extends PropsWithChildren {
    edges?: Edge[];
    style?: StyleProp<ViewStyle>;
    header?: ReactNode;
}

export function Screen({
    children,
    edges = ["top", "left", "right"],
    style,
    header,
}: ScreenProps) {
    const { theme } = useTheme();

    return (
        <SafeAreaView
            edges={edges}
            style={[
                {
                    flex: 1,
                    backgroundColor: theme.colors.background,
                },
                style,
            ]}
        >
            {header}
            {children}
        </SafeAreaView>
    );
}
