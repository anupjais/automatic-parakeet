"use client";

import { useState } from "react";

import type { CreateCouponPayload, CouponType } from "@/types/admin";

interface CouponCreateFormProps {
    onClose: () => void;
    onCreated: (coupon: CreateCouponPayload) => void;
}

export function CouponCreateForm({
    onClose,
    onCreated,
}: CouponCreateFormProps) {
    const [code, setCode] = useState("");
    const [type, setType] = useState<CouponType>("PERCENTAGE");
    const [value, setValue] = useState("");
    const [minimumOrderAmount, setMinimumOrderAmount] = useState("");
    const [maximumDiscount, setMaximumDiscount] = useState("");
    const [usageLimit, setUsageLimit] = useState("");
    const [startsAt, setStartsAt] = useState("");
    const [expiresAt, setExpiresAt] = useState("");

    function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const coupon: CreateCouponPayload = {
            code: code.trim(),
            type,
            value: Number(value),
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

        if (!coupon.code || !value || coupon.value <= 0) {
            return;
        }

        if (type === "PERCENTAGE" && coupon.value > 100) {
            return;
        }

        if (
            startsAt &&
            expiresAt &&
            new Date(expiresAt) <= new Date(startsAt)
        ) {
            return;
        }

        onCreated(coupon);
    }

    return (
        <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
            <div className="mt-6 flex justify-end gap-3">
                <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                    Cancel
                </button>

                <button
                    type="submit"
                    className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                    Create Coupon
                </button>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                        Coupon Code
                    </label>
                    <input
                        value={code}
                        onChange={(event) =>
                            setCode(event.target.value.toUpperCase())
                        }
                        maxLength={50}
                        placeholder="WELCOME20"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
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
                        placeholder={type === "PERCENTAGE" ? "20" : "500"}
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
                        placeholder="1000"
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
                            placeholder="500"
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
        </form>
    );
}
