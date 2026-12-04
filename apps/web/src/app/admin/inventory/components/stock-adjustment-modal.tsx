"use client";

import { useState } from "react";

import type {
    AdminInventoryItem,
    AdjustInventoryPayload,
    InventoryAdjustmentType,
} from "@/types/admin";

interface StockAdjustmentModalProps {
    item: AdminInventoryItem;
    onClose: () => void;
    onSubmit: (payload: AdjustInventoryPayload) => Promise<void>;
}

export function StockAdjustmentModal({
    item,
    onClose,
    onSubmit,
}: StockAdjustmentModalProps) {
    const [type, setType] = useState<InventoryAdjustmentType>("ADD");
    const [quantity, setQuantity] = useState("");
    const [reason, setReason] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError(null);

        const parsedQuantity = Number(quantity);

        if (
            !Number.isInteger(parsedQuantity) ||
            parsedQuantity < 1 ||
            parsedQuantity > 1_000_000
        ) {
            setError("Enter a valid quantity between 1 and 1,000,000.");
            return;
        }

        if (!reason.trim() || reason.trim().length > 500) {
            setError("Reason is required and must not exceed 500 characters.");
            return;
        }

        if (type === "REMOVE" && parsedQuantity > item.availableQuantity) {
            setError("Cannot remove more than the available stock.");
            return;
        }

        setSubmitting(true);

        try {
            await onSubmit({
                type,
                quantity: parsedQuantity,
                reason: reason.trim(),
            });
        } catch (submissionError) {
            setError(
                submissionError instanceof Error
                    ? submissionError.message
                    : "Unable to adjust inventory.",
            );
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !submitting) {
                    onClose();
                }
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="adjust-stock-title"
                className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
            >
                <div className="mb-6">
                    <h2
                        id="adjust-stock-title"
                        className="text-lg font-bold text-slate-900"
                    >
                        Adjust Inventory
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        {item.variant.product.name} · {item.variant.name}
                    </p>
                    <p className="mt-2 text-xs text-slate-400">
                        SKU: {item.variant.sku}
                    </p>
                </div>

                <div className="mb-5 grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-4 text-center">
                    <div>
                        <p className="text-xs text-slate-500">Physical</p>
                        <p className="mt-1 font-bold text-slate-900">
                            {item.quantity}
                        </p>
                    </div>
                    <div>
                        <p className="text-xs text-slate-500">Reserved</p>
                        <p className="mt-1 font-bold text-violet-600">
                            {item.reservedQuantity}
                        </p>
                    </div>
                    <div>
                        <p className="text-xs text-slate-500">Available</p>
                        <p className="mt-1 font-bold text-emerald-600">
                            {item.availableQuantity}
                        </p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                            Adjustment Type
                        </label>

                        <div className="grid grid-cols-2 gap-3">
                            {(["ADD", "REMOVE"] as const).map((value) => (
                                <button
                                    key={value}
                                    type="button"
                                    onClick={() => setType(value)}
                                    className={`rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${
                                        type === value
                                            ? value === "ADD"
                                                ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                                : "border-rose-300 bg-rose-50 text-rose-700"
                                            : "border-slate-200 text-slate-500 hover:bg-slate-50"
                                    }`}
                                >
                                    {value === "ADD"
                                        ? "Add Stock"
                                        : "Remove Stock"}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <label
                            htmlFor="adjustment-quantity"
                            className="mb-2 block text-sm font-medium text-slate-700"
                        >
                            Quantity
                        </label>
                        <input
                            id="adjustment-quantity"
                            type="number"
                            min={1}
                            max={1_000_000}
                            step={1}
                            required
                            value={quantity}
                            onChange={(event) =>
                                setQuantity(event.target.value)
                            }
                            placeholder="Enter quantity"
                            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                        />
                        {type === "REMOVE" && (
                            <p className="mt-1 text-xs text-slate-400">
                                Maximum removable quantity:{" "}
                                {item.availableQuantity}
                            </p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="adjustment-reason"
                            className="mb-2 block text-sm font-medium text-slate-700"
                        >
                            Reason
                        </label>
                        <textarea
                            id="adjustment-reason"
                            required
                            maxLength={500}
                            rows={3}
                            value={reason}
                            onChange={(event) => setReason(event.target.value)}
                            placeholder="Explain why this adjustment is required"
                            className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                        />
                        <p className="mt-1 text-right text-xs text-slate-400">
                            {reason.length}/500
                        </p>
                    </div>

                    {error && (
                        <p
                            role="alert"
                            className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700"
                        >
                            {error}
                        </p>
                    )}

                    <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={onClose}
                            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            disabled={submitting}
                            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {submitting ? "Saving..." : "Confirm Adjustment"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
