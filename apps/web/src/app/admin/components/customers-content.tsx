"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import type {
    AdminCustomer,
    AdminCustomersResponse,
    CustomerStatus,
} from "@/types/admin";

const customerStatusStyles: Record<CustomerStatus, string> = {
    ACTIVE: "bg-emerald-50 text-emerald-700",
    INACTIVE: "bg-slate-100 text-slate-700",
    SUSPENDED: "bg-rose-50 text-rose-700",
};

export function CustomersContent() {
    const router = useRouter();

    const [customers, setCustomers] = useState<AdminCustomer[]>([]);
    const [page, setPage] = useState(1);
    const [limit] = useState(20);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(0);

    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function loadCustomers() {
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
                    `/api/v1/customers/admin?${params.toString()}`,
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
                        result.message ?? "Unable to load customers.",
                    );
                }

                const data = result as AdminCustomersResponse;

                setCustomers(data.data);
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

        loadCustomers();

        return () => controller.abort();
    }, [page, limit, search, status, router]);

    async function updateCustomerStatus(
        customerId: string,
        newStatus: CustomerStatus,
    ) {
        const confirmed = window.confirm(
            `Are you sure you want to change this customer's status to ${newStatus}?`,
        );

        if (!confirmed) return;

        setError("");

        try {
            const response = await fetch(
                `/api/v1/customers/admin/${customerId}/status`,
                {
                    method: "PATCH",
                    credentials: "same-origin",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ status: newStatus }),
                },
            );

            if (response.status === 401 || response.status === 403) {
                router.push("/login");
                return;
            }

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message ?? "Unable to update customer status.",
                );
            }

            const updatedCustomer = result as AdminCustomer;

            setCustomers((current) =>
                current.map((customer) =>
                    customer.id === customerId ? updatedCustomer : customer,
                ),
            );
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Something went wrong.",
            );
        }
    }

    function resetFilters() {
        setSearch("");
        setStatus("");
        setPage(1);
    }

    return (
        <section className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-900">Customers</h1>
                <p className="mt-1 text-sm text-slate-500">
                    Manage customer accounts and account statuses.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-sm text-slate-500">Total Customers</p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">
                        {new Intl.NumberFormat("en-IN").format(total)}
                    </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-sm text-slate-500">Customers Per Page</p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">
                        {customers.length}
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
                        placeholder="Search customer name or email..."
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
                        <option value="">All customer statuses</option>
                        <option value="ACTIVE">Active</option>
                        <option value="INACTIVE">Inactive</option>
                        <option value="SUSPENDED">Suspended</option>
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
                    <table className="w-full min-w-[800px] text-left">
                        <thead className="border-b border-slate-200 bg-slate-50">
                            <tr>
                                {[
                                    "Customer",
                                    "Account Status",
                                    "Email Verification",
                                    "Joined",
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
                                        colSpan={4}
                                        className="px-5 py-12 text-center text-sm text-slate-500"
                                    >
                                        Loading customers...
                                    </td>
                                </tr>
                            ) : customers.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={4}
                                        className="px-5 py-12 text-center text-sm text-slate-500"
                                    >
                                        No customers found.
                                    </td>
                                </tr>
                            ) : (
                                customers.map((customer) => (
                                    <tr
                                        key={customer.id}
                                        className="hover:bg-slate-50"
                                    >
                                        <td className="px-5 py-4">
                                            <p className="text-sm font-semibold text-slate-900">
                                                {customer.name}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {customer.email}
                                            </p>
                                        </td>

                                        <td className="px-5 py-4">
                                            <div className="flex flex-col items-start gap-2">
                                                <span
                                                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${customerStatusStyles[customer.status]}`}
                                                >
                                                    {customer.status}
                                                </span>

                                                <select
                                                    value={customer.status}
                                                    onChange={(event) =>
                                                        updateCustomerStatus(
                                                            customer.id,
                                                            event.target
                                                                .value as CustomerStatus,
                                                        )
                                                    }
                                                    disabled={loading}
                                                    aria-label={`Update status for ${customer.name}`}
                                                    className="rounded-md border border-slate-200 px-2 py-1 text-xs"
                                                >
                                                    <option value="ACTIVE">
                                                        Active
                                                    </option>
                                                    <option value="INACTIVE">
                                                        Inactive
                                                    </option>
                                                    <option value="SUSPENDED">
                                                        Suspended
                                                    </option>
                                                </select>
                                            </div>
                                        </td>

                                        <td className="px-5 py-4 text-sm text-slate-600">
                                            {customer.emailVerifiedAt
                                                ? "Verified"
                                                : "Not verified"}
                                        </td>

                                        <td className="px-5 py-4 text-sm text-slate-600">
                                            {new Date(
                                                customer.createdAt,
                                            ).toLocaleDateString("en-IN", {
                                                day: "2-digit",
                                                month: "short",
                                                year: "numeric",
                                            })}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-slate-500">
                        Page {page} of {totalPages} · {total} customers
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
