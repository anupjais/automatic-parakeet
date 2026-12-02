"use client";

import { useEffect, useState, Fragment } from "react";
import type {
    AdminProduct,
    AdminProductsResponse,
    ProductStatus,
} from "@/types/admin";

import { useRouter } from "next/navigation";
import { CreateProductForm } from "./create-product-form";
import { EditProductForm } from "./edit-product-form";

import { ProductVariantsManager } from "./product-variants-manager";
import { ProductImagesManager } from "./product-images-manager";

export function ProductsContent() {
    const [products, setProducts] = useState<AdminProduct[]>([]);
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const [searchInput, setSearchInput] = useState("");
    const [status, setStatus] = useState<ProductStatus | "">("");
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actionProductId, setActionProductId] = useState<string | null>(null);
    const [actionError, setActionError] = useState("");
    const [actionSuccess, setActionSuccess] = useState("");

    const router = useRouter();

    const [showCreateForm, setShowCreateForm] = useState(false);
    const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(
        null,
    );
    const [refreshKey, setRefreshKey] = useState(0);
    const [expandedProductId, setExpandedProductId] = useState<string | null>(
        null,
    );
    const [expandedImagesProductId, setExpandedImagesProductId] = useState<
        string | null
    >(null);

    useEffect(() => {
        const controller = new AbortController();

        async function loadProducts() {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams({
                    page: String(page),
                    limit: "10",
                    sortBy: "createdAt",
                    sortOrder: "desc",
                });

                if (search.trim()) params.set("search", search.trim());
                if (status) params.set("status", status);

                const response = await fetch(
                    `/api/v1/admin/products?${params.toString()}`,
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
                    throw new Error("Unable to load products.");
                }

                const result: AdminProductsResponse = await response.json();

                setProducts(result.items);
                setTotal(result.meta.total);
                setTotalPages(result.meta.totalPages);
            } catch (err) {
                if (err instanceof Error && err.name === "AbortError") return;

                setError(
                    err instanceof Error
                        ? err.message
                        : "Something went wrong.",
                );
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        void loadProducts();

        return () => controller.abort();
    }, [page, search, status, router, refreshKey]);

    useEffect(() => {
        const timeout = setTimeout(() => {
            setSearch(searchInput.trim());
            setPage(1);
        }, 300);

        return () => clearTimeout(timeout);
    }, [searchInput]);

    function handleStatusChange(value: string) {
        setStatus(value as ProductStatus | "");
        setPage(1);
    }

    function refreshProducts() {
        setEditingProduct(null);
        setShowCreateForm(false);
        setPage(1);
        setRefreshKey((current) => current + 1);
    }

    async function handleProductAction(
        product: AdminProduct,
        action: "archive" | "restore",
    ) {
        const confirmed = window.confirm(
            action === "archive"
                ? `Are you sure you want to archive "${product.name}"?`
                : `Restore "${product.name}" as a draft?`,
        );

        if (!confirmed) return;

        setActionProductId(product.id);
        setActionError("");
        setActionSuccess("");

        try {
            const response = await fetch(
                `/api/v1/admin/products/${product.id}/${action === "archive" ? "archive" : "restore-archive"}`,
                {
                    method: "PATCH",
                    credentials: "same-origin",
                },
            );

            const result = await response.json();

            if (response.status === 401 || response.status === 403) {
                router.push("/login");
                return;
            }

            if (!response.ok) {
                throw new Error(
                    result.message ?? `Unable to ${action} product.`,
                );
            }

            setActionSuccess(
                action === "archive"
                    ? "Product archived successfully."
                    : "Product restored as draft successfully.",
            );

            refreshProducts();
        } catch (err) {
            setActionError(
                err instanceof Error ? err.message : "Something went wrong.",
            );
        } finally {
            setActionProductId(null);
        }
    }

    const visibleVariants = products.reduce(
        (sum, product) => sum + product._count.variants,
        0,
    );

    const visibleImages = products.reduce(
        (sum, product) => sum + product._count.images,
        0,
    );

    const statusStyles: Record<
        ProductStatus,
        { label: string; className: string; dot: string }
    > = {
        ACTIVE: {
            label: "Active",
            className: "border-emerald-200 bg-emerald-50 text-emerald-700",
            dot: "bg-emerald-500",
        },
        DRAFT: {
            label: "Draft",
            className: "border-amber-200 bg-amber-50 text-amber-700",
            dot: "bg-amber-500",
        },
        ARCHIVED: {
            label: "Archived",
            className: "border-slate-200 bg-slate-100 text-slate-600",
            dot: "bg-slate-400",
        },
    };

    return (
        <div className="mx-auto max-w-[1600px] space-y-6">
            {/* Summary Cards */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm">
                    <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-slate-500">
                            Total products
                        </p>
                        <span className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                            <svg
                                className="size-5"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                aria-hidden="true"
                            >
                                <path d="M4 7.5 12 3l8 4.5-8 4.5-8-4.5Z" />
                                <path d="M4 7.5V17l8 4.5 8-4.5V7.5M12 12v9.5" />
                            </svg>
                        </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-slate-900">
                        {total}
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm">
                    <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-slate-500">
                            Visible variants
                        </p>
                        <span className="flex size-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                            <svg
                                className="size-5"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                aria-hidden="true"
                            >
                                <rect x="3" y="3" width="7" height="7" rx="2" />
                                <rect
                                    x="14"
                                    y="3"
                                    width="7"
                                    height="7"
                                    rx="2"
                                />
                                <rect
                                    x="3"
                                    y="14"
                                    width="7"
                                    height="7"
                                    rx="2"
                                />
                                <rect
                                    x="14"
                                    y="14"
                                    width="7"
                                    height="7"
                                    rx="2"
                                />
                            </svg>
                        </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-slate-900">
                        {visibleVariants}
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm">
                    <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-slate-500">
                            Visible images
                        </p>
                        <span className="flex size-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                            <svg
                                className="size-5"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                aria-hidden="true"
                            >
                                <rect
                                    x="3"
                                    y="4"
                                    width="18"
                                    height="16"
                                    rx="3"
                                />
                                <circle cx="8.5" cy="9" r="1.5" />
                                <path d="m4.5 17 4.5-4 3.5 3 2.5-2 4.5 4" />
                            </svg>
                        </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-slate-900">
                        {visibleImages}
                    </p>
                </div>
            </section>

            {/* Create Product */}
            <div className="flex justify-end">
                <button
                    type="button"
                    onClick={() => {
                        setEditingProduct(null);
                        setShowCreateForm((current) => !current);
                    }}
                    className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                >
                    {showCreateForm ? "Close Form" : "+ Create Product"}
                </button>
            </div>

            {showCreateForm && (
                <CreateProductForm
                    onCancel={() => setShowCreateForm(false)}
                    onSuccess={refreshProducts}
                />
            )}

            {/* Edit Product */}
            {editingProduct && (
                <EditProductForm
                    key={editingProduct.id}
                    product={editingProduct}
                    onCancel={() => setEditingProduct(null)}
                    onSuccess={refreshProducts}
                />
            )}

            {/* Action Feedback */}
            {actionError && (
                <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
                >
                    {actionError}
                </div>
            )}

            {actionSuccess && (
                <div
                    role="status"
                    className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"
                >
                    {actionSuccess}
                </div>
            )}

            {/* Product Listing */}
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative w-full sm:flex-1">
                        <svg
                            className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-slate-400"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            aria-hidden="true"
                        >
                            <circle cx="11" cy="11" r="7" />
                            <path d="m20 20-4-4" />
                        </svg>

                        <input
                            type="search"
                            value={searchInput}
                            onChange={(event) =>
                                setSearchInput(event.target.value)
                            }
                            placeholder="Search products by name or slug..."
                            aria-label="Search products"
                            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-11 pr-11 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-100/70 sm:max-w-md"
                        />

                        {searchInput && (
                            <button
                                type="button"
                                onClick={() => setSearchInput("")}
                                aria-label="Clear search"
                                className="absolute right-3 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
                            >
                                <svg
                                    className="size-4"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    aria-hidden="true"
                                >
                                    <path d="m7 7 10 10M17 7 7 17" />
                                </svg>
                            </button>
                        )}
                    </div>

                    <div className="relative">
                        <svg
                            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            aria-hidden="true"
                        >
                            <path d="M4 5h16M7 12h10M10 19h4" />
                        </svg>
                        <select
                            value={status}
                            onChange={(event) =>
                                handleStatusChange(event.target.value)
                            }
                            className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-9 text-sm font-medium text-slate-700 outline-none transition hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-100/70 sm:w-44"
                        >
                            <option value="">All statuses</option>
                            <option value="ACTIVE">Active</option>
                            <option value="DRAFT">Draft</option>
                            <option value="ARCHIVED">Archived</option>
                        </select>
                        <svg
                            className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            aria-hidden="true"
                        >
                            <path d="m7 10 5 5 5-5" />
                        </svg>
                    </div>
                </div>

                <div className="flex items-center justify-between px-5 py-3 text-sm">
                    <span className="font-medium text-slate-500">
                        <span className="text-slate-900">{total}</span>{" "}
                        {total === 1 ? "product" : "products"} found
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                        Page {page} of {totalPages}
                    </span>
                </div>

                {loading ? (
                    <div className="border-t border-slate-100 px-5 py-3">
                        {[0, 1, 2, 3, 4].map((row) => (
                            <div
                                key={row}
                                className="flex items-center gap-4 border-b border-slate-100 py-4 last:border-0"
                            >
                                <div className="size-11 animate-pulse rounded-xl bg-slate-100" />
                                <div className="flex-1 space-y-2">
                                    <div className="h-3 w-44 animate-pulse rounded bg-slate-100" />
                                    <div className="h-2.5 w-28 animate-pulse rounded bg-slate-100" />
                                </div>
                                <div className="hidden h-7 w-24 animate-pulse rounded-full bg-slate-100 sm:block" />
                                <div className="hidden h-7 w-16 animate-pulse rounded-full bg-slate-100 md:block" />
                            </div>
                        ))}
                    </div>
                ) : error ? (
                    <div className="m-5 flex flex-col items-center rounded-xl border border-rose-100 bg-rose-50 px-5 py-10 text-center">
                        <span className="flex size-11 items-center justify-center rounded-full bg-white text-rose-500 shadow-sm">
                            <svg
                                className="size-5"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                aria-hidden="true"
                            >
                                <circle cx="12" cy="12" r="9" />
                                <path d="M12 7v6M12 17h.01" />
                            </svg>
                        </span>
                        <p className="mt-3 text-sm font-semibold text-rose-700">
                            {error}
                        </p>
                    </div>
                ) : products.length === 0 ? (
                    <div className="flex flex-col items-center px-5 py-16 text-center">
                        <span className="flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                            <svg
                                className="size-7"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.7"
                                aria-hidden="true"
                            >
                                <path d="M4 7.5 12 3l8 4.5-8 4.5-8-4.5Z" />
                                <path d="M4 7.5V17l8 4.5 8-4.5V7.5M12 12v9.5" />
                            </svg>
                        </span>
                        <p className="mt-4 font-semibold text-slate-900">
                            No products found
                        </p>
                        <p className="mt-1 max-w-sm text-sm text-slate-500">
                            Try adjusting your search or status filter.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[850px] text-left text-sm">
                            <thead>
                                <tr className="border-y border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    <th className="px-5 py-3.5">Product</th>
                                    <th className="px-5 py-3.5">Category</th>
                                    <th className="px-5 py-3.5">Status</th>
                                    <th className="px-5 py-3.5 text-center">
                                        Variants
                                    </th>
                                    <th className="px-5 py-3.5 text-center">
                                        Images
                                    </th>
                                    <th className="px-5 py-3.5 text-right">
                                        Actions
                                    </th>
                                </tr>
                            </thead>

                            <tbody>
                                {products.map((product) => (
                                    <Fragment key={product.id}>
                                        <tr className="border-b border-slate-100 transition-colors last:border-0 hover:bg-indigo-50/30">
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-gradient-to-br from-slate-50 to-slate-100 text-sm font-bold text-slate-500">
                                                        {product.name
                                                            .slice(0, 2)
                                                            .toUpperCase()}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="max-w-xs truncate font-semibold text-slate-900">
                                                            {product.name}
                                                        </p>
                                                        <p className="mt-1 max-w-xs truncate text-xs text-slate-500">
                                                            /{product.slug}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="px-5 py-4">
                                                <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600">
                                                    {product.category.name}
                                                </span>
                                            </td>

                                            <td className="px-5 py-4">
                                                <span
                                                    className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusStyles[product.status].className}`}
                                                >
                                                    <span
                                                        className={`size-1.5 rounded-full ${statusStyles[product.status].dot}`}
                                                    />
                                                    {
                                                        statusStyles[
                                                            product.status
                                                        ].label
                                                    }
                                                </span>
                                            </td>

                                            <td className="px-5 py-4 text-center font-semibold tabular-nums text-slate-700">
                                                {product._count.variants}
                                            </td>

                                            <td className="px-5 py-4 text-center font-semibold tabular-nums text-slate-700">
                                                {product._count.images}
                                            </td>

                                            <td className="px-5 py-4 text-right">
                                                <div className="flex justify-end gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setShowCreateForm(
                                                                false,
                                                            );
                                                            setEditingProduct(
                                                                product,
                                                            );
                                                        }}
                                                        className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-100"
                                                    >
                                                        Edit
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setExpandedProductId(
                                                                (current) =>
                                                                    current ===
                                                                    product.id
                                                                        ? null
                                                                        : product.id,
                                                            )
                                                        }
                                                        className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-700 transition hover:bg-violet-100"
                                                    >
                                                        {expandedProductId ===
                                                        product.id
                                                            ? "Hide Variants"
                                                            : "Manage Variants"}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setExpandedImagesProductId(
                                                                (current) =>
                                                                    current ===
                                                                    product.id
                                                                        ? null
                                                                        : product.id,
                                                            )
                                                        }
                                                        className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 transition hover:bg-amber-100"
                                                    >
                                                        {expandedImagesProductId ===
                                                        product.id
                                                            ? "Hide Images"
                                                            : "Manage Images"}
                                                    </button>
                                                    {product.status ===
                                                    "ARCHIVED" ? (
                                                        <button
                                                            type="button"
                                                            disabled={
                                                                actionProductId ===
                                                                product.id
                                                            }
                                                            onClick={() =>
                                                                handleProductAction(
                                                                    product,
                                                                    "restore",
                                                                )
                                                            }
                                                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
                                                        >
                                                            {actionProductId ===
                                                            product.id
                                                                ? "Processing..."
                                                                : "Restore"}
                                                        </button>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            disabled={
                                                                actionProductId ===
                                                                product.id
                                                            }
                                                            onClick={() =>
                                                                handleProductAction(
                                                                    product,
                                                                    "archive",
                                                                )
                                                            }
                                                            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                                                        >
                                                            {actionProductId ===
                                                            product.id
                                                                ? "Processing..."
                                                                : "Archive"}
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>

                                        {expandedProductId === product.id && (
                                            <tr className="border-b border-slate-200 bg-slate-50/50">
                                                <td
                                                    colSpan={6}
                                                    className="p-4 sm:p-5"
                                                >
                                                    <ProductVariantsManager
                                                        productId={product.id}
                                                        onVariantsChanged={
                                                            refreshProducts
                                                        }
                                                    />
                                                </td>
                                            </tr>
                                        )}
                                        {expandedImagesProductId ===
                                            product.id && (
                                            <tr className="border-b border-slate-200 bg-slate-50/50">
                                                <td
                                                    colSpan={6}
                                                    className="p-4 sm:p-5"
                                                >
                                                    <ProductImagesManager
                                                        productId={product.id}
                                                        images={product.images}
                                                        onImagesChanged={
                                                            refreshProducts
                                                        }
                                                    />
                                                </td>
                                            </tr>
                                        )}
                                    </Fragment>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Pagination */}
                <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4">
                    <p className="hidden text-xs text-slate-400 sm:block">
                        Showing {products.length} on this page
                    </p>
                    <div className="ml-auto flex items-center gap-2">
                        <button
                            type="button"
                            disabled={page <= 1 || loading}
                            onClick={() => setPage((current) => current - 1)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <svg
                                className="size-4"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                aria-hidden="true"
                            >
                                <path d="m15 18-6-6 6-6" />
                            </svg>
                            Previous
                        </button>
                        <button
                            type="button"
                            disabled={page >= totalPages || loading}
                            onClick={() => setPage((current) => current + 1)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            Next
                            <svg
                                className="size-4"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                aria-hidden="true"
                            >
                                <path d="m9 18 6-6-6-6" />
                            </svg>
                        </button>
                    </div>
                </div>
            </section>
        </div>
    );
}
