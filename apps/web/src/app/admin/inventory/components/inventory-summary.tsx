import type { AdminInventorySummary } from "@/types/admin";

interface InventorySummaryProps {
    summary: AdminInventorySummary;
}

const numberFormatter = new Intl.NumberFormat("en-IN");

export function InventorySummary({ summary }: InventorySummaryProps) {
    const metrics = [
        {
            label: "Total Variants",
            value: summary.totalVariants,
            description: "Variants with tracked inventory",
            color: "text-slate-900",
        },
        {
            label: "Physical Stock",
            value: summary.totalPhysicalStock,
            description: "Total units in inventory",
            color: "text-blue-600",
        },
        {
            label: "Reserved Stock",
            value: summary.totalReservedStock,
            description: "Units reserved for orders",
            color: "text-violet-600",
        },
        {
            label: "Available Stock",
            value: summary.totalAvailableStock,
            description: "Units available for sale",
            color: "text-emerald-600",
        },
        {
            label: "Low Stock",
            value: summary.lowStockVariants,
            description: "Variants below stock threshold",
            color: "text-amber-600",
        },
        {
            label: "Out of Stock",
            value: summary.outOfStockVariants,
            description: "Variants with no available stock",
            color: "text-rose-600",
        },
    ];

    return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {metrics.map((metric) => (
                <div
                    key={metric.label}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                    <p className="text-sm font-medium text-slate-500">
                        {metric.label}
                    </p>

                    <p
                        className={`mt-3 text-3xl font-bold tabular-nums ${metric.color}`}
                    >
                        {numberFormatter.format(metric.value)}
                    </p>

                    <p className="mt-2 text-xs text-slate-400">
                        {metric.description}
                    </p>
                </div>
            ))}
        </div>
    );
}
