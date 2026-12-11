import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useTheme } from "@/theme/theme-provider";
import { spacing, radius, typography } from "@/theme";

import type { Product, ProductVariant } from "../types";

export type { Product } from "../types";

interface ProductCardProps {
    product: Product;
    onPress?: (product: Product) => void;
    onAddToCart?: (product: Product, variant: ProductVariant) => void;
}

export function ProductCard({
    product,
    onPress,
    onAddToCart,
}: ProductCardProps) {
    const { theme } = useTheme();

    const variant = product.variants[0];

    const price = variant ? Number(variant.price) : null;
    const originalPrice = variant?.compareAtPrice
        ? Number(variant.compareAtPrice)
        : null;

    const hasDiscount =
        price !== null && originalPrice !== null && originalPrice > price;

    const primaryImage =
        product.images.find((image) => image.isPrimary) ?? product.images[0];

    const availableQuantity = variant?.inventory
        ? variant.inventory.quantity - variant.inventory.reservedQuantity
        : null;

    const isOutOfStock = availableQuantity !== null && availableQuantity <= 0;

    return (
        <Pressable
            onPress={() => onPress?.(product)}
            style={[
                styles.card,
                {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                },
            ]}
        >
            <View
                style={[
                    styles.imageContainer,
                    { backgroundColor: theme.colors.surfaceSecondary },
                ]}
            >
                {primaryImage?.imageUrl ? (
                    <Image
                        source={{ uri: primaryImage.imageUrl }}
                        style={styles.image}
                        resizeMode="cover"
                    />
                ) : (
                    <Ionicons
                        name="image-outline"
                        size={42}
                        color={theme.colors.textMuted}
                    />
                )}

                {hasDiscount && (
                    <View
                        style={[
                            styles.discountBadge,
                            { backgroundColor: theme.colors.accent },
                        ]}
                    >
                        <Text style={styles.discountText}>SALE</Text>
                    </View>
                )}
            </View>

            <View style={styles.content}>
                <Text
                    style={[styles.category, { color: theme.colors.textMuted }]}
                    numberOfLines={1}
                >
                    {product.category.name}
                </Text>

                <Text
                    style={[styles.name, { color: theme.colors.text }]}
                    numberOfLines={2}
                >
                    {product.name}
                </Text>

                <View style={styles.priceContainer}>
                    {price !== null ? (
                        <Text
                            style={[styles.price, { color: theme.colors.text }]}
                        >
                            ₹{price.toLocaleString("en-IN")}
                        </Text>
                    ) : (
                        <Text
                            style={[
                                styles.price,
                                { color: theme.colors.textMuted },
                            ]}
                        >
                            Price unavailable
                        </Text>
                    )}

                    {hasDiscount && (
                        <Text
                            style={[
                                styles.originalPrice,
                                { color: theme.colors.textMuted },
                            ]}
                        >
                            ₹{originalPrice.toLocaleString("en-IN")}
                        </Text>
                    )}
                </View>

                {isOutOfStock && (
                    <Text
                        style={[
                            styles.stockText,
                            { color: theme.colors.error },
                        ]}
                    >
                        Out of stock
                    </Text>
                )}

                {onAddToCart && variant && !isOutOfStock && (
                    <Pressable
                        onPress={() => onAddToCart(product, variant)}
                        style={[
                            styles.addButton,
                            { backgroundColor: theme.colors.primary },
                        ]}
                    >
                        <Ionicons
                            name="add"
                            size={18}
                            color={theme.colors.primaryForeground}
                        />
                        <Text
                            style={[
                                styles.addButtonText,
                                { color: theme.colors.primaryForeground },
                            ]}
                        >
                            Add to Cart
                        </Text>
                    </Pressable>
                )}
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    card: {
        flex: 1,
        borderWidth: 1,
        borderRadius: radius.lg,
        overflow: "hidden",
    },
    imageContainer: {
        height: 150,
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
    },
    image: {
        width: "100%",
        height: "100%",
    },
    discountBadge: {
        position: "absolute",
        top: spacing[2],
        left: spacing[2],
        paddingHorizontal: spacing[2],
        paddingVertical: spacing[1],
        borderRadius: radius.sm,
    },
    discountText: {
        fontSize: typography.fontSize.xs,
        fontWeight: "700",
        color: "#14243A",
    },
    content: {
        padding: spacing[3],
        gap: spacing[1],
    },
    category: {
        fontSize: typography.fontSize.xs,
    },
    name: {
        fontSize: typography.fontSize.sm,
        fontWeight: "600",
        minHeight: 40,
    },
    priceContainer: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[2],
        marginTop: spacing[1],
    },
    price: {
        fontSize: typography.fontSize.md,
        fontWeight: "700",
    },
    originalPrice: {
        fontSize: typography.fontSize.xs,
        textDecorationLine: "line-through",
    },
    stockText: {
        fontSize: typography.fontSize.xs,
        fontWeight: "600",
    },
    addButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: spacing[2],
        borderRadius: radius.md,
        marginTop: spacing[2],
        gap: spacing[1],
    },
    addButtonText: {
        fontSize: typography.fontSize.xs,
        fontWeight: "600",
    },
});
