import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Pressable,
    RefreshControl,
    StyleSheet,
    View,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Screen } from "@/components/layout";
import { AppButton, AppCard, AppText } from "@/components/ui";
import { useAuth } from "@/features/auth/auth-context";
import { getUserOrders } from "@/features/orders/services/order-service";
import type { OrderSummary } from "@/features/orders/types";
import { useTheme } from "@/theme/theme-provider";
import { spacing } from "@/theme/spacing";

export default function OrdersScreen() {
    const { theme } = useTheme();
    const { accessToken, isLoading: authLoading } = useAuth();
    const [orders, setOrders] = useState<OrderSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const loadOrders = useCallback(async () => {
        if (!accessToken) {
            setOrders([]);
            setLoading(false);
            return;
        }

        try {
            setError(null);
            const result = await getUserOrders(accessToken);
            setOrders(result.data);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load your orders.",
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [accessToken]);

    useEffect(() => {
        if (!authLoading) {
            void loadOrders();
        }
    }, [authLoading, loadOrders]);

    const formatPrice = (price: string | number) =>
        `₹${Number(price).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })}`;

    const formatStatus = (status: string) =>
        status.charAt(0) + status.slice(1).toLowerCase().replaceAll("_", " ");

    if (authLoading || loading) {
        return (
            <Screen>
                <View style={styles.center}>
                    <ActivityIndicator color={theme.colors.primary} />
                    <AppText color={theme.colors.textSecondary}>
                        Loading your orders...
                    </AppText>
                </View>
            </Screen>
        );
    }

    if (!accessToken) {
        return (
            <Screen>
                <View style={styles.center}>
                    <Ionicons
                        name="lock-closed-outline"
                        size={48}
                        color={theme.colors.textMuted}
                    />
                    <AppText variant="subheading" weight="semibold">
                        Sign in to view your orders
                    </AppText>
                    <AppButton
                        title="Sign in"
                        onPress={() => router.push("/(auth)/login")}
                    />
                </View>
            </Screen>
        );
    }

    return (
        <Screen>
            <FlatList
                data={orders}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.content}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => {
                            setRefreshing(true);
                            void loadOrders();
                        }}
                        tintColor={theme.colors.primary}
                    />
                }
                ListHeaderComponent={
                    <View style={styles.header}>
                        <AppText variant="heading" weight="bold">
                            My Orders
                        </AppText>
                        <AppText color={theme.colors.textSecondary}>
                            Track and manage your orders here.
                        </AppText>
                    </View>
                }
                renderItem={({ item }) => (
                    <AppCard style={styles.orderCard}>
                        <View style={styles.orderHeader}>
                            <View style={styles.orderTitle}>
                                <AppText weight="semibold">
                                    Order {item.orderNumber}
                                </AppText>
                                <AppText
                                    variant="caption"
                                    color={theme.colors.textSecondary}
                                >
                                    {new Date(item.createdAt).toLocaleDateString(
                                        "en-IN",
                                        {
                                            day: "numeric",
                                            month: "short",
                                            year: "numeric",
                                        },
                                    )}
                                </AppText>
                            </View>
                            <AppText
                                variant="caption"
                                weight="semibold"
                                color={theme.colors.primary}
                            >
                                {formatStatus(item.status)}
                            </AppText>
                        </View>

                        <View style={styles.itemSummary}>
                            {item.items.slice(0, 2).map((orderItem) => (
                                <AppText
                                    key={orderItem.id}
                                    variant="caption"
                                    color={theme.colors.textSecondary}
                                >
                                    {orderItem.productName} · Qty{" "}
                                    {orderItem.quantity}
                                </AppText>
                            ))}
                            {item.items.length > 2 && (
                                <AppText
                                    variant="caption"
                                    color={theme.colors.textSecondary}
                                >
                                    +{item.items.length - 2} more items
                                </AppText>
                            )}
                        </View>

                        <View style={styles.orderFooter}>
                            <AppText
                                variant="caption"
                                color={theme.colors.textSecondary}
                            >
                                {item.items.length}{" "}
                                {item.items.length === 1 ? "item" : "items"}
                            </AppText>
                            <AppText weight="bold">
                                {formatPrice(item.total)}
                            </AppText>
                        </View>
                    </AppCard>
                )}
                ListEmptyComponent={
                    <View style={styles.center}>
                        {error ? (
                            <>
                                <AppText color={theme.colors.error}>
                                    {error}
                                </AppText>
                                <AppButton
                                    title="Try again"
                                    onPress={() => {
                                        setLoading(true);
                                        void loadOrders();
                                    }}
                                />
                            </>
                        ) : (
                            <>
                                <Ionicons
                                    name="receipt-outline"
                                    size={56}
                                    color={theme.colors.textMuted}
                                />
                                <AppText
                                    variant="subheading"
                                    weight="semibold"
                                >
                                    No orders yet
                                </AppText>
                                <AppText
                                    color={theme.colors.textSecondary}
                                    align="center"
                                >
                                    Your completed purchases will appear here.
                                </AppText>
                                <Pressable
                                    onPress={() =>
                                        router.navigate("/(tabs)/account/products")
                                    }
                                >
                                    <AppText
                                        weight="semibold"
                                        color={theme.colors.primary}
                                    >
                                        Browse Products
                                    </AppText>
                                </Pressable>
                            </>
                        )}
                    </View>
                }
            />
        </Screen>
    );
}

const styles = StyleSheet.create({
    content: {
        flexGrow: 1,
        padding: spacing[4],
        paddingBottom: spacing[8],
        gap: spacing[3],
    },
    header: {
        gap: spacing[2],
        marginBottom: spacing[2],
    },
    orderCard: {
        gap: spacing[3],
    },
    orderHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
        gap: spacing[2],
    },
    orderTitle: {
        flex: 1,
        gap: spacing[1],
    },
    itemSummary: {
        gap: spacing[1],
    },
    orderFooter: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: "#D5D9DE",
        paddingTop: spacing[2],
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: spacing[6],
        gap: spacing[3],
    },
});
