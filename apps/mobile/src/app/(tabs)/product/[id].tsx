import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Screen } from "@/components/layout";
import { AppBadge, AppButton, AppText } from "@/components/ui";
import { useAuth } from "@/features/auth/auth-context";
import { addToCart } from "@/features/cart/services/cart-service";
import { getProductById } from "@/features/products/services/product-service";
import type { Product, ProductVariant } from "@/features/products/types";
import { useTheme } from "@/theme/theme-provider";
import { spacing, radius } from "@/theme";

export default function ProductDetailsScreen() {
    const { theme } = useTheme();
    const { accessToken, isLoading: authLoading } = useAuth();
    const { id } = useLocalSearchParams<{ id: string }>();

    const [product, setProduct] = useState<Product | null>(null);
    const [selectedVariant, setSelectedVariant] =
        useState<ProductVariant | null>(null);
    const [selectedImage, setSelectedImage] = useState(0);
    const [quantity, setQuantity] = useState(1);
    const [loading, setLoading] = useState(true);
    const [addingToCart, setAddingToCart] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let mounted = true;

        async function loadProduct() {
            try {
                setLoading(true);
                setError(null);

                const data = await getProductById(id);

                if (mounted) {
                    setProduct(data);
                    setSelectedVariant(data.variants[0] ?? null);
                    setSelectedImage(0);
                    setQuantity(1);
                }
            } catch (err) {
                if (mounted) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Unable to load product.",
                    );
                }
            } finally {
                if (mounted) setLoading(false);
            }
        }

        void loadProduct();

        return () => {
            mounted = false;
        };
    }, [id]);

    if (loading) {
        return (
            <Screen>
                <View style={styles.center}>
                    <ActivityIndicator
                        size="large"
                        color={theme.colors.primary}
                    />
                </View>
            </Screen>
        );
    }

    if (error || !product) {
        return (
            <Screen>
                <View style={styles.center}>
                    <AppText color={theme.colors.error}>
                        {error ?? "Product not found."}
                    </AppText>
                </View>
            </Screen>
        );
    }

    const images = product.images;
    const activeImage = images[selectedImage] ?? images[0];

    const price = selectedVariant ? Number(selectedVariant.price) : null;

    const compareAtPrice = selectedVariant?.compareAtPrice
        ? Number(selectedVariant.compareAtPrice)
        : null;

    const hasDiscount =
        price !== null && compareAtPrice !== null && compareAtPrice > price;

    const discountPercentage = hasDiscount
        ? Math.round(((compareAtPrice - price) / compareAtPrice) * 100)
        : 0;

    const availableStock = selectedVariant?.inventory
        ? selectedVariant.inventory.quantity -
          selectedVariant.inventory.reservedQuantity
        : null;

    const isOutOfStock = availableStock !== null && availableStock <= 0;

    const formatPrice = (value: number) => `₹${value.toLocaleString("en-IN")}`;

    const handleAddToCart = async () => {
        if (!accessToken) {
            Alert.alert(
                "Sign in required",
                "Sign in to add products to your cart.",
                [
                    { text: "Cancel", style: "cancel" },
                    {
                        text: "Sign in",
                        onPress: () => router.push("/(auth)/login"),
                    },
                ],
            );
            return;
        }

        if (!selectedVariant) return;

        try {
            setAddingToCart(true);
            await addToCart(
                { variantId: selectedVariant.id, quantity },
                accessToken,
            );
            Alert.alert("Added to cart", `${product.name} is in your cart.`, [
                { text: "Continue shopping", style: "cancel" },
                {
                    text: "View cart",
                    onPress: () => router.navigate("/(tabs)/account/cart"),
                },
            ]);
        } catch (err) {
            Alert.alert(
                "Unable to add to cart",
                err instanceof Error ? err.message : "Please try again.",
            );
        } finally {
            setAddingToCart(false);
        }
    };

    return (
        <Screen>
            <View style={styles.container}>
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.scrollContent}
                >
                    {/* Product image */}
                    <View
                        style={[
                            styles.imageContainer,
                            {
                                backgroundColor: theme.colors.surfaceSecondary,
                            },
                        ]}
                    >
                        {activeImage?.imageUrl ? (
                            <Image
                                source={{ uri: activeImage.imageUrl }}
                                style={styles.mainImage}
                                resizeMode="contain"
                            />
                        ) : (
                            <Ionicons
                                name="image-outline"
                                size={64}
                                color={theme.colors.textMuted}
                            />
                        )}

                        {hasDiscount && (
                            <View style={styles.discountBadge}>
                                <AppBadge
                                    label={`${discountPercentage}% OFF`}
                                    variant="success"
                                />
                            </View>
                        )}
                    </View>

                    {/* Image thumbnails */}
                    {images.length > 1 && (
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.thumbnailList}
                        >
                            {images.map((image, index) => (
                                <Pressable
                                    key={image.id}
                                    onPress={() => setSelectedImage(index)}
                                    style={[
                                        styles.thumbnail,
                                        {
                                            borderColor:
                                                selectedImage === index
                                                    ? theme.colors.primary
                                                    : theme.colors.border,
                                        },
                                    ]}
                                >
                                    <Image
                                        source={{ uri: image.imageUrl }}
                                        style={styles.thumbnailImage}
                                        resizeMode="cover"
                                    />
                                </Pressable>
                            ))}
                        </ScrollView>
                    )}

                    {/* Product information */}
                    <View style={styles.details}>
                        <AppText
                            variant="caption"
                            color={theme.colors.textSecondary}
                        >
                            {product.category.name}
                        </AppText>

                        <AppText variant="heading" weight="bold">
                            {product.name}
                        </AppText>

                        <View style={styles.ratingRow}>
                            <Ionicons
                                name="star"
                                size={16}
                                color={theme.colors.accent}
                            />
                            <AppText weight="semibold">
                                {product.ratingSummary.average !== null
                                    ? product.ratingSummary.average.toFixed(1)
                                    : "No ratings"}
                            </AppText>
                            <AppText
                                variant="caption"
                                color={theme.colors.textMuted}
                            >
                                ({product.ratingSummary.count} reviews)
                            </AppText>
                        </View>

                        {/* Pricing */}
                        <View style={styles.priceRow}>
                            {price !== null ? (
                                <AppText variant="heading" weight="bold">
                                    {formatPrice(price)}
                                </AppText>
                            ) : (
                                <AppText color={theme.colors.textMuted}>
                                    Price unavailable
                                </AppText>
                            )}

                            {hasDiscount && (
                                <>
                                    <AppText
                                        color={theme.colors.textMuted}
                                        style={styles.strikethrough}
                                    >
                                        {formatPrice(compareAtPrice)}
                                    </AppText>

                                    <AppBadge
                                        label={`Save ${discountPercentage}%`}
                                        variant="success"
                                    />
                                </>
                            )}
                        </View>

                        <View
                            style={[
                                styles.divider,
                                { backgroundColor: theme.colors.border },
                            ]}
                        />

                        {/* Variants */}
                        <AppText variant="subheading" weight="semibold">
                            Select Variant
                        </AppText>

                        {product.variants.length > 0 ? (
                            <View style={styles.variantList}>
                                {product.variants.map((variant) => {
                                    const selected =
                                        selectedVariant?.id === variant.id;

                                    const stock = variant.inventory
                                        ? variant.inventory.quantity -
                                          variant.inventory.reservedQuantity
                                        : null;

                                    return (
                                        <Pressable
                                            key={variant.id}
                                            onPress={() => {
                                                setSelectedVariant(variant);
                                                setQuantity(1);
                                            }}
                                            style={[
                                                styles.variantOption,
                                                {
                                                    borderColor: selected
                                                        ? theme.colors.primary
                                                        : theme.colors.border,
                                                    backgroundColor: selected
                                                        ? theme.colors
                                                              .surfaceSecondary
                                                        : theme.colors.surface,
                                                },
                                            ]}
                                        >
                                            <View style={styles.variantInfo}>
                                                <AppText weight="semibold">
                                                    {variant.name}
                                                </AppText>
                                                <AppText
                                                    variant="caption"
                                                    color={
                                                        theme.colors
                                                            .textSecondary
                                                    }
                                                >
                                                    {formatPrice(
                                                        Number(variant.price),
                                                    )}
                                                </AppText>
                                            </View>

                                            {selected && (
                                                <Ionicons
                                                    name="checkmark-circle"
                                                    size={22}
                                                    color={theme.colors.primary}
                                                />
                                            )}
                                        </Pressable>
                                    );
                                })}
                            </View>
                        ) : (
                            <AppText color={theme.colors.textMuted}>
                                No active variants available.
                            </AppText>
                        )}

                        {/* Availability */}
                        <View style={styles.stockRow}>
                            <AppText weight="semibold">Availability</AppText>

                            {isOutOfStock ? (
                                <AppBadge
                                    label="Out of stock"
                                    variant="error"
                                />
                            ) : availableStock !== null ? (
                                <AppBadge
                                    label={`${availableStock} available`}
                                    variant="success"
                                />
                            ) : (
                                <AppBadge
                                    label="Stock unavailable"
                                    variant="neutral"
                                />
                            )}
                        </View>

                        {/* Quantity */}
                        <AppText variant="subheading" weight="semibold">
                            Quantity
                        </AppText>

                        <View style={styles.quantityRow}>
                            <Pressable
                                disabled={quantity <= 1}
                                onPress={() =>
                                    setQuantity((current) =>
                                        Math.max(1, current - 1),
                                    )
                                }
                                style={[
                                    styles.quantityButton,
                                    { borderColor: theme.colors.border },
                                ]}
                            >
                                <Ionicons
                                    name="remove"
                                    size={20}
                                    color={theme.colors.text}
                                />
                            </Pressable>

                            <AppText weight="bold">{quantity}</AppText>

                            <Pressable
                                disabled={
                                    availableStock !== null &&
                                    quantity >= availableStock
                                }
                                onPress={() =>
                                    setQuantity((current) => current + 1)
                                }
                                style={[
                                    styles.quantityButton,
                                    { borderColor: theme.colors.border },
                                ]}
                            >
                                <Ionicons
                                    name="add"
                                    size={20}
                                    color={theme.colors.text}
                                />
                            </Pressable>
                        </View>

                        {/* Description */}
                        {product.description && (
                            <>
                                <View
                                    style={[
                                        styles.divider,
                                        {
                                            backgroundColor:
                                                theme.colors.border,
                                        },
                                    ]}
                                />
                                <AppText variant="subheading" weight="semibold">
                                    Product Description
                                </AppText>
                                <AppText color={theme.colors.textSecondary}>
                                    {product.description}
                                </AppText>
                            </>
                        )}
                    </View>
                </ScrollView>

                {/* Sticky bottom action */}
                <View
                    style={[
                        styles.footer,
                        {
                            backgroundColor: theme.colors.surface,
                            borderTopColor: theme.colors.border,
                        },
                    ]}
                >
                    <View>
                        <AppText
                            variant="caption"
                            color={theme.colors.textSecondary}
                        >
                            Total
                        </AppText>
                        <AppText weight="bold" variant="subheading">
                            {price !== null
                                ? formatPrice(price * quantity)
                                : "—"}
                        </AppText>
                    </View>

                    <View style={styles.footerButton}>
                        <AppButton
                            title="Add to Cart"
                            fullWidth
                            disabled={
                                !selectedVariant ||
                                isOutOfStock ||
                                price === null ||
                                authLoading ||
                                addingToCart
                            }
                            loading={addingToCart}
                            onPress={handleAddToCart}
                        />
                    </View>
                </View>
            </View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    scrollContent: {
        paddingBottom: spacing[4],
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: spacing[4],
    },
    imageContainer: {
        height: 300,
        alignItems: "center",
        justifyContent: "center",
    },
    mainImage: {
        width: "100%",
        height: "100%",
    },
    discountBadge: {
        position: "absolute",
        top: spacing[3],
        left: spacing[3],
    },
    thumbnailList: {
        paddingHorizontal: spacing[4],
        paddingVertical: spacing[3],
        gap: spacing[2],
    },
    thumbnail: {
        width: 64,
        height: 64,
        borderWidth: 2,
        borderRadius: radius.md,
        overflow: "hidden",
    },
    thumbnailImage: {
        width: "100%",
        height: "100%",
    },
    details: {
        padding: spacing[4],
        gap: spacing[3],
    },
    ratingRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[2],
    },
    priceRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: spacing[2],
    },
    strikethrough: {
        textDecorationLine: "line-through",
    },
    divider: {
        height: 1,
        marginVertical: spacing[2],
    },
    variantList: {
        gap: spacing[2],
    },
    variantOption: {
        borderWidth: 1,
        borderRadius: radius.md,
        padding: spacing[3],
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    variantInfo: {
        gap: spacing[1],
    },
    stockRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginVertical: spacing[2],
    },
    quantityRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[4],
    },
    quantityButton: {
        width: 40,
        height: 40,
        borderWidth: 1,
        borderRadius: radius.md,
        alignItems: "center",
        justifyContent: "center",
    },
    footer: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: spacing[4],
        paddingVertical: spacing[3],
        borderTopWidth: 1,
        gap: spacing[3],
    },
    footerButton: {
        flex: 1,
    },
});
