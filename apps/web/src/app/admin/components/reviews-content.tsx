"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import type {
    AdminReview,
    AdminReviewsResponse,
    ReviewStatus,
} from "@/types/admin";

const statusStyles: Record<ReviewStatus, string> = {
    PENDING: "bg-amber-50 text-amber-700",
    APPROVED: "bg-emerald-50 text-emerald-700",
    REJECTED: "bg-rose-50 text-rose-700",
};

export function ReviewsContent() {
    const router = useRouter();

    const [reviews, setReviews] = useState<AdminReview[]>([]);
    const [page, setPage] = useState(1);
    const [limit] = useState(20);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(0);

    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [updatingId, setUpdatingId] = useState<string | null>(null);
    const [reload, setReload] = useState(0);

    useEffect(() => {
        const controller = new AbortController();

        async function loadReviews() {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams({
                    page: String(page),
                    limit: String(limit),
                });

                if (search.trim()) params.set("search", search.trim());
                if (status) params.set("status", status);

                const response = await fetch(
                    `/api/v1/reviews/admin?${params.toString()}`,
                    {
                        credentials: "same-origin",
                        signal: controller.signal,
                    },
                );

                if (response.status === 401 || response.status === 403) {
                    router.replace("/login");
                    return;
                }

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result.message ?? "Unable to load reviews.",
                    );
                }

                const data = result as AdminReviewsResponse;

                setReviews(data.items);
                setTotal(data.meta.total);
                setTotalPages(data.meta.totalPages);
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

        loadReviews();

        return () => controller.abort();
    }, [page, limit, search, status, reload, router]);

    function resetFilters() {
        setSearch("");
        setStatus("");
        setPage(1);
    }

    function formatDate(value: string) {
        return new Date(value).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    }

    async function handleUpdateStatus(
        review: AdminReview,
        nextStatus: ReviewStatus,
    ) {
        setUpdatingId(review.id);
        setError("");

        try {
            const response = await fetch(
                `/api/v1/reviews/admin/${review.id}/status`,
                {
                    method: "PATCH",
                    credentials: "same-origin",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ status: nextStatus }),
                },
            );

            if (response.status === 401 || response.status === 403) {
                router.replace("/login");
                return;
            }

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message ?? "Failed to update review status.",
                );
            }

            setReload((current) => current + 1);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to update review status.",
            );
        } finally {
            setUpdatingId(null);
        }
    }

    return (
        <section className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-900">
                    Review Management
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                    Review and moderate customer product reviews.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-sm text-slate-500">Total Reviews</p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">
                        {new Intl.NumberFormat("en-IN").format(total)}
                    </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-sm text-slate-500">Reviews Per Page</p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">
                        {reviews.length}
                    </p>
                </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <input
                        type="search"
                        value={search}
                        onChange={(event) => {
                            setSearch(event.target.value);
                            setPage(1);
                        }}
                        placeholder="Search reviews, customers, products..."
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    />

                    <select
                        value={status}
                        onChange={(event) => {
                            setStatus(event.target.value);
                            setPage(1);
                        }}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    >
                        <option value="">All statuses</option>
                        <option value="PENDING">Pending</option>
                        <option value="APPROVED">Approved</option>
                        <option value="REJECTED">Rejected</option>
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
                    <table className="w-full min-w-[1100px] text-left">
                        <thead className="border-b border-slate-200 bg-slate-50">
                            <tr>
                                {[
                                    "Customer",
                                    "Product",
                                    "Rating",
                                    "Review",
                                    "Purchase",
                                    "Date",
                                    "Status",
                                    "Actions",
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
                                        colSpan={8}
                                        className="px-5 py-12 text-center text-sm text-slate-500"
                                    >
                                        Loading reviews...
                                    </td>
                                </tr>
                            ) : reviews.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={8}
                                        className="px-5 py-12 text-center text-sm text-slate-500"
                                    >
                                        No reviews found.
                                    </td>
                                </tr>
                            ) : (
                                reviews.map((review) => (
                                    <tr
                                        key={review.id}
                                        className="align-top hover:bg-slate-50"
                                    >
                                        <td className="px-5 py-4">
                                            <p className="text-sm font-semibold text-slate-900">
                                                {review.user.name}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {review.user.email}
                                            </p>
                                        </td>

                                        <td className="px-5 py-4">
                                            <p className="text-sm font-medium text-slate-700">
                                                {review.product.name}
                                            </p>
                                        </td>

                                        <td className="px-5 py-4">
                                            <span className="text-sm font-semibold text-amber-600">
                                                {"★".repeat(review.rating)}
                                                {"☆".repeat(5 - review.rating)}
                                            </span>
                                            <p className="text-xs text-slate-500">
                                                {review.rating}/5
                                            </p>
                                        </td>

                                        <td className="max-w-xs px-5 py-4">
                                            {review.title && (
                                                <p className="text-sm font-semibold text-slate-900">
                                                    {review.title}
                                                </p>
                                            )}
                                            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                                                {review.comment || "No comment"}
                                            </p>
                                        </td>

                                        <td className="px-5 py-4">
                                            <span
                                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                                    review.isVerifiedPurchase
                                                        ? "bg-emerald-50 text-emerald-700"
                                                        : "bg-slate-100 text-slate-600"
                                                }`}
                                            >
                                                {review.isVerifiedPurchase
                                                    ? "Verified"
                                                    : "Unverified"}
                                            </span>
                                        </td>

                                        <td className="px-5 py-4 text-sm text-slate-600">
                                            {formatDate(review.createdAt)}
                                        </td>

                                        <td className="px-5 py-4">
                                            <span
                                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[review.status]}`}
                                            >
                                                {review.status}
                                            </span>
                                        </td>

                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-2">
                                                {review.status !==
                                                    "APPROVED" && (
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            updatingId ===
                                                            review.id
                                                        }
                                                        onClick={() =>
                                                            handleUpdateStatus(
                                                                review,
                                                                "APPROVED",
                                                            )
                                                        }
                                                        className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                                                    >
                                                        {updatingId ===
                                                        review.id
                                                            ? "Updating..."
                                                            : "Approve"}
                                                    </button>
                                                )}

                                                {review.status !==
                                                    "REJECTED" && (
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            updatingId ===
                                                            review.id
                                                        }
                                                        onClick={() =>
                                                            handleUpdateStatus(
                                                                review,
                                                                "REJECTED",
                                                            )
                                                        }
                                                        className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                                    >
                                                        Reject
                                                    </button>
                                                )}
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
                        Page {page} of {totalPages} · {total} reviews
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
