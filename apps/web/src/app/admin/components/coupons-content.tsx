"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import type {
    AdminCoupon,
    AdminCouponsResponse,
    CouponType,
    CreateCouponPayload,
    UpdateCouponPayload,
} from "@/types/admin";

import { CouponCreateForm } from "./coupon-create-form";
import { CouponEditForm } from "./coupon-edit-form";

const statusStyles = {
    ACTIVE: "bg-emerald-50 text-emerald-700",
    INACTIVE: "bg-slate-100 text-slate-700",
};

export function CouponsContent() {
    const router = useRouter();

    const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
    const [page, setPage] = useState(1);
    const [limit] = useState(20);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(0);

    const [search, setSearch] = useState("");
    const [type, setType] = useState("");
    const [status, setStatus] = useState("");

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [showCreateForm, setShowCreateForm] = useState(false);
    const [reload, setReload] = useState(0);
    const [selectedCoupon, setSelectedCoupon] = useState<AdminCoupon | null>(
        null,
    );

    useEffect(() => {
        const controller = new AbortController();

        async function loadCoupons() {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams({
                    page: String(page),
                    limit: String(limit),
                });

                if (search.trim()) params.set("search", search.trim());
                if (type) params.set("type", type);
                if (status) params.set("isActive", status);

                const response = await fetch(
                    `/api/v1/coupons/admin?${params.toString()}`,
                    {
                        credentials: "same-origin",
                        signal: controller.signal,
                    },
                );

                if (response.status === 401 || response.status === 403) {
                    router.push("/login");
                    return;
                }

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result.message ?? "Unable to load coupons.",
                    );
                }

                const data = result as AdminCouponsResponse;

                setCoupons(data.data);
                setTotal(data.pagination.total);
                setTotalPages(data.pagination.totalPages);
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

        loadCoupons();

        return () => controller.abort();
    }, [page, limit, search, type, status, reload]);

    function resetFilters() {
        setSearch("");
        setType("");
        setStatus("");
        setPage(1);
    }

    function formatDate(value: string | null) {
        if (!value) return "—";

        return new Date(value).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    }

    function formatValue(coupon: AdminCoupon) {
        return coupon.type === "PERCENTAGE"
            ? `${Number(coupon.value)}%`
            : `₹${Number(coupon.value).toLocaleString("en-IN")}`;
    }

    const handleCreateCoupon = async (
        payload: CreateCouponPayload,
    ): Promise<boolean> => {
        try {
            const response = await fetch("/api/v1/coupons/admin/create", {
                method: "POST",
                credentials: "same-origin",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            });

            if (response.status === 401 || response.status === 403) {
                router.replace("/login");
                return false;
            }

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to create coupon.");
            }

            setError("");
            setPage(1);
            setReload((current) => current + 1);

            return true;
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to create coupon.",
            );
            return false;
        }
    };

    const handleToggleCouponStatus = async (coupon: AdminCoupon) => {
        try {
            const response = await fetch(
                `/api/v1/coupons/admin/${coupon.id}/status`,
                {
                    method: "PATCH",
                    credentials: "same-origin",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        isActive: !coupon.isActive,
                    }),
                },
            );

            if (response.status === 401 || response.status === 403) {
                router.replace("/login");
                return;
            }

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Failed to update coupon status.",
                );
            }

            setError("");
            setReload((current) => current + 1);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Failed to update coupon status.",
            );
        }
    };

    async function handleUpdateCoupon(
        couponId: string,
        payload: UpdateCouponPayload,
    ): Promise<boolean> {
        try {
            const response = await fetch(`/api/v1/coupons/admin/${couponId}`, {
                method: "PATCH",
                credentials: "same-origin",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            });

            if (response.status === 401 || response.status === 403) {
                router.replace("/login");
                return false;
            }

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to update coupon.");
            }

            setError("");
            setReload((current) => current + 1);

            return true;
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : "Something went wrong while updating the coupon.",
            );

            return false;
        }
    }

    return (
        <section className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">
                        Coupon Management
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Manage discount coupons, validity, and usage.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => setShowCreateForm(true)}
                    className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                    + Create Coupon
                </button>
            </div>

            {showCreateForm && (
                <CouponCreateForm
                    onClose={() => setShowCreateForm(false)}
                    onCreated={async (payload) => {
                        const success = await handleCreateCoupon(payload);

                        if (success) {
                            setShowCreateForm(false);
                        }
                    }}
                />
            )}

            {selectedCoupon && (
                <CouponEditForm
                    coupon={selectedCoupon}
                    onClose={() => setSelectedCoupon(null)}
                    onUpdated={(payload) =>
                        handleUpdateCoupon(selectedCoupon.id, payload)
                    }
                />
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-sm text-slate-500">Total Coupons</p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">
                        {new Intl.NumberFormat("en-IN").format(total)}
                    </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-sm text-slate-500">Coupons Per Page</p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">
                        {coupons.length}
                    </p>
                </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                    <input
                        type="search"
                        value={search}
                        onChange={(event) => {
                            setSearch(event.target.value);
                            setPage(1);
                        }}
                        placeholder="Search coupon code..."
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    />

                    <select
                        value={type}
                        onChange={(event) => {
                            setType(event.target.value);
                            setPage(1);
                        }}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    >
                        <option value="">All coupon types</option>
                        <option value="PERCENTAGE">Percentage</option>
                        <option value="FIXED">Fixed amount</option>
                    </select>

                    <select
                        value={status}
                        onChange={(event) => {
                            setStatus(event.target.value);
                            setPage(1);
                        }}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    >
                        <option value="">All statuses</option>
                        <option value="true">Active</option>
                        <option value="false">Inactive</option>
                    </select>

                    <button
                        type="button"
                        onClick={resetFilters}
                        className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                    >
                        Reset filters
                    </button>
                </div>
            </div>

            {error && (
                <div
                    role="alert"
                    className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
                >
                    {error}
                </div>
            )}

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[950px] text-left">
                        <thead className="border-b border-slate-200 bg-slate-50">
                            <tr>
                                {[
                                    "Coupon Code",
                                    "Discount",
                                    "Minimum Order",
                                    "Usage",
                                    "Validity",
                                    "Status",
                                    "Action",
                                ].map((heading) => (
                                    <th
                                        key={heading}
                                        className="px-5 py-4 text-xs font-semibold uppercase text-slate-500"
                                    >
                                        {heading}
                                    </th>
                                ))}
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td
                                        colSpan={6}
                                        className="px-5 py-12 text-center text-sm text-slate-500"
                                    >
                                        Loading coupons...
                                    </td>
                                </tr>
                            ) : coupons.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={6}
                                        className="px-5 py-12 text-center text-sm text-slate-500"
                                    >
                                        No coupons found.
                                    </td>
                                </tr>
                            ) : (
                                coupons.map((coupon) => (
                                    <tr
                                        key={coupon.id}
                                        className="hover:bg-slate-50"
                                    >
                                        <td className="px-5 py-4">
                                            <p className="text-sm font-semibold text-slate-900">
                                                {coupon.code}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {coupon.type}
                                            </p>
                                        </td>

                                        <td className="px-5 py-4 text-sm font-medium text-slate-700">
                                            {formatValue(coupon)}
                                        </td>

                                        <td className="px-5 py-4 text-sm text-slate-600">
                                            {coupon.minimumOrderAmount !== null
                                                ? `₹${Number(coupon.minimumOrderAmount).toLocaleString("en-IN")}`
                                                : "No minimum"}
                                        </td>

                                        <td className="px-5 py-4 text-sm text-slate-600">
                                            {coupon.usageCount} /{" "}
                                            {coupon.usageLimit ?? "Unlimited"}
                                        </td>

                                        <td className="px-5 py-4 text-sm text-slate-600">
                                            <p>
                                                Starts:{" "}
                                                {formatDate(coupon.startsAt)}
                                            </p>
                                            <p>
                                                Expires:{" "}
                                                {formatDate(coupon.expiresAt)}
                                            </p>
                                        </td>

                                        <td className="px-5 py-4">
                                            <span
                                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                                    coupon.isActive
                                                        ? statusStyles.ACTIVE
                                                        : statusStyles.INACTIVE
                                                }`}
                                            >
                                                {coupon.isActive
                                                    ? "ACTIVE"
                                                    : "INACTIVE"}
                                            </span>
                                        </td>

                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setSelectedCoupon(
                                                            coupon,
                                                        )
                                                    }
                                                    className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                                                >
                                                    Edit
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleToggleCouponStatus(
                                                            coupon,
                                                        )
                                                    }
                                                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                                                        coupon.isActive
                                                            ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                                                            : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                                    }`}
                                                >
                                                    {coupon.isActive
                                                        ? "Deactivate"
                                                        : "Activate"}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-slate-500">
                        Page {page} of {totalPages} · {total} coupons
                    </p>

                    <div className="flex gap-2">
                        <button
                            type="button"
                            disabled={page <= 1 || loading}
                            onClick={() => setPage((current) => current - 1)}
                            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium disabled:opacity-40"
                        >
                            Previous
                        </button>

                        <button
                            type="button"
                            disabled={
                                page >= totalPages ||
                                loading ||
                                totalPages === 0
                            }
                            onClick={() => setPage((current) => current + 1)}
                            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium disabled:opacity-40"
                        >
                            Next
                        </button>
                    </div>
                </div>
            </div>
        </section>
    );
}
