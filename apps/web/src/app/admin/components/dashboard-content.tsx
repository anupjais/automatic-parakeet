"use client";

import { useEffect, useState } from "react";

import { OverviewCards } from "./overview-cards";
import { OrdersOverview } from "./orders-overview";
import { InventoryOverview } from "./inventory-overview";
import { RecentOrders } from "./recent-orders";

import type { AdminDashboardResponse } from "@/types/admin";

export function DashboardContent() {
    const [dashboard, setDashboard] = useState<AdminDashboardResponse | null>(
        null,
    );

    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function loadDashboard() {
            try {
                const response = await fetch("/api/v1/admin/dashboard", {
                    method: "GET",
                    credentials: "same-origin",
                    cache: "no-store",
                });

                if (response.status === 401 || response.status === 403) {
                    window.location.replace("/login");
                    return;
                }

                if (!response.ok) {
                    throw new Error("Unable to load dashboard analytics");
                }

                const data: AdminDashboardResponse = await response.json();
                setDashboard(data);
            } catch {
                setError("Unable to load dashboard. Please try again.");
            } finally {
                setLoading(false);
            }
        }

        void loadDashboard();
    }, []);

    if (loading) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Loading dashboard...
            </div>
        );
    }

    if (error || !dashboard) {
        return (
            <div
                role="alert"
                className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700"
            >
                {error ?? "Dashboard data is unavailable."}
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-[1600px] space-y-8">
            <section>
                <h2 className="text-xl font-bold text-slate-900">
                    Store Performance
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                    Here&apos;s an overview of your store&apos;s performance and
                    operations.
                </p>
            </section>

            <OverviewCards overview={dashboard.overview} />

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <OrdersOverview orders={dashboard.orders} />
                <InventoryOverview inventory={dashboard.inventory} />
            </div>

            <RecentOrders orders={dashboard.recentOrders} />

            <p className="text-right text-xs text-slate-400">
                Last updated:{" "}
                {new Date(dashboard.generatedAt).toLocaleString("en-IN")}
            </p>
        </div>
    );
}
