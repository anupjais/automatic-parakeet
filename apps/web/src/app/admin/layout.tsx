import type { ReactNode } from "react";

import { Sidebar } from "./components/sidebar";
import { Header } from "./components/header";

interface AdminLayoutProps {
    children: ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
    return (
        <div className="min-h-screen bg-slate-50">
            <div className="flex min-h-screen">
                <div className="hidden lg:block">
                    <Sidebar />
                </div>

                <div className="flex min-w-0 flex-1 flex-col">
                    <Header />

                    <main className="flex-1 p-5 sm:p-8">{children}</main>
                </div>
            </div>
        </div>
    );
}
