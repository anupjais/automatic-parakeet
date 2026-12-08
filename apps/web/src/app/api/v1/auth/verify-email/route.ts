import { NextResponse } from "next/server";

import { getApiBaseUrl } from "@/lib/server/auth";

export async function POST(request: Request) {
    try {
        const body: unknown = await request.json();

        if (
            typeof body !== "object" ||
            body === null ||
            !("token" in body) ||
            typeof body.token !== "string" ||
            !body.token.trim()
        ) {
            return NextResponse.json(
                { message: "A valid verification token is required." },
                { status: 400 },
            );
        }

        const apiResponse = await fetch(
            `${getApiBaseUrl()}/api/v1/auth/verify-email`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    token: body.token.trim(),
                }),
                cache: "no-store",
            },
        );

        const result: unknown = await apiResponse.json();

        return NextResponse.json(result, {
            status: apiResponse.status,
        });
    } catch {
        return NextResponse.json(
            { message: "Unable to verify your email. Please try again." },
            { status: 502 },
        );
    }
}
