"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import type { AdminCategory } from "@/types/admin";
import { useRouter } from "next/navigation";

interface CreateCategoryFormProps {
    categories: AdminCategory[];
    onSuccess: () => void;
    onCancel: () => void;
}

interface CategoryFormData {
    name: string;
    slug: string;
    description: string;
    parentId: string;
    sortOrder: string;
}

const initialForm: CategoryFormData = {
    name: "",
    slug: "",
    description: "",
    parentId: "",
    sortOrder: "0",
};

function generateSlug(value: string) {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

export function CreateCategoryForm({
    categories,
    onSuccess,
    onCancel,
}: CreateCategoryFormProps) {
    const [form, setForm] = useState<CategoryFormData>(initialForm);
    const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const router = useRouter();

    function updateField<K extends keyof CategoryFormData>(
        field: K,
        value: CategoryFormData[K],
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
        const sortOrder = Number(form.sortOrder);

        if (name.length < 2 || name.length > 100) {
            setError("Name must contain between 2 and 100 characters.");
            return;
        }

        if (
            slug.length < 2 ||
            slug.length > 150 ||
            !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
        ) {
            setError(
                "Slug must contain 2–150 characters using lowercase letters, numbers, and hyphens.",
            );
            return;
        }

        if (
            !Number.isInteger(sortOrder) ||
            sortOrder < 0 ||
            sortOrder > 10000
        ) {
            setError("Sort order must be an integer between 0 and 10,000.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch("/api/v1/admin/categories", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                credentials: "same-origin",
                body: JSON.stringify({
                    name,
                    slug,
                    description: form.description.trim() || undefined,
                    parentId: form.parentId || undefined,
                    sortOrder,
                }),
            });

            const result = await response.json();

            if (response.status === 401 || response.status === 403) {
                router.push("/login");
                return;
            }

            if (!response.ok) {
                throw new Error(result.message || "Unable to create category.");
            }

            setForm(initialForm);
            setSlugManuallyEdited(false);
            onSuccess();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Something went wrong.",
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
                    Create Category
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                    Add a new category to your product catalogue.
                </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
                <div>
                    <label
                        htmlFor="category-name"
                        className="mb-2 block text-sm font-medium text-slate-700"
                    >
                        Category Name *
                    </label>
                    <input
                        id="category-name"
                        required
                        minLength={2}
                        maxLength={100}
                        value={form.name}
                        onChange={(event) =>
                            handleNameChange(event.target.value)
                        }
                        placeholder="e.g. Electronics"
                        className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    />
                </div>

                <div>
                    <label
                        htmlFor="category-slug"
                        className="mb-2 block text-sm font-medium text-slate-700"
                    >
                        Slug *
                    </label>
                    <input
                        id="category-slug"
                        required
                        minLength={2}
                        maxLength={150}
                        pattern="[a-z0-9]+(-[a-z0-9]+)*"
                        value={form.slug}
                        onChange={(event) => {
                            setSlugManuallyEdited(true);
                            updateField("slug", event.target.value);
                        }}
                        placeholder="electronics"
                        className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    />
                </div>

                <div className="sm:col-span-2">
                    <label
                        htmlFor="category-description"
                        className="mb-2 block text-sm font-medium text-slate-700"
                    >
                        Description
                    </label>
                    <textarea
                        id="category-description"
                        rows={3}
                        value={form.description}
                        onChange={(event) =>
                            updateField("description", event.target.value)
                        }
                        placeholder="Describe this category..."
                        className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    />
                </div>

                <div>
                    <label
                        htmlFor="category-parent"
                        className="mb-2 block text-sm font-medium text-slate-700"
                    >
                        Parent Category
                    </label>
                    <select
                        id="category-parent"
                        value={form.parentId}
                        onChange={(event) =>
                            updateField("parentId", event.target.value)
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    >
                        <option value="">No parent category</option>
                        {categories
                            .filter((category) => category.isActive)
                            .map((category) => (
                                <option key={category.id} value={category.id}>
                                    {category.name}
                                </option>
                            ))}
                    </select>
                </div>

                <div>
                    <label
                        htmlFor="category-sort-order"
                        className="mb-2 block text-sm font-medium text-slate-700"
                    >
                        Sort Order
                    </label>
                    <input
                        id="category-sort-order"
                        type="number"
                        min={0}
                        max={10000}
                        step={1}
                        value={form.sortOrder}
                        onChange={(event) =>
                            updateField("sortOrder", event.target.value)
                        }
                        className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    />
                </div>
            </div>

            {error && (
                <p
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                >
                    {error}
                </p>
            )}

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
                    disabled={loading}
                    className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {loading ? "Creating..." : "Create Category"}
                </button>
            </div>
        </form>
    );
}
