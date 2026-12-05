"use client";

import { useCallback, useEffect, useState } from "react";

import { InventorySummary } from "./components/inventory-summary";
import { InventoryTable } from "./components/inventory-table";
import { StockAdjustmentModal } from "./components/stock-adjustment-modal";

import type {
    AdminInventoryItem,
    AdminInventoryResponse,
    AdminInventorySummary,
    AdjustInventoryPayload,
    InventoryStockStatus,
} from "@/types/admin";

export default function AdminInventoryPage() {
    const [inventory, setInventory] = useState<AdminInventoryItem[]>([]);
    const [summary, setSummary] = useState<AdminInventorySummary | null>(null);

    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(0);
    const [search, setSearch] = useState("");
    const [stockStatus, setStockStatus] = useState<InventoryStockStatus | "">(
        "",
    );

    const [selectedItem, setSelectedItem] = useState<AdminInventoryItem | null>(
        null,
    );

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [debouncedSearch, setDebouncedSearch] = useState(search);

    useEffect(() => {
        const timeout = setTimeout(() => {
            setDebouncedSearch(search.trim());
        }, 300);

        return () => clearTimeout(timeout);
    }, [search]);

    const fetchInventory = useCallback(async () => {
        const params = new URLSearchParams({
            page: String(page),
            limit: "20",
        });

        if (debouncedSearch) {
            params.set("search", debouncedSearch);
        }

        if (stockStatus) {
            params.set("stockStatus", stockStatus);
        }

        const [inventoryResponse, summaryResponse] = await Promise.all([
            fetch(`/api/v1/admin/inventory?${params.toString()}`, {
                credentials: "same-origin",
                cache: "no-store",
            }),
            fetch("/api/v1/admin/inventory/summary", {
                credentials: "same-origin",
                cache: "no-store",
            }),
        ]);

        if (
            inventoryResponse.status === 401 ||
            inventoryResponse.status === 403 ||
            summaryResponse.status === 401 ||
            summaryResponse.status === 403
        ) {
            window.location.replace("/login");
            throw new Error("Authentication required.");
        }

        if (!inventoryResponse.ok || !summaryResponse.ok) {
            throw new Error("Unable to load inventory data.");
        }

        const inventoryData: AdminInventoryResponse =
            await inventoryResponse.json();

        const summaryData: AdminInventorySummary = await summaryResponse.json();

        return { inventoryData, summaryData };
    }, [page, debouncedSearch, stockStatus]);

    useEffect(() => {
        let ignore = false;

        async function load() {
            try {
                const { inventoryData, summaryData } = await fetchInventory();

                if (ignore) return;

                setError(null);
                setInventory(inventoryData.data);
                setTotalPages(inventoryData.pagination.totalPages);
                setSummary(summaryData);
            } catch {
                if (!ignore) {
                    setError("Unable to load inventory. Please try again.");
                }
            } finally {
                if (!ignore) {
                    setLoading(false);
                }
            }
        }

        void load();

        return () => {
            ignore = true;
        };
    }, [fetchInventory]);

    async function loadInventory() {
        setLoading(true);

        try {
            const { inventoryData, summaryData } = await fetchInventory();

            setError(null);
            setInventory(inventoryData.data);
            setTotalPages(inventoryData.pagination.totalPages);
            setSummary(summaryData);
        } catch {
            setError("Unable to load inventory. Please try again.");
        } finally {
            setLoading(false);
        }
    }

    async function handleAdjustStock(payload: AdjustInventoryPayload) {
        if (!selectedItem) return;

        const response = await fetch(
            `/api/v1/admin/inventory/${selectedItem.variantId}/adjust`,
            {
                method: "POST",
                credentials: "same-origin",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            },
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message ?? "Unable to adjust inventory.");
        }

        setSelectedItem(null);
        setLoading(true);
        await loadInventory();
    }

    if (loading && !summary) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Loading inventory...
            </div>
        );
    }

    if (error && !summary) {
        return (
            <div
                role="alert"
                className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700"
            >
                {error}
                <button
                    type="button"
                    onClick={() => {
                        setLoading(true);
                        void loadInventory();
                    }}
                    className="ml-3 font-semibold underline"
                >
                    Retry
                </button>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-[1600px] space-y-8">
            <section>
                <h1 className="text-2xl font-bold text-slate-900">
                    Inventory Management
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                    Monitor stock levels and manage inventory adjustments.
                </p>
            </section>

            {summary && <InventorySummary summary={summary} />}

            {error && (
                <p
                    role="alert"
                    className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
                >
                    {error}
                </p>
            )}

            <section className="space-y-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h2 className="text-lg font-semibold text-slate-900">
                            Stock Records
                        </h2>
                        <p className="text-sm text-slate-500">
                            Manage stock across product variants.
                        </p>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row">
                        <input
                            type="search"
                            value={search}
                            onChange={(event) => {
                                setLoading(true);
                                setSearch(event.target.value);
                                setPage(1);
                            }}
                            placeholder="Search product or SKU..."
                            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-indigo-400"
                        />

                        <select
                            value={stockStatus}
                            onChange={(event) => {
                                setLoading(true);
                                setStockStatus(
                                    event.target.value as
                                        | InventoryStockStatus
                                        | "",
                                );
                                setPage(1);
                            }}
                            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-indigo-400"
                        >
                            <option value="">All Stock Statuses</option>
                            <option value="IN_STOCK">In Stock</option>
                            <option value="LOW_STOCK">Low Stock</option>
                            <option value="OUT_OF_STOCK">Out of Stock</option>
                        </select>
                    </div>
                </div>

                <InventoryTable
                    inventory={inventory}
                    onAdjust={setSelectedItem}
                />

                <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-500">
                        Page {page} of {totalPages}
                    </p>

                    <div className="flex gap-2">
                        <button
                            type="button"
                            disabled={page <= 1 || loading}
                            onClick={() => {
                                setLoading(true);
                                setPage((current) => current - 1);
                            }}
                            className="rounded-lg border border-slate-200 px-4 py-2 text-sm disabled:opacity-40"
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
                            onClick={() => {
                                setLoading(true);
                                setPage((current) => current + 1);
                            }}
                            className="rounded-lg border border-slate-200 px-4 py-2 text-sm disabled:opacity-40"
                        >
                            Next
                        </button>
                    </div>
                </div>
            </section>

            {selectedItem && (
                <StockAdjustmentModal
                    item={selectedItem}
                    onClose={() => setSelectedItem(null)}
                    onSubmit={handleAdjustStock}
                />
            )}
        </div>
    );
}
