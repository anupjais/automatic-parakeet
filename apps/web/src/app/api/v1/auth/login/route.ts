import { NextResponse } from "next/server";

import {
    extractRefreshCookie,
    getAccessTokenCookieName,
    getAccessTokenCookieOptions,
    getApiBaseUrl,
    getFrontendOrigin,
    getRefreshTokenCookieOptions,
} from "@/lib/server/auth";

interface LoginResponse {
    success?: boolean;
    message?: string;
    data?: {
        accessToken?: string;
        user?: {
            id: string;
            name: string;
            email: string;
            role: string;
        };
    };
}

export async function POST(request: Request) {
    try {
        const credentials: unknown = await request.json();

        const apiResponse = await fetch(
            `${getApiBaseUrl()}/api/v1/auth/login`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(credentials),
                cache: "no-store",
            },
        );

        const result: LoginResponse = await apiResponse.json();

        if (!apiResponse.ok) {
            return NextResponse.json(result, {
                status: apiResponse.status,
            });
        }

        const refreshCookie = extractRefreshCookie(apiResponse.headers);

        const auth = result.data;

        if (!auth?.accessToken || !auth.user || !refreshCookie) {
            return NextResponse.json(
                { message: "Invalid authentication response" },
                { status: 502 },
            );
        }

        if (auth.user.role !== "ADMIN") {
            await fetch(`${getApiBaseUrl()}/api/v1/auth/logout`, {
                method: "POST",
                headers: {
                    Cookie: `${refreshCookie.name}=${refreshCookie.value}`,
                    Origin: getFrontendOrigin(),
                },
                cache: "no-store",
            });

            return NextResponse.json(
                { message: "Administrator access required" },
                { status: 403 },
            );
        }

        const response = NextResponse.json({
            user: auth.user,
            message: "Login successful",
        });

        response.cookies.set(
            getAccessTokenCookieName(),
            auth.accessToken,
            getAccessTokenCookieOptions(),
        );

        response.cookies.set(
            refreshCookie.name,
            refreshCookie.value,
            getRefreshTokenCookieOptions(refreshCookie.maxAge),
        );

        return response;
    } catch {
        return NextResponse.json(
            { message: "Unable to connect to authentication service" },
            { status: 502 },
        );
    }
}
