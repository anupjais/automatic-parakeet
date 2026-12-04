"use client";

import { useState } from "react";

import type {
    AdminCoupon,
    CouponType,
    UpdateCouponPayload,
} from "@/types/admin";

interface CouponEditFormProps {
    coupon: AdminCoupon;
    onClose: () => void;
    onUpdated: (payload: UpdateCouponPayload) => Promise<boolean>;
}

function toLocalDateTime(value: string | null): string {
    if (!value) return "";

    const date = new Date(value);
    const offset = date.getTimezoneOffset() * 60_000;

    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function CouponEditForm({
    coupon,
    onClose,
    onUpdated,
}: CouponEditFormProps) {
    const [type, setType] = useState<CouponType>(coupon.type);
    const [value, setValue] = useState(String(coupon.value));
    const [minimumOrderAmount, setMinimumOrderAmount] = useState(
        coupon.minimumOrderAmount ?? "",
    );
    const [maximumDiscount, setMaximumDiscount] = useState(
        coupon.maximumDiscount ?? "",
    );
    const [usageLimit, setUsageLimit] = useState(
        coupon.usageLimit?.toString() ?? "",
    );
    const [startsAt, setStartsAt] = useState(toLocalDateTime(coupon.startsAt));
    const [expiresAt, setExpiresAt] = useState(
        toLocalDateTime(coupon.expiresAt),
    );
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");

        const discountValue = Number(value);

        if (!value || !Number.isFinite(discountValue) || discountValue <= 0) {
            setError("Enter a valid discount value.");
            return;
        }

        if (type === "PERCENTAGE" && discountValue > 100) {
            setError("Percentage discount cannot exceed 100%.");
            return;
        }

        if (
            startsAt &&
            expiresAt &&
            new Date(expiresAt) <= new Date(startsAt)
        ) {
            setError("Expiry date must be after the start date.");
            return;
        }

        const payload: UpdateCouponPayload = {
            type,
            value: discountValue,
            ...(minimumOrderAmount !== "" && {
                minimumOrderAmount: Number(minimumOrderAmount),
            }),
            ...(type === "PERCENTAGE" &&
                maximumDiscount !== "" && {
                    maximumDiscount: Number(maximumDiscount),
                }),
            ...(usageLimit !== "" && {
                usageLimit: Number(usageLimit),
            }),
            ...(startsAt && {
                startsAt: new Date(startsAt).toISOString(),
            }),
            ...(expiresAt && {
                expiresAt: new Date(expiresAt).toISOString(),
            }),
        };

        setSaving(true);

        try {
            const success = await onUpdated(payload);

            if (success) {
                onClose();
            }
        } finally {
            setSaving(false);
        }
    }

    return (
        <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                        Edit Coupon
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Updating {coupon.code}
                    </p>
                </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                        Coupon Code
                    </label>
                    <input
                        value={coupon.code}
                        disabled
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
                    />
                </div>

                <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                        Discount Type
                    </label>
                    <select
                        value={type}
                        onChange={(event) =>
                            setType(event.target.value as CouponType)
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    >
                        <option value="PERCENTAGE">Percentage</option>
                        <option value="FIXED">Fixed Amount</option>
                    </select>
                </div>

                <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                        Discount Value
                    </label>
                    <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={value}
                        onChange={(event) => setValue(event.target.value)}
                        required
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                </div>

                <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                        Minimum Order Amount (₹)
                    </label>
                    <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={minimumOrderAmount}
                        onChange={(event) =>
                            setMinimumOrderAmount(event.target.value)
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                </div>

                {type === "PERCENTAGE" && (
                    <div>
                        <label className="mb-1 block text-sm font-medium text-slate-700">
                            Maximum Discount (₹)
                        </label>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={maximumDiscount}
                            onChange={(event) =>
                                setMaximumDiscount(event.target.value)
                            }
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                        />
                    </div>
                )}

                <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                        Usage Limit
                    </label>
                    <input
                        type="number"
                        min="1"
                        step="1"
                        value={usageLimit}
                        onChange={(event) => setUsageLimit(event.target.value)}
                        placeholder="Unlimited if empty"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                </div>

                <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                        Start Date
                    </label>
                    <input
                        type="datetime-local"
                        value={startsAt}
                        onChange={(event) => setStartsAt(event.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                </div>

                <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                        Expiry Date
                    </label>
                    <input
                        type="datetime-local"
                        value={expiresAt}
                        onChange={(event) => setExpiresAt(event.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                </div>
            </div>

            {error && (
                <p role="alert" className="mt-4 text-sm text-rose-600">
                    {error}
                </p>
            )}

            <div className="mt-6 flex justify-end gap-3">
                <button
                    type="button"
                    onClick={onClose}
                    disabled={saving}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                    Cancel
                </button>

                <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                    {saving ? "Saving..." : "Save Changes"}
                </button>
            </div>
        </form>
    );
}
