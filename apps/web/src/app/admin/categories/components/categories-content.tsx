"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import type { AdminCategoriesResponse, AdminCategory } from "@/types/admin";

import { CreateCategoryForm } from "./create-category-form";
import { EditCategoryForm } from "../edit-category-form";

type CategoryFilter = "all" | "active" | "inactive";

export function CategoriesContent() {
    const router = useRouter();

    const [categories, setCategories] = useState<AdminCategory[]>([]);
    const [page, setPage] = useState(1);
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState<CategoryFilter>("all");

    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [showCreateForm, setShowCreateForm] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const [editingCategory, setEditingCategory] =
        useState<AdminCategory | null>(null);

    const [deactivatingCategoryId, setDeactivatingCategoryId] = useState<
        string | null
    >(null);
    const [actionError, setActionError] = useState("");

    useEffect(() => {
        const timeout = setTimeout(() => {
            setSearch(searchInput.trim());
            setPage(1);
        }, 300);

        return () => clearTimeout(timeout);
    }, [searchInput]);

    useEffect(() => {
        const controller = new AbortController();

        async function loadCategories() {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams({
                    page: String(page),
                    limit: "10",
                    sortBy: "sortOrder",
                    sortOrder: "asc",
                });

                if (search) params.set("search", search);

                if (filter !== "all") {
                    params.set("isActive", String(filter === "active"));
                }

                const response = await fetch(
                    `/api/v1/admin/categories?${params.toString()}`,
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

                setCategories(result.items);
                setTotal(result.meta.total);
                setTotalPages(result.meta.totalPages);
            } catch (err) {
                if (err instanceof Error && err.name === "AbortError") {
                    return;
                }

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

        void loadCategories();

        return () => controller.abort();
    }, [page, search, filter, router, refreshKey]);

    const activeCount = categories.filter(
        (category) => category.isActive,
    ).length;

    const parentCount = categories.filter(
        (category) => category.parentId === null,
    ).length;

    const statusStyles = {
        active: "border-emerald-200 bg-emerald-50 text-emerald-700",
        inactive: "border-slate-200 bg-slate-100 text-slate-600",
    };

    async function handleToggleCategory(category: AdminCategory) {
        const nextStatus = !category.isActive;
        const action = nextStatus ? "activate" : "deactivate";

        const confirmed = window.confirm(
            `Are you sure you want to ${action} "${category.name}"?`,
        );

        if (!confirmed) return;

        setDeactivatingCategoryId(category.id);
        setActionError("");

        try {
            const response = await fetch(
                `/api/v1/admin/categories/${encodeURIComponent(category.id)}`,
                {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    credentials: "same-origin",
                    cache: "no-store",
                    body: JSON.stringify({ isActive: nextStatus }),
                },
            );

            if (response.status === 401 || response.status === 403) {
                router.push("/login");
                return;
            }

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || `Unable to ${action} category.`,
                );
            }

            setRefreshKey((current) => current + 1);
        } catch (err) {
            setActionError(
                err instanceof Error ? err.message : "Something went wrong.",
            );
        } finally {
            setDeactivatingCategoryId(null);
        }
    }

    return (
        <div className="mx-auto max-w-[1600px] space-y-6">
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm">
                    <p className="text-sm font-medium text-slate-500">
                        Total categories
                    </p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">
                        {total}
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm">
                    <p className="text-sm font-medium text-slate-500">
                        Active on this page
                    </p>
                    <p className="mt-2 text-2xl font-bold text-emerald-700">
                        {activeCount}
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm">
                    <p className="text-sm font-medium text-slate-500">
                        Parent categories on this page
                    </p>
                    <p className="mt-2 text-2xl font-bold text-indigo-700">
                        {parentCount}
                    </p>
                </div>
            </section>

            {/* Create Category */}
            <div className="flex justify-end">
                <button
                    type="button"
                    onClick={() => setShowCreateForm((current) => !current)}
                    className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                >
                    {showCreateForm ? "Close Form" : "+ Create Category"}
                </button>
            </div>

            {showCreateForm && (
                <CreateCategoryForm
                    categories={categories}
                    onCancel={() => setShowCreateForm(false)}
                    onSuccess={() => {
                        setShowCreateForm(false);
                        setPage(1);
                        setRefreshKey((current) => current + 1);
                    }}
                />
            )}

            {editingCategory && (
                <EditCategoryForm
                    category={editingCategory}
                    categories={categories}
                    onCancel={() => setEditingCategory(null)}
                    onSuccess={() => {
                        setEditingCategory(null);
                        setRefreshKey((current) => current + 1);
                    }}
                />
            )}

            {actionError && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {actionError}
                </p>
            )}

            {/* Category Listing */}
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
                            placeholder="Search categories by name or slug..."
                            aria-label="Search categories"
                            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-11 pr-11 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-100/70"
                        />

                        {searchInput && (
                            <button
                                type="button"
                                onClick={() => setSearchInput("")}
                                aria-label="Clear search"
                                className="absolute right-3 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                            >
                                ✕
                            </button>
                        )}
                    </div>

                    <select
                        value={filter}
                        onChange={(event) => {
                            setFilter(event.target.value as CategoryFilter);
                            setPage(1);
                        }}
                        aria-label="Filter categories by status"
                        className="h-11 rounded-xl border border-slate-200 bg-slate-50/60 px-4 text-sm font-medium text-slate-700 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100/70"
                    >
                        <option value="all">All statuses</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                    </select>
                </div>

                <div className="flex items-center justify-between px-5 py-3 text-sm">
                    <span className="font-medium text-slate-500">
                        <span className="text-slate-900">{total}</span>{" "}
                        {total === 1 ? "category" : "categories"} found
                    </span>

                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                        Page {page} of {totalPages}
                    </span>
                </div>

                {loading ? (
                    <div className="space-y-4 px-5 py-8">
                        {[0, 1, 2, 3, 4].map((row) => (
                            <div
                                key={row}
                                className="flex animate-pulse items-center gap-4"
                            >
                                <div className="size-10 rounded-xl bg-slate-100" />
                                <div className="flex-1 space-y-2">
                                    <div className="h-3 w-40 rounded bg-slate-100" />
                                    <div className="h-2.5 w-28 rounded bg-slate-100" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : error ? (
                    <p className="px-5 py-16 text-center text-sm text-rose-600">
                        {error}
                    </p>
                ) : categories.length === 0 ? (
                    <div className="px-5 py-16 text-center">
                        <p className="font-semibold text-slate-900">
                            No categories found
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                            Try adjusting your search or status filter.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[950px] text-left text-sm">
                            <thead>
                                <tr className="border-y border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    <th className="px-5 py-3.5">Category</th>
                                    <th className="px-5 py-3.5">Parent</th>
                                    <th className="px-5 py-3.5">Status</th>
                                    <th className="px-5 py-3.5 text-center">
                                        Products
                                    </th>
                                    <th className="px-5 py-3.5 text-center">
                                        Subcategories
                                    </th>
                                    <th className="px-5 py-3.5 text-center">
                                        Sort order
                                    </th>
                                    <th className="px-5 py-3.5 text-center">
                                        Actions
                                    </th>
                                </tr>
                            </thead>

                            <tbody>
                                {categories.map((category) => (
                                    <tr
                                        key={category.id}
                                        className="border-b border-slate-100 transition-colors last:border-0 hover:bg-indigo-50/30"
                                    >
                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-500">
                                                    {category.name
                                                        .slice(0, 2)
                                                        .toUpperCase()}
                                                </div>

                                                <div className="min-w-0">
                                                    <p className="font-semibold text-slate-900">
                                                        {category.name}
                                                    </p>
                                                    <p className="mt-1 text-xs text-slate-500">
                                                        /{category.slug}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>

                                        <td className="px-5 py-4 text-slate-600">
                                            {category.parent?.name ?? "—"}
                                        </td>

                                        <td className="px-5 py-4">
                                            <span
                                                className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                                                    category.isActive
                                                        ? statusStyles.active
                                                        : statusStyles.inactive
                                                }`}
                                            >
                                                {category.isActive
                                                    ? "Active"
                                                    : "Inactive"}
                                            </span>
                                        </td>

                                        <td className="px-5 py-4 text-center font-semibold tabular-nums text-slate-700">
                                            {category._count.products}
                                        </td>

                                        <td className="px-5 py-4 text-center font-semibold tabular-nums text-slate-700">
                                            {category._count.children}
                                        </td>

                                        <td className="px-5 py-4 text-center font-semibold tabular-nums text-slate-700">
                                            {category.sortOrder}
                                        </td>

                                        {/* Actions */}
                                        {/* Actions */}
                                        <td className="px-5 py-4 text-center">
                                            <div className="flex items-center justify-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setShowCreateForm(
                                                            false,
                                                        );
                                                        setEditingCategory(
                                                            category,
                                                        );
                                                    }}
                                                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                                                >
                                                    Edit
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        void handleToggleCategory(
                                                            category,
                                                        )
                                                    }
                                                    disabled={
                                                        deactivatingCategoryId ===
                                                        category.id
                                                    }
                                                    className={`rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                                        category.isActive
                                                            ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                                                            : "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                                                    }`}
                                                >
                                                    {deactivatingCategoryId ===
                                                    category.id
                                                        ? "Updating..."
                                                        : category.isActive
                                                          ? "Deactivate"
                                                          : "Activate"}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4">
                    <p className="hidden text-xs text-slate-400 sm:block">
                        Showing {categories.length} on this page
                    </p>

                    <div className="ml-auto flex items-center gap-2">
                        <button
                            type="button"
                            disabled={page <= 1 || loading}
                            onClick={() => setPage((current) => current - 1)}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            Previous
                        </button>

                        <button
                            type="button"
                            disabled={page >= totalPages || loading}
                            onClick={() => setPage((current) => current + 1)}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            Next
                        </button>
                    </div>
                </div>
            </section>
        </div>
    );
}
