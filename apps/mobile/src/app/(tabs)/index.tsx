import { useEffect, useState } from "react";
import {
    ScrollView,
    StyleSheet,
    View,
    Pressable,
    ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Screen } from "@/components/layout";
import { AppText, AppInput, AppCard, AppBadge } from "@/components/ui";

import { getCategories } from "@/features/categories/services/category-service";
import type { Category } from "@/features/categories/types";
import { getProducts } from "@/features/products/services/product-service";
import type { Product } from "@/features/products/types";

import { spacing } from "@/theme/spacing";
import { radius } from "@/theme/radius";
import { useTheme } from "@/theme/theme-provider";

export default function Index() {
    const { theme } = useTheme();
    const router = useRouter();

    const [categories, setCategories] = useState<Category[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let mounted = true;

        async function loadHomeData() {
            try {
                setLoading(true);
                setError(null);

                const [categoryData, productData] = await Promise.all([
                    getCategories(),
                    getProducts({ page: 1, limit: 4 }),
                ]);

                if (mounted) {
                    setCategories(categoryData);
                    setProducts(productData.items);
                }
            } catch (err) {
                if (mounted) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Unable to load home data.",
                    );
                }
            } finally {
                if (mounted) {
                    setLoading(false);
                }
            }
        }

        void loadHomeData();

        return () => {
            mounted = false;
        };
    }, []);

    function openCategory(categoryId: string) {
        router.push({
            pathname: "/(tabs)/account/products",
            params: { categoryId },
        });
    }

    function openProducts() {
        router.navigate("/(tabs)/account/products");
    }

    return (
        <Screen edges={["top"]}>
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.content}
            >
                {/* Header */}
                <View style={styles.header}>
                    <View>
                        <AppText
                            variant="caption"
                            color={theme.colors.textSecondary}
                        >
                            WELCOME TO
                        </AppText>
                        <AppText
                            variant="heading"
                            weight="bold"
                            color={theme.colors.primary}
                        >
                            Sikandra Hardware
                        </AppText>
                    </View>

                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Shopping cart"
                        onPress={() =>
                            router.navigate("/(tabs)/account/cart")
                        }
                        style={[
                            styles.cartButton,
                            { backgroundColor: theme.colors.surfaceSecondary },
                        ]}
                    >
                        <AppText variant="subheading">🛒</AppText>
                    </Pressable>
                </View>

                {/* Search */}
                <Pressable onPress={openProducts}>
                    <AppInput
                        placeholder="Search tools, hardware and more..."
                        returnKeyType="search"
                        containerStyle={styles.search}
                        editable={false}
                    />
                </Pressable>

                {/* Hero */}
                <View
                    style={[
                        styles.hero,
                        { backgroundColor: theme.colors.primary },
                    ]}
                >
                    <AppBadge label="YOUR HARDWARE PARTNER" variant="warning" />

                    <AppText variant="heading" color="#FFFFFF" weight="bold">
                        Everything You Need.
                    </AppText>

                    <AppText color="#E5EAF0" variant="body">
                        Quality tools and hardware for every project.
                    </AppText>
                </View>

                {/* Categories */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <AppText variant="subheading" weight="bold">
                            Shop by Category
                        </AppText>

                        <Pressable
                            onPress={() => router.push("/(tabs)/categories")}
                        >
                            <AppText
                                variant="caption"
                                color={theme.colors.accent}
                            >
                                Explore
                            </AppText>
                        </Pressable>
                    </View>

                    {loading ? (
                        <ActivityIndicator color={theme.colors.primary} />
                    ) : categories.length > 0 ? (
                        <View style={styles.categoryGrid}>
                            {categories.slice(0, 4).map((category) => (
                                <Pressable
                                    key={category.id}
                                    onPress={() => openCategory(category.id)}
                                    style={[
                                        styles.category,
                                        {
                                            backgroundColor:
                                                theme.colors.surface,
                                            borderColor: theme.colors.border,
                                        },
                                    ]}
                                >
                                    <Ionicons
                                        name="grid-outline"
                                        size={28}
                                        color={theme.colors.accent}
                                    />
                                    <AppText variant="label" weight="medium">
                                        {category.name}
                                    </AppText>
                                </Pressable>
                            ))}
                        </View>
                    ) : (
                        <AppText
                            variant="caption"
                            color={theme.colors.textSecondary}
                        >
                            {error ?? "No categories available yet."}
                        </AppText>
                    )}
                </View>

                {/* Featured Products */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <AppText variant="subheading" weight="bold">
                            Featured Products
                        </AppText>

                        <Pressable onPress={openProducts}>
                            <AppText
                                variant="caption"
                                color={theme.colors.accent}
                            >
                                View All
                            </AppText>
                        </Pressable>
                    </View>

                    {loading ? (
                        <ActivityIndicator color={theme.colors.primary} />
                    ) : products.length > 0 ? (
                        products.map((product) => {
                            const variant = product.variants[0];
                            const price = variant
                                ? Number(variant.price)
                                : null;

                            return (
                                <Pressable
                                    key={product.id}
                                    onPress={() =>
                                        router.push(
                                            `/(tabs)/product/${product.id}`,
                                        )
                                    }
                                >
                                    <AppCard style={styles.productCard}>
                                        <View style={styles.productIcon}>
                                            <Ionicons
                                                name="construct-outline"
                                                size={28}
                                                color={theme.colors.accent}
                                            />
                                        </View>

                                        <View style={styles.productInfo}>
                                            <AppText
                                                variant="body"
                                                weight="semibold"
                                            >
                                                {product.name}
                                            </AppText>

                                            <AppText
                                                variant="caption"
                                                color={
                                                    theme.colors.textSecondary
                                                }
                                            >
                                                {product.category.name}
                                            </AppText>

                                            <AppText
                                                variant="label"
                                                weight="bold"
                                            >
                                                {price !== null
                                                    ? `₹${price.toLocaleString("en-IN")}`
                                                    : "Price unavailable"}
                                            </AppText>
                                        </View>
                                    </AppCard>
                                </Pressable>
                            );
                        })
                    ) : (
                        <AppText
                            variant="caption"
                            color={theme.colors.textSecondary}
                        >
                            {error ?? "No featured products available yet."}
                        </AppText>
                    )}
                </View>

                {/* Footer */}
                <AppText
                    variant="caption"
                    color={theme.colors.textMuted}
                    align="center"
                >
                    Sikandra Hardware · Built for every project.
                </AppText>
            </ScrollView>
        </Screen>
    );
}

const styles = StyleSheet.create({
    content: {
        padding: spacing[4],
        paddingBottom: spacing[10],
        gap: spacing[5],
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    cartButton: {
        width: 48,
        height: 48,
        borderRadius: radius.full,
        alignItems: "center",
        justifyContent: "center",
    },
    search: {
        marginTop: spacing[1],
    },
    hero: {
        padding: spacing[5],
        borderRadius: radius.xl,
        gap: spacing[3],
    },
    section: {
        gap: spacing[4],
    },
    sectionHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    categoryGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: spacing[3],
    },
    category: {
        width: "47%",
        minHeight: 110,
        padding: spacing[3],
        borderWidth: 1,
        borderRadius: radius.lg,
        justifyContent: "center",
        gap: spacing[2],
    },
    productCard: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing[4],
    },
    productIcon: {
        width: 64,
        height: 64,
        borderRadius: radius.md,
        backgroundColor: "#F1F0EC",
        alignItems: "center",
        justifyContent: "center",
    },
    productInfo: {
        flex: 1,
        gap: spacing[1],
    },
});
