import type { OrderStatus } from "@/types/admin";

interface OrdersOverviewProps {
    orders: Record<OrderStatus, number>;
}

const orderStatuses: {
    status: OrderStatus;
    label: string;
    color: string;
}[] = [
    { status: "PENDING", label: "Pending", color: "bg-amber-500" },
    { status: "CONFIRMED", label: "Confirmed", color: "bg-blue-500" },
    { status: "PROCESSING", label: "Processing", color: "bg-violet-500" },
    { status: "SHIPPED", label: "Shipped", color: "bg-indigo-500" },
    { status: "DELIVERED", label: "Delivered", color: "bg-emerald-500" },
    { status: "CANCELLED", label: "Cancelled", color: "bg-rose-500" },
    { status: "REFUNDED", label: "Refunded", color: "bg-slate-500" },
];

const numberFormatter = new Intl.NumberFormat("en-IN");

export function OrdersOverview({ orders }: OrdersOverviewProps) {
    const total = Object.values(orders).reduce((sum, count) => sum + count, 0);

    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-6">
                <h2 className="text-base font-semibold text-slate-900">
                    Order Overview
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                    Distribution of orders by status
                </p>
            </div>

            <div
                className="mb-6 flex h-3 overflow-hidden rounded-full bg-slate-100"
                aria-label="Order status distribution"
            >
                {orderStatuses.map((status) => {
                    const count = orders[status.status];

                    return count > 0 && total > 0 ? (
                        <div
                            key={status.status}
                            className={status.color}
                            style={{ width: `${(count / total) * 100}%` }}
                            title={`${status.label}: ${count}`}
                        />
                    ) : null;
                })}
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {orderStatuses.map((status) => (
                    <div
                        key={status.status}
                        className="flex items-center justify-between"
                    >
                        <div className="flex items-center gap-3">
                            <span
                                className={`size-2.5 rounded-full ${status.color}`}
                            />
                            <span className="text-sm text-slate-600">
                                {status.label}
                            </span>
                        </div>

                        <span className="text-sm font-semibold tabular-nums text-slate-900">
                            {numberFormatter.format(orders[status.status])}
                        </span>
                    </div>
                ))}
            </div>
        </section>
    );
}
