import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Pressable,
    StyleSheet,
    View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Screen } from "@/components/layout";
import { AppText } from "@/components/ui";
import { getCategories } from "@/features/categories/services/category-service";
import type { Category } from "@/features/categories/types";
import { useTheme } from "@/theme/theme-provider";
import { spacing } from "@/theme/spacing";
import { radius } from "@/theme/radius";

export default function CategoriesScreen() {
    const { theme } = useTheme();
    const router = useRouter();

    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let mounted = true;

        async function loadCategories() {
            try {
                setLoading(true);
                setError(null);

                const data = await getCategories();

                if (mounted) {
                    setCategories(data);
                }
            } catch (err) {
                if (mounted) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Unable to load categories.",
                    );
                }
            } finally {
                if (mounted) {
                    setLoading(false);
                }
            }
        }

        void loadCategories();

        return () => {
            mounted = false;
        };
    }, []);

    function openCategory(category: Category) {
        router.push({
            pathname: "/(tabs)/account/products",
            params: { categoryId: category.id },
        });
    }

    return (
        <Screen>
            <View style={styles.container}>
                <AppText variant="heading" weight="bold">
                    Categories
                </AppText>

                <AppText color={theme.colors.textSecondary}>
                    Explore our hardware and tools collection.
                </AppText>

                {loading ? (
                    <View style={styles.center}>
                        <ActivityIndicator
                            size="large"
                            color={theme.colors.primary}
                        />
                        <AppText color={theme.colors.textSecondary}>
                            Loading categories...
                        </AppText>
                    </View>
                ) : error ? (
                    <View style={styles.center}>
                        <AppText color={theme.colors.error}>{error}</AppText>
                    </View>
                ) : (
                    <FlatList
                        data={categories}
                        keyExtractor={(item) => item.id}
                        contentContainerStyle={styles.list}
                        renderItem={({ item }) => (
                            <Pressable
                                onPress={() => openCategory(item)}
                                style={[
                                    styles.categoryCard,
                                    {
                                        backgroundColor: theme.colors.surface,
                                        borderColor: theme.colors.border,
                                    },
                                ]}
                            >
                                <View style={styles.categoryInfo}>
                                    <AppText weight="semibold">
                                        {item.name}
                                    </AppText>

                                    <AppText
                                        variant="caption"
                                        color={theme.colors.textSecondary}
                                    >
                                        {item._count.products} products
                                    </AppText>
                                </View>

                                <Ionicons
                                    name="chevron-forward"
                                    size={20}
                                    color={theme.colors.textMuted}
                                />
                            </Pressable>
                        )}
                        ListEmptyComponent={
                            <View style={styles.center}>
                                <AppText color={theme.colors.textSecondary}>
                                    No categories available yet.
                                </AppText>
                            </View>
                        }
                    />
                )}
            </View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: spacing[4],
        gap: spacing[2],
    },
    list: {
        paddingTop: spacing[3],
        paddingBottom: spacing[8],
        gap: spacing[3],
    },
    categoryCard: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        padding: spacing[4],
        borderWidth: 1,
        borderRadius: radius.lg,
    },
    categoryInfo: {
        flex: 1,
        gap: spacing[1],
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: spacing[3],
    },
});
