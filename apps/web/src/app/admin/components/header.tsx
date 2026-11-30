"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function Header() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleLogout() {
        setLoading(true);
        setError("");

        try {
            const response = await fetch("/api/v1/auth/logout", {
                method: "POST",
                credentials: "same-origin",
                cache: "no-store",
            });

            if (!response.ok) {
                throw new Error("Unable to log out. Please try again.");
            }

            router.replace("/login");
            router.refresh();
        } catch {
            setError("Logout failed. Please try again.");
            setLoading(false);
        }
    }

    return (
        <header className="flex min-h-20 items-center justify-between border-b border-slate-200 bg-white px-5 sm:px-8">
            <div>
                <h1 className="text-lg font-semibold text-slate-900">
                    Dashboard Overview
                </h1>
                <p className="text-sm text-slate-500">
                    Welcome back! Here&apos;s what&apos;s happening with your
                    store.
                </p>
            </div>

            <div className="flex items-center gap-4">
                <div className="flex items-center gap-3 border-l border-slate-200 pl-4">
                    <div className="flex size-10 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
                        AD
                    </div>

                    <div className="hidden sm:block">
                        <p className="text-sm font-semibold text-slate-900">
                            Administrator
                        </p>
                        <p className="text-xs text-slate-500">Store Admin</p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={handleLogout}
                    disabled={loading}
                    className="rounded-xl border border-rose-200 px-4 py-2 text-sm font-medium text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {loading ? "Signing out..." : "Logout"}
                </button>
            </div>

            {error && (
                <p role="alert" className="sr-only">
                    {error}
                </p>
            )}
        </header>
    );
}
