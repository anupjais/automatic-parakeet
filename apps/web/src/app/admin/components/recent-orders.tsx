import Link from "next/link";
import type { OrderStatus } from "@/types/admin";

interface RecentOrdersProps {
    orders: {
        id: string;
        orderNumber: string;
        status: OrderStatus;
        total: string;
        currency: string;
        createdAt: string;
        user: {
            name: string;
            email: string;
        };
    }[];
}

const statusStyles: Record<OrderStatus, string> = {
    PENDING: "bg-amber-50 text-amber-700",
    CONFIRMED: "bg-cyan-50 text-cyan-700",
    PROCESSING: "bg-violet-50 text-violet-700",
    SHIPPED: "bg-blue-50 text-blue-700",
    DELIVERED: "bg-emerald-50 text-emerald-700",
    CANCELLED: "bg-rose-50 text-rose-700",
    REFUNDED: "bg-slate-100 text-slate-700",
};

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
});

export function RecentOrders({ orders }: RecentOrdersProps) {
    return (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                <div>
                    <h2 className="text-base font-semibold text-slate-900">
                        Recent Orders
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Latest customer orders
                    </p>
                </div>

                <Link
                    href="/admin/orders"
                    className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
                >
                    View all →
                </Link>
            </div>

            <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left">
                    <thead className="bg-slate-50">
                        <tr>
                            {[
                                "Order ID",
                                "Customer",
                                "Date",
                                "Amount",
                                "Status",
                            ].map((heading) => (
                                <th
                                    key={heading}
                                    className="px-6 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500"
                                >
                                    {heading}
                                </th>
                            ))}
                        </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                        {orders.length > 0 ? (
                            orders.map((order) => (
                                <tr
                                    key={order.id}
                                    className="hover:bg-slate-50"
                                >
                                    <td className="px-6 py-4 text-sm font-semibold text-indigo-600">
                                        {order.orderNumber}
                                    </td>

                                    <td className="px-6 py-4">
                                        <p className="text-sm font-medium text-slate-800">
                                            {order.user.name}
                                        </p>
                                        <p className="text-xs text-slate-400">
                                            {order.user.email}
                                        </p>
                                    </td>

                                    <td className="px-6 py-4 text-sm text-slate-500">
                                        {dateFormatter.format(
                                            new Date(order.createdAt),
                                        )}
                                    </td>

                                    <td className="px-6 py-4 text-sm font-semibold text-slate-800">
                                        {new Intl.NumberFormat("en-IN", {
                                            style: "currency",
                                            currency: order.currency,
                                        }).format(Number(order.total))}
                                    </td>

                                    <td className="px-6 py-4">
                                        <span
                                            className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[order.status]}`}
                                        >
                                            {order.status}
                                        </span>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td
                                    colSpan={5}
                                    className="px-6 py-10 text-center text-sm text-slate-400"
                                >
                                    No orders found
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
