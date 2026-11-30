interface InventoryOverviewProps {
    inventory: {
        totalVariants: number;
        lowStockVariants: number;
        outOfStockVariants: number;
    };
}

const numberFormatter = new Intl.NumberFormat("en-IN");

export function InventoryOverview({ inventory }: InventoryOverviewProps) {
    const metrics = [
        {
            label: "Tracked Inventory Records",
            value: inventory.totalVariants,
            description: "Inventory records in the database",
            color: "text-slate-900",
            icon: "▥",
            iconColor: "bg-blue-50 text-blue-600",
        },
        {
            label: "Low Stock",
            value: inventory.lowStockVariants,
            description: "Available quantity below threshold",
            color: "text-amber-600",
            icon: "!",
            iconColor: "bg-amber-50 text-amber-600",
        },
        {
            label: "Out of Stock",
            value: inventory.outOfStockVariants,
            description: "No available stock",
            color: "text-rose-600",
            icon: "×",
            iconColor: "bg-rose-50 text-rose-600",
        },
    ];

    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-6">
                <h2 className="text-base font-semibold text-slate-900">
                    Inventory Overview
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                    Current stock health across your catalogue
                </p>
            </div>

            <div className="space-y-5">
                {metrics.map((metric) => (
                    <div
                        key={metric.label}
                        className="flex items-center justify-between gap-4"
                    >
                        <div className="flex items-center gap-3">
                            <div
                                className={`flex size-10 shrink-0 items-center justify-center rounded-xl text-lg font-bold ${metric.iconColor}`}
                            >
                                {metric.icon}
                            </div>

                            <div>
                                <p className="text-sm font-medium text-slate-700">
                                    {metric.label}
                                </p>
                                <p className="mt-0.5 text-xs text-slate-400">
                                    {metric.description}
                                </p>
                            </div>
                        </div>

                        <p
                            className={`text-xl font-bold tabular-nums ${metric.color}`}
                        >
                            {numberFormatter.format(metric.value)}
                        </p>
                    </div>
                ))}
            </div>
        </section>
    );
}
