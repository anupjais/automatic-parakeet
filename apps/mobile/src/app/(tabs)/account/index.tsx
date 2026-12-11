import { Alert, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { Screen } from "@/components/layout";
import { AppText } from "@/components/ui";
import { useAuth } from "@/features/auth/auth-context";
import { useTheme } from "@/theme/theme-provider";
import { spacing } from "@/theme/spacing";

const menuItems = [
    {
        title: "My Orders",
        icon: "receipt-outline",
        route: "/(tabs)/account/orders",
    },
    {
        title: "My Cart",
        icon: "cart-outline",
        route: "/(tabs)/account/cart",
    },
    {
        title: "Browse Products",
        icon: "grid-outline",
        route: "/(tabs)/account/products",
    },
] as const;

export default function AccountScreen() {
    const { theme } = useTheme();
    const { user, isLoading, signOut } = useAuth();

    async function handleLogout() {
        Alert.alert("Sign out", "Are you sure you want to sign out?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Sign out",
                style: "destructive",
                onPress: async () => {
                    try {
                        await signOut();
                        router.replace("/login");
                    } catch {
                        Alert.alert(
                            "Sign out",
                            "Your local session was cleared, but the server logout could not be confirmed.",
                        );
                        router.replace("/login");
                    }
                },
            },
        ]);
    }

    if (isLoading) {
        return (
            <Screen style={styles.container}>
                <AppText>Loading account...</AppText>
            </Screen>
        );
    }

    if (!user) {
        return (
            <Screen style={styles.container}>
                <View style={styles.header}>
                    <AppText variant="heading" weight="bold">
                        My Account
                    </AppText>
                    <AppText color={theme.colors.textSecondary}>
                        Sign in to manage your account, orders and wishlist.
                    </AppText>
                </View>

                <Pressable
                    style={[
                        styles.primaryButton,
                        { backgroundColor: theme.colors.primary },
                    ]}
                    onPress={() => router.replace("/login")}
                >
                    <AppText
                        color={theme.colors.primaryForeground}
                        weight="semibold"
                    >
                        Sign in
                    </AppText>
                </Pressable>

                <Pressable
                    style={styles.registerButton}
                    onPress={() => router.replace("/register")}
                >
                    <AppText weight="semibold" color={theme.colors.primary}>
                        Create an account
                    </AppText>
                </Pressable>
            </Screen>
        );
    }

    return (
        <Screen style={styles.container}>
            <View style={styles.header}>
                <AppText variant="heading" weight="bold">
                    My Account
                </AppText>

                <AppText color={theme.colors.textSecondary}>
                    Manage your shopping account.
                </AppText>
            </View>

            <View
                style={[
                    styles.profileCard,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.border,
                    },
                ]}
            >
                <View
                    style={[
                        styles.avatar,
                        { backgroundColor: theme.colors.primary },
                    ]}
                >
                    <AppText
                        color={theme.colors.primaryForeground}
                        variant="subheading"
                        weight="bold"
                    >
                        {user.name.charAt(0).toUpperCase()}
                    </AppText>
                </View>

                <View style={styles.profileDetails}>
                    <AppText weight="semibold">{user.name}</AppText>
                    <AppText
                        variant="caption"
                        color={theme.colors.textSecondary}
                    >
                        {user.email}
                    </AppText>
                </View>
            </View>

            <AppText variant="subheading" weight="semibold">
                Your activity
            </AppText>

            <View
                style={[
                    styles.menu,
                    {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.border,
                    },
                ]}
            >
                {menuItems.map((item, index) => (
                    <Pressable
                        key={item.title}
                        style={[
                            styles.menuItem,
                            index !== menuItems.length - 1 && {
                                borderBottomWidth: StyleSheet.hairlineWidth,
                                borderBottomColor: theme.colors.border,
                            },
                        ]}
                        onPress={() => router.navigate(item.route)}
                    >
                        <Ionicons
                            name={item.icon}
                            size={21}
                            color={theme.colors.text}
                        />

                        <AppText style={styles.menuTitle}>{item.title}</AppText>

                        <Ionicons
                            name="chevron-forward"
                            size={18}
                            color={theme.colors.textMuted}
                        />
                    </Pressable>
                ))}
            </View>

            <Pressable
                style={[
                    styles.logoutButton,
                    { borderColor: theme.colors.error },
                ]}
                onPress={handleLogout}
            >
                <Ionicons
                    name="log-out-outline"
                    size={20}
                    color={theme.colors.error}
                />
                <AppText color={theme.colors.error} weight="semibold">
                    Sign out
                </AppText>
            </Pressable>
        </Screen>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: spacing[5],
        gap: spacing[4],
    },
    header: {
        gap: spacing[2],
        marginBottom: spacing[2],
    },
    profileCard: {
        flexDirection: "row",
        alignItems: "center",
        padding: spacing[4],
        borderWidth: 1,
        borderRadius: 14,
        gap: spacing[3],
    },
    avatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: "center",
        justifyContent: "center",
    },
    profileDetails: {
        flex: 1,
        gap: spacing[1],
    },
    menu: {
        borderWidth: 1,
        borderRadius: 14,
        overflow: "hidden",
    },
    menuItem: {
        minHeight: 58,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: spacing[4],
        gap: spacing[3],
    },
    menuTitle: {
        flex: 1,
    },
    primaryButton: {
        minHeight: 48,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
    },
    registerButton: {
        minHeight: 44,
        alignItems: "center",
        justifyContent: "center",
    },
    logoutButton: {
        minHeight: 48,
        borderWidth: 1,
        borderRadius: 10,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: spacing[2],
        marginTop: spacing[2],
    },
});
