import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Pressable,
    StyleSheet,
    View,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";

import { Screen } from "@/components/layout";
import { AppButton, AppInput, AppText } from "@/components/ui";
import { ProductCard } from "@/features/products/components/product-card";
import { getProducts } from "@/features/products/services/product-service";
import type { Product } from "@/features/products/types";
import { getCategories } from "@/features/categories/services/category-service";
import type { Category } from "@/features/categories/types";

import { spacing } from "@/theme/spacing";
import { radius } from "@/theme/radius";
import { useTheme } from "@/theme/theme-provider";

export default function ProductsScreen() {
    const { theme } = useTheme();
    const { categoryId } = useLocalSearchParams<{
        categoryId?: string;
    }>();

    const [products, setProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [selectedCategory, setSelectedCategory] = useState(
        typeof categoryId === "string" ? categoryId : "All",
    );
    const [search, setSearch] = useState("");
    const [reloadKey, setReloadKey] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (typeof categoryId === "string") {
            setSelectedCategory(categoryId);
        }
    }, [categoryId]);

    useEffect(() => {
        let mounted = true;

        async function loadCategories() {
            try {
                const data = await getCategories();

                if (mounted) {
                    setCategories(data);
                }
            } catch (err) {
                console.error("Failed to load categories:", err);
            }
        }

        void loadCategories();

        return () => {
            mounted = false;
        };
    }, []);

    useEffect(() => {
        let mounted = true;

        const timer = setTimeout(async () => {
            try {
                setLoading(true);
                setError(null);

                const data = await getProducts({
                    search: search.trim() || undefined,
                    categoryId:
                        selectedCategory === "All"
                            ? undefined
                            : selectedCategory,
                    page: 1,
                    limit: 20,
                });

                if (mounted) {
                    setProducts(data.items);
                }
            } catch (err) {
                if (mounted) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Unable to load products.",
                    );
                }
            } finally {
                if (mounted) {
                    setLoading(false);
                }
            }
        }, 300);

        return () => {
            mounted = false;
            clearTimeout(timer);
        };
    }, [search, selectedCategory, reloadKey]);

    const categoryOptions = [
        { id: "All", name: "All" },
        ...categories.map((category) => ({
            id: category.id,
            name: category.name,
        })),
    ];

    return (
        <Screen>
            <FlatList
                data={products}
                keyExtractor={(item) => item.id}
                numColumns={2}
                showsVerticalScrollIndicator={false}
                columnWrapperStyle={styles.productRow}
                contentContainerStyle={styles.content}
                ListHeaderComponent={
                    <View style={styles.header}>
                        <AppText variant="heading" weight="bold">
                            Products
                        </AppText>

                        <AppText color={theme.colors.textSecondary}>
                            Discover quality tools and hardware.
                        </AppText>

                        <AppInput
                            value={search}
                            onChangeText={setSearch}
                            placeholder="Search products..."
                            returnKeyType="search"
                        />

                        <FlatList
                            horizontal
                            data={categoryOptions}
                            keyExtractor={(item) => item.id}
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.categories}
                            renderItem={({ item }) => {
                                const selected = selectedCategory === item.id;

                                return (
                                    <Pressable
                                        onPress={() =>
                                            setSelectedCategory(item.id)
                                        }
                                        style={[
                                            styles.categoryChip,
                                            {
                                                backgroundColor: selected
                                                    ? theme.colors.primary
                                                    : theme.colors.surface,
                                                borderColor:
                                                    theme.colors.border,
                                            },
                                        ]}
                                    >
                                        <AppText
                                            variant="caption"
                                            weight="semibold"
                                            color={
                                                selected
                                                    ? theme.colors
                                                          .primaryForeground
                                                    : theme.colors.text
                                            }
                                        >
                                            {item.name}
                                        </AppText>
                                    </Pressable>
                                );
                            }}
                        />

                        <AppText
                            variant="label"
                            weight="semibold"
                            color={theme.colors.textSecondary}
                        >
                            {products.length} products found
                        </AppText>
                    </View>
                }
                renderItem={({ item }) => (
                    <View style={styles.productItem}>
                        <ProductCard
                            product={item}
                            onPress={(product) =>
                                router.push(`/(tabs)/product/${product.id}`)
                            }
                        />
                    </View>
                )}
                ListEmptyComponent={
                    <View style={styles.emptyState}>
                        {loading ? (
                            <ActivityIndicator
                                size="large"
                                color={theme.colors.primary}
                            />
                        ) : (
                            <>
                                <AppText
                                    color={
                                        error
                                            ? theme.colors.error
                                            : theme.colors.textSecondary
                                    }
                                >
                                    {error ?? "No products found."}
                                </AppText>
                                {error && (
                                    <AppButton
                                        title="Try again"
                                        onPress={() =>
                                            setReloadKey((key) => key + 1)
                                        }
                                    />
                                )}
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
        padding: spacing[4],
        paddingBottom: spacing[8],
    },
    header: {
        gap: spacing[3],
        marginBottom: spacing[4],
    },
    categories: {
        gap: spacing[2],
    },
    categoryChip: {
        paddingHorizontal: spacing[3],
        paddingVertical: spacing[2],
        borderRadius: radius.full,
        borderWidth: 1,
    },
    productRow: {
        gap: spacing[3],
        marginBottom: spacing[3],
    },
    productItem: {
        flex: 1,
    },
    emptyState: {
        paddingVertical: spacing[8],
        alignItems: "center",
        justifyContent: "center",
    },
});
