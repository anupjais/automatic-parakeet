"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import type {
    AdminOrder,
    AdminOrdersResponse,
    FulfillmentStatus,
    OrderStatus,
} from "@/types/admin";

const orderStatusStyles: Record<OrderStatus, string> = {
    PENDING: "bg-amber-50 text-amber-700",
    CONFIRMED: "bg-blue-50 text-blue-700",
    PROCESSING: "bg-violet-50 text-violet-700",
    SHIPPED: "bg-indigo-50 text-indigo-700",
    DELIVERED: "bg-emerald-50 text-emerald-700",
    CANCELLED: "bg-rose-50 text-rose-700",
    REFUNDED: "bg-slate-100 text-slate-700",
};

const fulfillmentStatusStyles: Record<FulfillmentStatus, string> = {
    UNFULFILLED: "bg-amber-50 text-amber-700",
    PROCESSING: "bg-violet-50 text-violet-700",
    SHIPPED: "bg-indigo-50 text-indigo-700",
    DELIVERED: "bg-emerald-50 text-emerald-700",
    RETURN_REQUESTED: "bg-orange-50 text-orange-700",
    RETURNED: "bg-slate-100 text-slate-700",
};

const orderStatuses: OrderStatus[] = [
    "PENDING",
    "CONFIRMED",
    "PROCESSING",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
    "REFUNDED",
];

const fulfillmentStatuses: FulfillmentStatus[] = [
    "UNFULFILLED",
    "PROCESSING",
    "SHIPPED",
    "DELIVERED",
    "RETURN_REQUESTED",
    "RETURNED",
];

const numberFormatter = new Intl.NumberFormat("en-IN");

function formatCurrency(amount: string, currency: string) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
    }).format(Number(amount));
}

function formatDate(date: string) {
    return new Date(date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

export function OrdersContent() {
    const router = useRouter();

    const [orders, setOrders] = useState<AdminOrder[]>([]);
    const [page, setPage] = useState(1);
    const [limit] = useState(20);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(0);

    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const [fulfillmentStatus, setFulfillmentStatus] = useState("");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function loadOrders() {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams({
                    page: String(page),
                    limit: String(limit),
                });

                if (search.trim()) params.set("search", search.trim());
                if (status) params.set("status", status);
                if (fulfillmentStatus) {
                    params.set("fulfillmentStatus", fulfillmentStatus);
                }
                if (fromDate) {
                    params.set(
                        "fromDate",
                        new Date(`${fromDate}T00:00:00`).toISOString(),
                    );
                }
                if (toDate) {
                    params.set(
                        "toDate",
                        new Date(`${toDate}T23:59:59.999`).toISOString(),
                    );
                }

                const response = await fetch(
                    `/api/v1/admin/orders?${params.toString()}`,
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
                    throw new Error(result.message ?? "Unable to load orders.");
                }

                const data = result as AdminOrdersResponse;

                setOrders(data.data);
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

        loadOrders();

        return () => controller.abort();
    }, [
        page,
        limit,
        search,
        status,
        fulfillmentStatus,
        fromDate,
        toDate,
        router,
    ]);

    function resetFilters() {
        setSearch("");
        setStatus("");
        setFulfillmentStatus("");
        setFromDate("");
        setToDate("");
        setPage(1);
    }

    return (
        <section className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-900">Orders</h1>
                <p className="mt-1 text-sm text-slate-500">
                    Manage and track customer orders.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-sm text-slate-500">Total Orders</p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">
                        {numberFormatter.format(total)}
                    </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-sm text-slate-500">Orders Per Page</p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">
                        {orders.length}
                    </p>
                </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    <input
                        type="search"
                        value={search}
                        onChange={(event) => {
                            setSearch(event.target.value);
                            setPage(1);
                        }}
                        placeholder="Search order number or customer..."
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
                        <option value="">All order statuses</option>
                        {orderStatuses.map((item) => (
                            <option key={item} value={item}>
                                {item.replaceAll("_", " ")}
                            </option>
                        ))}
                    </select>

                    <select
                        value={fulfillmentStatus}
                        onChange={(event) => {
                            setFulfillmentStatus(event.target.value);
                            setPage(1);
                        }}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    >
                        <option value="">All fulfillment statuses</option>
                        {fulfillmentStatuses.map((item) => (
                            <option key={item} value={item}>
                                {item.replaceAll("_", " ")}
                            </option>
                        ))}
                    </select>

                    <input
                        type="date"
                        value={fromDate}
                        onChange={(event) => {
                            setFromDate(event.target.value);
                            setPage(1);
                        }}
                        aria-label="From date"
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />

                    <input
                        type="date"
                        value={toDate}
                        onChange={(event) => {
                            setToDate(event.target.value);
                            setPage(1);
                        }}
                        aria-label="To date"
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />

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
                    <table className="w-full min-w-[900px] text-left">
                        <thead className="border-b border-slate-200 bg-slate-50">
                            <tr>
                                <th className="px-5 py-4 text-xs font-semibold uppercase text-slate-500">
                                    Order
                                </th>
                                <th className="px-5 py-4 text-xs font-semibold uppercase text-slate-500">
                                    Customer
                                </th>
                                <th className="px-5 py-4 text-xs font-semibold uppercase text-slate-500">
                                    Order Status
                                </th>
                                <th className="px-5 py-4 text-xs font-semibold uppercase text-slate-500">
                                    Fulfillment
                                </th>
                                <th className="px-5 py-4 text-xs font-semibold uppercase text-slate-500">
                                    Total
                                </th>
                                <th className="px-5 py-4 text-xs font-semibold uppercase text-slate-500">
                                    Date
                                </th>
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td
                                        colSpan={6}
                                        className="px-5 py-12 text-center text-sm text-slate-500"
                                    >
                                        Loading orders...
                                    </td>
                                </tr>
                            ) : orders.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={6}
                                        className="px-5 py-12 text-center text-sm text-slate-500"
                                    >
                                        No orders found.
                                    </td>
                                </tr>
                            ) : (
                                orders.map((order) => (
                                    <tr
                                        key={order.id}
                                        className="hover:bg-slate-50"
                                    >
                                        <td className="px-5 py-4">
                                            <p className="text-sm font-semibold text-slate-900">
                                                {order.orderNumber}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-500">
                                                {order.items.length} items
                                            </p>
                                        </td>

                                        <td className="px-5 py-4">
                                            <p className="text-sm font-medium text-slate-800">
                                                {order.user.name}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {order.user.email}
                                            </p>
                                        </td>

                                        <td className="px-5 py-4">
                                            <span
                                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${orderStatusStyles[order.status]}`}
                                            >
                                                {order.status.replaceAll(
                                                    "_",
                                                    " ",
                                                )}
                                            </span>
                                        </td>

                                        <td className="px-5 py-4">
                                            <span
                                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${fulfillmentStatusStyles[order.fulfillmentStatus]}`}
                                            >
                                                {order.fulfillmentStatus.replaceAll(
                                                    "_",
                                                    " ",
                                                )}
                                            </span>
                                        </td>

                                        <td className="px-5 py-4 text-sm font-semibold text-slate-900">
                                            {formatCurrency(
                                                order.total,
                                                order.currency,
                                            )}
                                        </td>

                                        <td className="px-5 py-4 text-sm text-slate-600">
                                            {formatDate(order.createdAt)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-slate-500">
                        Page {page} of {totalPages} · {total} orders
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
                            disabled={page >= totalPages || loading}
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
