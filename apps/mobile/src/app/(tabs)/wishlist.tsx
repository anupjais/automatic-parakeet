import { Screen } from "@/components/layout";
import { AppText } from "@/components/ui";
import { useTheme } from "@/theme/theme-provider";
import { spacing } from "@/theme/spacing";
import { View } from "react-native";

export default function WishlistScreen() {
    const { theme } = useTheme();

    return (
        <Screen>
            <View style={{ flex: 1, padding: spacing[4], gap: spacing[2] }}>
                <AppText variant="heading" weight="bold">
                    My Wishlist
                </AppText>
                <AppText color={theme.colors.textSecondary}>
                    Your saved products will appear here.
                </AppText>
            </View>
        </Screen>
    );
}
