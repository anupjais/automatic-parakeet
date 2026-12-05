"use client";

import { useCallback, useEffect, useState } from "react";
import type {
    AdminProductVariant,
    CreateProductVariantPayload,
    UpdateProductVariantPayload,
} from "@/types/admin";
import { useRouter } from "next/navigation";

interface ProductVariantsManagerProps {
    productId: string;
    onVariantsChanged: () => void;
}

interface VariantFormState {
    sku: string;
    name: string;
    price: string;
    compareAtPrice: string;
    attributes: string;
    quantity: string;
    lowStockThreshold: string;
}

const INITIAL_FORM: VariantFormState = {
    sku: "",
    name: "",
    price: "",
    compareAtPrice: "",
    attributes: "{}",
    quantity: "0",
    lowStockThreshold: "5",
};

export function ProductVariantsManager({
    productId,
    onVariantsChanged,
}: ProductVariantsManagerProps) {
    const router = useRouter();

    const [variants, setVariants] = useState<AdminProductVariant[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [saving, setSaving] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [editingVariant, setEditingVariant] =
        useState<AdminProductVariant | null>(null);
    const [form, setForm] = useState<VariantFormState>(INITIAL_FORM);

    const fetchVariants = useCallback(async (): Promise<
        AdminProductVariant[]
    > => {
        const response = await fetch(
            `/api/v1/admin/products/${productId}/variants`,
            {
                credentials: "same-origin",
                cache: "no-store",
            },
        );

        if (response.status === 401 || response.status === 403) {
            router.push("/login");
            throw new Error("Authentication required.");
        }

        if (!response.ok) {
            throw new Error("Unable to load product variants.");
        }

        return response.json() as Promise<AdminProductVariant[]>;
    }, [productId, router]);

    const loadVariants = useCallback(async () => {
        setError("");

        try {
            const result = await fetchVariants();
            setVariants(result);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Something went wrong.",
            );
        } finally {
            setLoading(false);
        }
    }, [fetchVariants]);

    useEffect(() => {
        let ignore = false;

        async function initializeVariants() {
            try {
                const result = await fetchVariants();

                if (!ignore) {
                    setVariants(result);
                }
            } catch (err) {
                if (!ignore) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Something went wrong.",
                    );
                }
            } finally {
                if (!ignore) {
                    setLoading(false);
                }
            }
        }

        void initializeVariants();

        return () => {
            ignore = true;
        };
    }, [fetchVariants]);

    function openCreateForm() {
        setEditingVariant(null);
        setForm(INITIAL_FORM);
        setError("");
        setSuccess("");
        setShowForm(true);
    }

    function openEditForm(variant: AdminProductVariant) {
        setEditingVariant(variant);

        setForm({
            sku: variant.sku,
            name: variant.name,
            price: variant.price,
            compareAtPrice: variant.compareAtPrice ?? "",
            attributes: JSON.stringify(variant.attributes, null, 2),
            quantity: String(variant.inventory?.quantity ?? 0),
            lowStockThreshold: String(
                variant.inventory?.lowStockThreshold ?? 5,
            ),
        });

        setError("");
        setSuccess("");
        setShowForm(true);
    }

    function closeForm() {
        setShowForm(false);
        setEditingVariant(null);
        setForm(INITIAL_FORM);
    }

    function updateField(field: keyof VariantFormState, value: string) {
        setForm((current) => ({
            ...current,
            [field]: value,
        }));
    }

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");
        setSuccess("");

        let attributes: Record<string, unknown>;

        try {
            const parsed: unknown = JSON.parse(form.attributes);

            if (
                parsed === null ||
                typeof parsed !== "object" ||
                Array.isArray(parsed)
            ) {
                throw new Error("Attributes must be a JSON object.");
            }

            attributes = parsed as Record<string, unknown>;
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Invalid attributes JSON.",
            );
            return;
        }

        const price = Number(form.price);
        const compareAtPrice = form.compareAtPrice.trim()
            ? Number(form.compareAtPrice)
            : undefined;
        const quantity = Number(form.quantity);
        const lowStockThreshold = Number(form.lowStockThreshold);

        if (
            !Number.isFinite(price) ||
            price <= 0 ||
            (compareAtPrice !== undefined &&
                (!Number.isFinite(compareAtPrice) ||
                    compareAtPrice <= price)) ||
            !Number.isInteger(quantity) ||
            quantity < 0 ||
            !Number.isInteger(lowStockThreshold) ||
            lowStockThreshold < 0
        ) {
            setError(
                "Enter valid prices and non-negative whole-number inventory values. Compare-at price must exceed selling price.",
            );
            return;
        }

        const payload: CreateProductVariantPayload = {
            sku: form.sku.trim(),
            name: form.name.trim(),
            price: form.price.trim(),
            ...(compareAtPrice !== undefined
                ? { compareAtPrice: form.compareAtPrice.trim() }
                : {}),
            attributes,
        };

        if (!payload.sku || !payload.name) {
            setError("SKU and variant name are required.");
            return;
        }

        const url = editingVariant
            ? `/api/v1/admin/products/${productId}/variants/${editingVariant.id}`
            : `/api/v1/admin/products/${productId}/variants`;

        const method = editingVariant ? "PATCH" : "POST";

        const requestBody:
            | CreateProductVariantPayload
            | UpdateProductVariantPayload = editingVariant
            ? payload
            : {
                  ...payload,
                  inventory: {
                      quantity,
                      lowStockThreshold,
                  },
              };

        setSaving(true);

        try {
            const response = await fetch(url, {
                method,
                credentials: "same-origin",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(requestBody),
            });

            const result = await response.json();

            if (response.status === 401 || response.status === 403) {
                router.push("/login");
                return;
            }

            if (!response.ok) {
                throw new Error(
                    result.message ?? "Unable to save product variant.",
                );
            }

            setSuccess(
                editingVariant
                    ? "Variant updated successfully."
                    : "Variant created successfully.",
            );

            closeForm();

            setLoading(true);
            await loadVariants();
            onVariantsChanged();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Something went wrong.",
            );
        } finally {
            setSaving(false);
        }
    }

    async function toggleVariantStatus(variant: AdminProductVariant) {
        setError("");
        setSuccess("");

        try {
            const response = await fetch(
                `/api/v1/admin/products/${productId}/variants/${variant.id}/status`,
                {
                    method: "PATCH",
                    credentials: "same-origin",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        isActive: !variant.isActive,
                    }),
                },
            );

            const result = await response.json();

            if (response.status === 401 || response.status === 403) {
                router.push("/login");
                return;
            }

            if (!response.ok) {
                throw new Error(
                    result.message ?? "Unable to update variant status.",
                );
            }

            setSuccess(
                variant.isActive
                    ? "Variant deactivated successfully."
                    : "Variant activated successfully.",
            );

            setLoading(true);
            await loadVariants();
            onVariantsChanged();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Something went wrong.",
            );
        }
    }

    return (
        <section className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h3 className="font-semibold text-slate-900">
                        Product variants
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                        Manage SKUs, pricing, attributes and inventory.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={openCreateForm}
                    className="rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                    + Add variant
                </button>
            </div>

            {error && (
                <div
                    role="alert"
                    className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                >
                    {error}
                </div>
            )}

            {success && (
                <div
                    role="status"
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
                >
                    {success}
                </div>
            )}

            {showForm && (
                <form
                    onSubmit={handleSubmit}
                    className="space-y-4 rounded-xl border border-indigo-100 bg-white p-4"
                >
                    <div className="flex items-center justify-between">
                        <h4 className="font-semibold text-slate-900">
                            {editingVariant ? "Edit variant" : "Create variant"}
                        </h4>

                        <button
                            type="button"
                            onClick={closeForm}
                            className="text-sm font-medium text-slate-500 hover:text-slate-900"
                        >
                            Close
                        </button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <label className="space-y-1.5">
                            <span className="text-xs font-medium text-slate-600">
                                SKU *
                            </span>
                            <input
                                required
                                maxLength={100}
                                value={form.sku}
                                onChange={(event) =>
                                    updateField("sku", event.target.value)
                                }
                                placeholder="e.g. PROD-BLK-M"
                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                            />
                        </label>

                        <label className="space-y-1.5">
                            <span className="text-xs font-medium text-slate-600">
                                Variant name *
                            </span>
                            <input
                                required
                                maxLength={120}
                                value={form.name}
                                onChange={(event) =>
                                    updateField("name", event.target.value)
                                }
                                placeholder="e.g. Black / Medium"
                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                            />
                        </label>

                        <label className="space-y-1.5">
                            <span className="text-xs font-medium text-slate-600">
                                Selling price *
                            </span>
                            <input
                                required
                                type="number"
                                min="0.01"
                                step="0.01"
                                value={form.price}
                                onChange={(event) =>
                                    updateField("price", event.target.value)
                                }
                                placeholder="999.00"
                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                            />
                        </label>

                        <label className="space-y-1.5">
                            <span className="text-xs font-medium text-slate-600">
                                Compare-at price
                            </span>
                            <input
                                type="number"
                                min="0.01"
                                step="0.01"
                                value={form.compareAtPrice}
                                onChange={(event) =>
                                    updateField(
                                        "compareAtPrice",
                                        event.target.value,
                                    )
                                }
                                placeholder="1299.00"
                                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                            />
                        </label>
                    </div>

                    {!editingVariant && (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <label className="space-y-1.5">
                                <span className="text-xs font-medium text-slate-600">
                                    Initial quantity
                                </span>
                                <input
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={form.quantity}
                                    onChange={(event) =>
                                        updateField(
                                            "quantity",
                                            event.target.value,
                                        )
                                    }
                                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                                />
                            </label>

                            <label className="space-y-1.5">
                                <span className="text-xs font-medium text-slate-600">
                                    Low-stock threshold
                                </span>
                                <input
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={form.lowStockThreshold}
                                    onChange={(event) =>
                                        updateField(
                                            "lowStockThreshold",
                                            event.target.value,
                                        )
                                    }
                                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                                />
                            </label>
                        </div>
                    )}

                    {editingVariant && (
                        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                            Inventory is managed separately and is not changed
                            when editing variant details.
                        </p>
                    )}

                    <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-slate-600">
                            Attributes (JSON object)
                        </span>
                        <textarea
                            rows={4}
                            value={form.attributes}
                            onChange={(event) =>
                                updateField("attributes", event.target.value)
                            }
                            spellCheck={false}
                            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 font-mono text-xs outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                        />
                        <span className="text-xs text-slate-400">
                            Example: {"{"}&quot;color&quot;: &quot;Black&quot;,
                            &quot;size&quot;: &quot;M&quot;{"}"}
                        </span>
                    </label>

                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={closeForm}
                            disabled={saving}
                            className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            disabled={saving}
                            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {saving
                                ? "Saving..."
                                : editingVariant
                                  ? "Save changes"
                                  : "Create variant"}
                        </button>
                    </div>
                </form>
            )}

            {loading ? (
                <div className="py-8 text-center text-sm text-slate-500">
                    Loading variants...
                </div>
            ) : variants.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
                    <p className="font-medium text-slate-700">
                        No variants yet
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                        Add the first variant for this product.
                    </p>
                </div>
            ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                    <table className="w-full min-w-[760px] text-left text-sm">
                        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                            <tr>
                                <th className="px-4 py-3">Variant</th>
                                <th className="px-4 py-3">SKU</th>
                                <th className="px-4 py-3 text-right">Price</th>
                                <th className="px-4 py-3 text-center">Stock</th>
                                <th className="px-4 py-3 text-center">
                                    Status
                                </th>
                                <th className="px-4 py-3 text-right">
                                    Actions
                                </th>
                            </tr>
                        </thead>

                        <tbody>
                            {variants.map((variant) => {
                                const quantity =
                                    variant.inventory?.quantity ?? 0;
                                const reserved =
                                    variant.inventory?.reservedQuantity ?? 0;
                                const available = quantity - reserved;
                                const threshold =
                                    variant.inventory?.lowStockThreshold ?? 5;

                                return (
                                    <tr
                                        key={variant.id}
                                        className="border-t border-slate-100"
                                    >
                                        <td className="px-4 py-3">
                                            <p className="font-semibold text-slate-800">
                                                {variant.name}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-400">
                                                {Object.entries(
                                                    variant.attributes ?? {},
                                                )
                                                    .map(
                                                        ([key, value]) =>
                                                            `${key}: ${String(value)}`,
                                                    )
                                                    .join(" · ") ||
                                                    "No attributes"}
                                            </p>
                                        </td>

                                        <td className="px-4 py-3 font-mono text-xs text-slate-600">
                                            {variant.sku}
                                        </td>

                                        <td className="px-4 py-3 text-right">
                                            <p className="font-semibold tabular-nums text-slate-800">
                                                ₹
                                                {Number(variant.price).toFixed(
                                                    2,
                                                )}
                                            </p>
                                            {variant.compareAtPrice && (
                                                <p className="text-xs text-slate-400 line-through">
                                                    ₹
                                                    {Number(
                                                        variant.compareAtPrice,
                                                    ).toFixed(2)}
                                                </p>
                                            )}
                                        </td>

                                        <td className="px-4 py-3 text-center">
                                            <p
                                                className={`font-semibold tabular-nums ${
                                                    available <= 0
                                                        ? "text-rose-600"
                                                        : available <= threshold
                                                          ? "text-amber-600"
                                                          : "text-emerald-600"
                                                }`}
                                            >
                                                {available}
                                            </p>
                                            <p className="text-xs text-slate-400">
                                                {reserved} reserved
                                            </p>
                                        </td>

                                        <td className="px-4 py-3 text-center">
                                            <span
                                                className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                                                    variant.isActive
                                                        ? "bg-emerald-50 text-emerald-700"
                                                        : "bg-slate-100 text-slate-600"
                                                }`}
                                            >
                                                {variant.isActive
                                                    ? "Active"
                                                    : "Inactive"}
                                            </span>
                                        </td>

                                        <td className="px-4 py-3">
                                            <div className="flex justify-end gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        openEditForm(variant)
                                                    }
                                                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                                                >
                                                    Edit
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        void toggleVariantStatus(
                                                            variant,
                                                        )
                                                    }
                                                    className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                                                        variant.isActive
                                                            ? "border border-rose-200 text-rose-600 hover:bg-rose-50"
                                                            : "border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                                    }`}
                                                >
                                                    {variant.isActive
                                                        ? "Deactivate"
                                                        : "Activate"}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}
