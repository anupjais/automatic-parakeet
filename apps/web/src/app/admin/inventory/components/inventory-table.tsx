import type { AdminInventoryItem } from "@/types/admin";

interface InventoryTableProps {
    inventory: AdminInventoryItem[];
    onAdjust: (item: AdminInventoryItem) => void;
}

const numberFormatter = new Intl.NumberFormat("en-IN");

const statusStyles = {
    IN_STOCK: "bg-emerald-50 text-emerald-700",
    LOW_STOCK: "bg-amber-50 text-amber-700",
    OUT_OF_STOCK: "bg-rose-50 text-rose-700",
};

const statusLabels = {
    IN_STOCK: "In Stock",
    LOW_STOCK: "Low Stock",
    OUT_OF_STOCK: "Out of Stock",
};

export function InventoryTable({ inventory, onAdjust }: InventoryTableProps) {
    if (inventory.length === 0) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                <p className="font-medium text-slate-700">
                    No inventory records found
                </p>
                <p className="mt-1 text-sm text-slate-500">
                    Try changing your search or filter.
                </p>
            </div>
        );
    }

    return (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
                <table className="w-full min-w-[1000px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                            <th className="px-5 py-4">Product / Variant</th>
                            <th className="px-5 py-4">SKU</th>
                            <th className="px-5 py-4 text-right">Physical</th>
                            <th className="px-5 py-4 text-right">Reserved</th>
                            <th className="px-5 py-4 text-right">Available</th>
                            <th className="px-5 py-4 text-center">Status</th>
                            <th className="px-5 py-4 text-right">Action</th>
                        </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                        {inventory.map((item) => (
                            <tr
                                key={item.id}
                                className="transition-colors hover:bg-slate-50"
                            >
                                <td className="px-5 py-4">
                                    <p className="font-medium text-slate-900">
                                        {item.variant.product.name}
                                    </p>
                                    <p className="mt-1 text-xs text-slate-500">
                                        {item.variant.name}
                                    </p>
                                </td>

                                <td className="px-5 py-4 font-mono text-xs text-slate-600">
                                    {item.variant.sku}
                                </td>

                                <td className="px-5 py-4 text-right tabular-nums">
                                    {numberFormatter.format(item.quantity)}
                                </td>

                                <td className="px-5 py-4 text-right tabular-nums">
                                    {numberFormatter.format(
                                        item.reservedQuantity,
                                    )}
                                </td>

                                <td className="px-5 py-4 text-right font-semibold tabular-nums text-slate-900">
                                    {numberFormatter.format(
                                        item.availableQuantity,
                                    )}
                                </td>

                                <td className="px-5 py-4 text-center">
                                    <span
                                        className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${statusStyles[item.status]}`}
                                    >
                                        {statusLabels[item.status]}
                                    </span>
                                </td>

                                <td className="px-5 py-4 text-right">
                                    <button
                                        type="button"
                                        disabled={!item.variant.isActive}
                                        onClick={() => onAdjust(item)}
                                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                        Adjust Stock
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
