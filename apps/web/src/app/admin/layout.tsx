import type { ReactNode } from "react";

import { Sidebar } from "./components/sidebar";
import { Header } from "./components/header";

interface AdminLayoutProps {
    children: ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
    return (
        <div className="h-dvh overflow-hidden bg-slate-50">
            <div className="flex h-full">
                <aside className="hidden h-full shrink-0 lg:block">
                    <Sidebar />
                </aside>

                <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
                    <Header />

                    <main className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-8">
                        {children}
                    </main>
                </div>
            </div>
        </div>
    );
}
