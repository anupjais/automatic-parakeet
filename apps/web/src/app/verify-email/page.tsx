"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type VerificationStatus = "loading" | "success" | "error";

interface VerificationResponse {
    message?: string;
    data?: {
        message?: string;
    };
}

export default function VerifyEmailPage() {
    const [status, setStatus] = useState<VerificationStatus>("loading");
    const [message, setMessage] = useState("Verifying your email address...");

    useEffect(() => {
        async function verifyEmail() {
            const token = new URLSearchParams(window.location.search).get(
                "token",
            );

            if (!token) {
                setStatus("error");
                setMessage("Verification token is missing.");
                return;
            }

            try {
                const response = await fetch("/api/v1/auth/verify-email", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ token }),
                });

                const result: VerificationResponse = await response.json();

                if (!response.ok) {
                    setStatus("error");
                    setMessage(
                        result.message ??
                            result.data?.message ??
                            "Email verification failed.",
                    );
                    return;
                }

                setStatus("success");
                setMessage(
                    result.data?.message ??
                        result.message ??
                        "Your email has been verified successfully.",
                );
            } catch {
                setStatus("error");
                setMessage(
                    "Unable to connect to the server. Please try again.",
                );
            }
        }

        void verifyEmail();
    }, []);

    return (
        <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12">
            <div className="w-full max-w-md">
                <div className="mb-8 text-center">
                    <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-indigo-500 text-2xl font-bold text-white">
                        C
                    </div>

                    <h1 className="mt-5 text-2xl font-bold text-white">
                        Email verification
                    </h1>

                    <p className="mt-2 text-sm text-slate-400">
                        Verify your email to activate your account.
                    </p>
                </div>

                <div className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center shadow-xl">
                    {status === "loading" && (
                        <div className="mx-auto size-8 animate-spin rounded-full border-4 border-slate-700 border-t-indigo-500" />
                    )}

                    {status === "success" && (
                        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-500/10 text-2xl text-emerald-400">
                            ✓
                        </div>
                    )}

                    {status === "error" && (
                        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-rose-500/10 text-2xl text-rose-400">
                            !
                        </div>
                    )}

                    <p
                        role="status"
                        aria-live="polite"
                        className={`text-sm ${
                            status === "success"
                                ? "text-emerald-400"
                                : status === "error"
                                  ? "text-rose-400"
                                  : "text-slate-300"
                        }`}
                    >
                        {message}
                    </p>

                    {status !== "loading" && (
                        <Link
                            href="/login"
                            className="block w-full rounded-xl bg-indigo-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-600"
                        >
                            Go to login
                        </Link>
                    )}
                </div>
            </div>
        </main>
    );
}
