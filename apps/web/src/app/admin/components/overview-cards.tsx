interface OverviewCardsProps {
    overview: {
        totalOrders: number;
        totalCustomers: number;
        totalProducts: number;
        eligibleOrderValueByCurrency: {
            currency: string;
            amount: string;
        }[];
    };
}

const numberFormatter = new Intl.NumberFormat("en-IN");

export function OverviewCards({ overview }: OverviewCardsProps) {
    const metrics = [
        {
            label: "Total Orders",
            value: numberFormatter.format(overview.totalOrders),
            icon: "▤",
            color: "bg-blue-50 text-blue-600",
        },
        {
            label: "Total Customers",
            value: numberFormatter.format(overview.totalCustomers),
            icon: "♙",
            color: "bg-violet-50 text-violet-600",
        },
        {
            label: "Total Products",
            value: numberFormatter.format(overview.totalProducts),
            icon: "◇",
            color: "bg-amber-50 text-amber-600",
        },
    ];

    return (
        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {metrics.map((metric) => (
                <article
                    key={metric.label}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                    <div className="flex items-start justify-between">
                        <p className="text-sm font-medium text-slate-500">
                            {metric.label}
                        </p>

                        <div
                            className={`flex size-10 items-center justify-center rounded-xl text-lg font-semibold ${metric.color}`}
                        >
                            {metric.icon}
                        </div>
                    </div>

                    <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
                        {metric.value}
                    </h2>
                </article>
            ))}

            <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between">
                    <p className="text-sm font-medium text-slate-500">
                        Eligible Order Value
                    </p>

                    <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-lg font-semibold text-emerald-600">
                        ₹
                    </div>
                </div>

                <div className="mt-4 space-y-2">
                    {overview.eligibleOrderValueByCurrency.length > 0 ? (
                        overview.eligibleOrderValueByCurrency.map((item) => (
                            <div
                                key={item.currency}
                                className="flex flex-wrap items-baseline justify-between gap-2"
                            >
                                <span className="text-xs font-medium text-slate-500">
                                    {item.currency}
                                </span>

                                <span className="text-lg font-bold tabular-nums text-slate-900">
                                    {new Intl.NumberFormat("en-IN", {
                                        style: "currency",
                                        currency: item.currency,
                                    }).format(Number(item.amount))}
                                </span>
                            </div>
                        ))
                    ) : (
                        <p className="text-sm text-slate-400">
                            No eligible orders yet
                        </p>
                    )}
                </div>

                <p className="mt-3 text-xs text-slate-400">
                    Excludes cancelled and refunded orders
                </p>
            </article>
        </section>
    );
}
