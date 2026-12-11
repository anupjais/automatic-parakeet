import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Screen } from "@/components/layout";
import { AppButton, AppCard, AppText } from "@/components/ui";
import { useAuth } from "@/features/auth/auth-context";
import {
    getCart,
    removeCartItem,
    updateCartItem,
} from "@/features/cart/services/cart-service";
import type { Cart } from "@/features/cart/types";
import { spacing } from "@/theme/spacing";
import { useTheme } from "@/theme/theme-provider";

export default function CartScreen() {
    const { theme } = useTheme();
    const { accessToken, isLoading: authLoading } = useAuth();

    const [cart, setCart] = useState<Cart | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const loadCart = useCallback(async () => {
        if (!accessToken) {
            setCart(null);
            setLoading(false);
            return;
        }

        try {
            setError(null);
            const result = await getCart(accessToken);
            setCart(result);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load your cart.",
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [accessToken]);

    useEffect(() => {
        if (!authLoading) {
            void loadCart();
        }
    }, [authLoading, loadCart]);

    const handleRefresh = () => {
        setRefreshing(true);
        void loadCart();
    };

    const handleQuantityChange = async (itemId: string, quantity: number) => {
        if (!accessToken || quantity < 1) return;

        try {
            setUpdatingItemId(itemId);
            const updatedCart = await updateCartItem(
                itemId,
                { quantity },
                accessToken,
            );
            setCart(updatedCart);
        } catch (err) {
            Alert.alert(
                "Unable to update cart",
                err instanceof Error ? err.message : "Please try again.",
            );
        } finally {
            setUpdatingItemId(null);
        }
    };

    const handleRemoveItem = (itemId: string) => {
        Alert.alert("Remove item", "Remove this product from your cart?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Remove",
                style: "destructive",
                onPress: async () => {
                    if (!accessToken) return;

                    try {
                        setUpdatingItemId(itemId);
                        const updatedCart = await removeCartItem(
                            itemId,
                            accessToken,
                        );
                        setCart(updatedCart);
                    } catch (err) {
                        Alert.alert(
                            "Unable to remove item",
                            err instanceof Error
                                ? err.message
                                : "Please try again.",
                        );
                    } finally {
                        setUpdatingItemId(null);
                    }
                },
            },
        ]);
    };

    const formatPrice = (price: string | number) =>
        `₹${Number(price).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })}`;

    const subtotal =
        cart?.items.reduce(
            (total, item) => total + Number(item.variant.price) * item.quantity,
            0,
        ) ?? 0;

    if (authLoading || loading) {
        return (
            <Screen>
                <View style={styles.center}>
                    <ActivityIndicator color={theme.colors.primary} />
                    <AppText color={theme.colors.textSecondary}>
                        Loading your cart...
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
                        Sign in to view your cart
                    </AppText>
                    <AppText color={theme.colors.textSecondary} align="center">
                        Please sign in to access your saved cart items.
                    </AppText>
                    <AppButton
                        title="Sign in"
                        onPress={() => router.push("/(auth)/login")}
                    />
                </View>
            </Screen>
        );
    }

    if (error) {
        return (
            <Screen>
                <View style={styles.center}>
                    <AppText color={theme.colors.error}>{error}</AppText>
                    <AppButton
                        title="Try again"
                        onPress={() => {
                            setLoading(true);
                            void loadCart();
                        }}
                    />
                </View>
            </Screen>
        );
    }

    return (
        <Screen>
            <View style={styles.container}>
                <AppText variant="heading" weight="bold">
                    My Cart
                </AppText>

                {!cart?.items.length ? (
                    <View style={styles.center}>
                        <Ionicons
                            name="cart-outline"
                            size={64}
                            color={theme.colors.textMuted}
                        />
                        <AppText variant="subheading" weight="semibold">
                            Your cart is empty
                        </AppText>
                        <AppText
                            color={theme.colors.textSecondary}
                            align="center"
                        >
                            Explore our products and add items to your cart.
                        </AppText>
                        <AppButton
                            title="Browse Products"
                            onPress={() =>
                                router.navigate("/(tabs)/account/products")
                            }
                        />
                    </View>
                ) : (
                    <ScrollView
                        style={styles.scroll}
                        contentContainerStyle={styles.scrollContent}
                        showsVerticalScrollIndicator={false}
                        refreshControl={
                            <RefreshControl
                                refreshing={refreshing}
                                onRefresh={handleRefresh}
                                tintColor={theme.colors.primary}
                            />
                        }
                    >
                        <View style={styles.itemList}>
                            {cart.items.map((item) => {
                                const product = item.variant.product;
                                const image =
                                    product.images?.find(
                                        (entry) => entry.isPrimary,
                                    ) ?? product.images?.[0];

                                const isUpdating = updatingItemId === item.id;

                                return (
                                    <AppCard key={item.id}>
                                        <View style={styles.itemRow}>
                                            {image ? (
                                                <Image
                                                    source={{
                                                        uri: image.imageUrl,
                                                    }}
                                                    style={styles.image}
                                                />
                                            ) : (
                                                <View
                                                    style={[
                                                        styles.image,
                                                        styles.imagePlaceholder,
                                                        {
                                                            backgroundColor:
                                                                theme.colors
                                                                    .surfaceSecondary,
                                                        },
                                                    ]}
                                                >
                                                    <Ionicons
                                                        name="image-outline"
                                                        size={28}
                                                        color={
                                                            theme.colors
                                                                .textMuted
                                                        }
                                                    />
                                                </View>
                                            )}

                                            <View style={styles.itemDetails}>
                                                <AppText weight="semibold">
                                                    {product.name}
                                                </AppText>
                                                <AppText
                                                    variant="caption"
                                                    color={
                                                        theme.colors
                                                            .textSecondary
                                                    }
                                                >
                                                    {item.variant.name}
                                                </AppText>
                                                <AppText
                                                    weight="bold"
                                                    color={theme.colors.primary}
                                                >
                                                    {formatPrice(
                                                        item.variant.price,
                                                    )}
                                                </AppText>

                                                <View style={styles.controls}>
                                                    <Pressable
                                                        disabled={
                                                            isUpdating ||
                                                            item.quantity <= 1
                                                        }
                                                        onPress={() =>
                                                            void handleQuantityChange(
                                                                item.id,
                                                                item.quantity -
                                                                    1,
                                                            )
                                                        }
                                                        style={
                                                            styles.quantityButton
                                                        }
                                                    >
                                                        <Ionicons
                                                            name="remove"
                                                            size={18}
                                                            color={
                                                                theme.colors
                                                                    .text
                                                            }
                                                        />
                                                    </Pressable>

                                                    <AppText weight="semibold">
                                                        {item.quantity}
                                                    </AppText>

                                                    <Pressable
                                                        disabled={isUpdating}
                                                        onPress={() =>
                                                            void handleQuantityChange(
                                                                item.id,
                                                                item.quantity +
                                                                    1,
                                                            )
                                                        }
                                                        style={
                                                            styles.quantityButton
                                                        }
                                                    >
                                                        <Ionicons
                                                            name="add"
                                                            size={18}
                                                            color={
                                                                theme.colors
                                                                    .text
                                                            }
                                                        />
                                                    </Pressable>

                                                    {isUpdating && (
                                                        <ActivityIndicator
                                                            size="small"
                                                            color={
                                                                theme.colors
                                                                    .primary
                                                            }
                                                        />
                                                    )}
                                                </View>
                                            </View>

                                            <Pressable
                                                disabled={isUpdating}
                                                onPress={() =>
                                                    handleRemoveItem(item.id)
                                                }
                                                hitSlop={8}
                                            >
                                                <Ionicons
                                                    name="trash-outline"
                                                    size={20}
                                                    color={theme.colors.error}
                                                />
                                            </Pressable>
                                        </View>
                                    </AppCard>
                                );
                            })}
                        </View>

                        <View style={styles.summary}>
                            <View style={styles.summaryRow}>
                                <AppText color={theme.colors.textSecondary}>
                                    Subtotal ({cart.items.length} items)
                                </AppText>
                                <AppText weight="bold">
                                    {formatPrice(subtotal)}
                                </AppText>
                            </View>
                            <AppText
                                variant="caption"
                                color={theme.colors.textMuted}
                            >
                                Shipping and taxes are calculated at checkout.
                            </AppText>
                            <AppButton
                                title="Proceed to Checkout"
                                fullWidth
                                disabled
                                onPress={() => undefined}
                            />
                        </View>
                    </ScrollView>
                )}
            </View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: spacing[4],
        gap: spacing[4],
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: spacing[6],
        gap: spacing[3],
    },
    itemList: {
        gap: spacing[3],
    },
    scroll: {
        flex: 1,
    },
    scrollContent: {
        gap: spacing[4],
        paddingBottom: spacing[4],
    },
    itemRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[3],
    },
    image: {
        width: 88,
        height: 88,
        borderRadius: 10,
    },
    imagePlaceholder: {
        alignItems: "center",
        justifyContent: "center",
    },
    itemDetails: {
        flex: 1,
        gap: spacing[1],
    },
    controls: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[3],
        marginTop: spacing[1],
    },
    quantityButton: {
        width: 30,
        height: 30,
        borderRadius: 8,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#E9EDF2",
    },
    summary: {
        gap: spacing[3],
        paddingTop: spacing[3],
    },
    summaryRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
});
