"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
    { label: "Overview", href: "/admin", icon: "◫" },
    { label: "Orders", href: "/admin/orders", icon: "▤" },
    { label: "Products", href: "/admin/products", icon: "◇" },
    { label: "Categories", href: "/admin/categories", icon: "▦" },
    { label: "Inventory", href: "/admin/inventory", icon: "▥" },
    { label: "Customers", href: "/admin/customers", icon: "♙" },
    { label: "Coupons", href: "/admin/coupons", icon: "%" },
    { label: "Reviews", href: "/admin/reviews", icon: "☆" },
];

export function Sidebar() {
    const pathname = usePathname();

    return (
        <aside className="flex h-full w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-950 text-slate-300">
            <div className="flex h-20 items-center gap-3 border-b border-slate-800 px-6">
                <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-500 text-lg font-bold text-white">
                    C
                </div>
                <div>
                    <p className="text-sm font-semibold tracking-wide text-white">
                        COMMERCE
                    </p>
                    <p className="text-xs text-slate-500">Administration</p>
                </div>
            </div>

            <div className="px-4 py-6">
                <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-widest text-slate-500">
                    Workspace
                </p>

                <nav className="space-y-1">
                    {navigation.map((item) => {
                        const isActive =
                            item.href === "/admin"
                                ? pathname === "/admin"
                                : pathname === item.href ||
                                  pathname.startsWith(`${item.href}/`);

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                aria-current={isActive ? "page" : undefined}
                                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                                    isActive
                                        ? "bg-indigo-500/15 font-medium text-indigo-400"
                                        : "text-slate-400 hover:bg-slate-800 hover:text-white"
                                }`}
                            >
                                <span className="w-5 text-center text-base">
                                    {item.icon}
                                </span>
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>
            </div>

            <div className="mt-auto border-t border-slate-800 p-4">
                <div className="rounded-xl bg-slate-900 p-4">
                    <p className="text-sm font-medium text-white">
                        Admin Workspace
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                        Manage your store operations
                    </p>
                </div>
            </div>
        </aside>
    );
}
