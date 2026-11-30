"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";

import type {
    AdminCategoriesResponse,
    AdminCategory,
    AdminProduct,
    ProductStatus,
} from "@/types/admin";

interface EditProductFormProps {
    product: AdminProduct;
    onSuccess: () => void;
    onCancel: () => void;
}

interface ProductFormData {
    name: string;
    slug: string;
    description: string;
    categoryId: string;
    status: ProductStatus;
}

function getInitialForm(product: AdminProduct): ProductFormData {
    return {
        name: product.name,
        slug: product.slug,
        description: product.description ?? "",
        categoryId: product.categoryId,
        status: product.status,
    };
}

function generateSlug(value: string): string {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

export function EditProductForm({
    product,
    onSuccess,
    onCancel,
}: EditProductFormProps) {
    const router = useRouter();

    const [form, setForm] = useState<ProductFormData>(() =>
        getInitialForm(product),
    );

    const [categories, setCategories] = useState<AdminCategory[]>([]);
    const [slugManuallyEdited, setSlugManuallyEdited] = useState(true);
    const [categoriesLoading, setCategoriesLoading] = useState(true);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    // Load active categories, including the product's current category.
    useEffect(() => {
        const controller = new AbortController();

        async function loadCategories() {
            setCategoriesLoading(true);

            try {
                const response = await fetch(
                    "/api/v1/admin/categories?limit=100&sortBy=sortOrder&sortOrder=asc",
                    {
                        credentials: "same-origin",
                        cache: "no-store",
                        signal: controller.signal,
                    },
                );

                if (response.status === 401 || response.status === 403) {
                    router.push("/login");
                    return;
                }

                if (!response.ok) {
                    throw new Error("Unable to load categories.");
                }

                const result: AdminCategoriesResponse = await response.json();

                setCategories(
                    result.items.filter(
                        (category) =>
                            category.isActive ||
                            category.id === product.categoryId,
                    ),
                );
            } catch (err) {
                if (err instanceof Error && err.name === "AbortError") {
                    return;
                }

                setError(
                    err instanceof Error
                        ? err.message
                        : "Unable to load categories.",
                );
            } finally {
                if (!controller.signal.aborted) {
                    setCategoriesLoading(false);
                }
            }
        }

        void loadCategories();

        return () => controller.abort();
    }, [product.categoryId, router]);

    function updateField<K extends keyof ProductFormData>(
        field: K,
        value: ProductFormData[K],
    ) {
        setForm((current) => ({
            ...current,
            [field]: value,
        }));
    }

    function handleNameChange(value: string) {
        setForm((current) => ({
            ...current,
            name: value,
            slug: slugManuallyEdited ? current.slug : generateSlug(value),
        }));
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");

        const name = form.name.trim();
        const slug = form.slug.trim();

        if (name.length < 2 || name.length > 160) {
            setError("Product name must contain between 2 and 160 characters.");
            return;
        }

        if (
            slug.length < 2 ||
            slug.length > 180 ||
            !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
        ) {
            setError(
                "Slug must contain 2–180 characters using lowercase letters, numbers, and hyphens.",
            );
            return;
        }

        if (!form.categoryId) {
            setError("Please select a product category.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(
                `/api/v1/admin/products/${product.id}`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    credentials: "same-origin",
                    cache: "no-store",
                    body: JSON.stringify({
                        name,
                        slug,
                        description: form.description.trim() || null,
                        categoryId: form.categoryId,
                        status: form.status,
                    }),
                },
            );

            const result = await response.json();

            if (response.status === 401 || response.status === 403) {
                router.push("/login");
                return;
            }

            if (!response.ok) {
                throw new Error(result.message || "Unable to update product.");
            }

            onSuccess();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Something went wrong while updating the product.",
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <form
            onSubmit={handleSubmit}
            className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
            <div>
                <h2 className="text-lg font-bold text-slate-900">
                    Edit Product
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                    Update the details of {product.name}.
                </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
                {/* Product Name */}
                <div>
                    <label
                        htmlFor="edit-product-name"
                        className="mb-2 block text-sm font-medium text-slate-700"
                    >
                        Product Name *
                    </label>

                    <input
                        id="edit-product-name"
                        type="text"
                        required
                        minLength={2}
                        maxLength={160}
                        value={form.name}
                        onChange={(event) =>
                            handleNameChange(event.target.value)
                        }
                        className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    />
                </div>

                {/* Product Slug */}
                <div>
                    <label
                        htmlFor="edit-product-slug"
                        className="mb-2 block text-sm font-medium text-slate-700"
                    >
                        Slug *
                    </label>

                    <input
                        id="edit-product-slug"
                        type="text"
                        required
                        minLength={2}
                        maxLength={180}
                        pattern="[a-z0-9]+(-[a-z0-9]+)*"
                        value={form.slug}
                        onChange={(event) => {
                            setSlugManuallyEdited(true);
                            updateField("slug", event.target.value);
                        }}
                        className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    />
                </div>

                {/* Description */}
                <div className="sm:col-span-2">
                    <label
                        htmlFor="edit-product-description"
                        className="mb-2 block text-sm font-medium text-slate-700"
                    >
                        Description
                    </label>

                    <textarea
                        id="edit-product-description"
                        rows={4}
                        value={form.description}
                        onChange={(event) =>
                            updateField("description", event.target.value)
                        }
                        placeholder="Describe your product..."
                        className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    />
                </div>

                {/* Category */}
                <div>
                    <label
                        htmlFor="edit-product-category"
                        className="mb-2 block text-sm font-medium text-slate-700"
                    >
                        Category *
                    </label>

                    <select
                        id="edit-product-category"
                        required
                        value={form.categoryId}
                        onChange={(event) =>
                            updateField("categoryId", event.target.value)
                        }
                        disabled={categoriesLoading || categories.length === 0}
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-50"
                    >
                        <option value="">
                            {categoriesLoading
                                ? "Loading categories..."
                                : "Select a category"}
                        </option>

                        {categories.map((category) => (
                            <option key={category.id} value={category.id}>
                                {category.name}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Status */}
                <div>
                    <label
                        htmlFor="edit-product-status"
                        className="mb-2 block text-sm font-medium text-slate-700"
                    >
                        Product Status
                    </label>

                    <select
                        id="edit-product-status"
                        value={form.status}
                        onChange={(event) =>
                            updateField(
                                "status",
                                event.target.value as ProductStatus,
                            )
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    >
                        <option value="DRAFT">Draft</option>
                        <option value="ACTIVE">Active</option>
                        <option value="ARCHIVED">Archived</option>
                    </select>
                </div>
            </div>

            {/* Error */}
            {error && (
                <p
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                >
                    {error}
                </p>
            )}

            {/* Actions */}
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
                <button
                    type="button"
                    onClick={onCancel}
                    disabled={loading}
                    className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                    Cancel
                </button>

                <button
                    type="submit"
                    disabled={loading || categoriesLoading}
                    className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {loading ? "Saving..." : "Save Changes"}
                </button>
            </div>
        </form>
    );
}
