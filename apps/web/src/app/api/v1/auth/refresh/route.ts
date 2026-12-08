import { NextResponse } from "next/server";

import {
    extractRefreshCookie,
    getAccessTokenCookieName,
    getAccessTokenCookieOptions,
    getApiBaseUrl,
    getFrontendOrigin,
    getRefreshTokenCookieName,
    getRefreshTokenCookieOptions,
    isTrustedRequestOrigin,
} from "@/lib/server/auth";

interface RefreshResponse {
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
        if (!isTrustedRequestOrigin(request)) {
            return NextResponse.json(
                { message: "Untrusted request origin" },
                { status: 403 },
            );
        }

        const cookieName = getRefreshTokenCookieName();
        const cookieHeader = request.headers.get("cookie") ?? "";

        const refreshCookie = cookieHeader
            .split(";")
            .map((cookie) => cookie.trim())
            .find((cookie) => cookie.startsWith(`${cookieName}=`));

        if (!refreshCookie) {
            return NextResponse.json(
                { message: "Refresh session not found" },
                { status: 401 },
            );
        }

        const apiResponse = await fetch(
            `${getApiBaseUrl()}/api/v1/auth/refresh`,
            {
                method: "POST",
                headers: {
                    Cookie: refreshCookie,
                    Origin: getFrontendOrigin(),
                },
                cache: "no-store",
            },
        );

        const result: RefreshResponse = await apiResponse.json();
        const auth = result.data;

        if (!apiResponse.ok) {
            const response = NextResponse.json(
                { message: "Session expired. Please log in again." },
                { status: 401 },
            );

            response.cookies.set(getAccessTokenCookieName(), "", {
                ...getAccessTokenCookieOptions(),
                maxAge: 0,
            });

            response.cookies.set(cookieName, "", {
                ...getRefreshTokenCookieOptions(0),
                maxAge: 0,
            });

            return response;
        }

        const rotatedCookie = extractRefreshCookie(apiResponse.headers);

        if (!auth?.accessToken || !auth.user || !rotatedCookie) {
            const response = NextResponse.json(
                { message: "Invalid refresh response" },
                { status: 502 },
            );

            response.cookies.set(getAccessTokenCookieName(), "", {
                ...getAccessTokenCookieOptions(),
                maxAge: 0,
            });

            response.cookies.set(cookieName, "", {
                ...getRefreshTokenCookieOptions(0),
                maxAge: 0,
            });

            return response;
        }

        if (auth.user.role !== "ADMIN") {
            await fetch(`${getApiBaseUrl()}/api/v1/auth/logout`, {
                method: "POST",
                headers: {
                    Cookie: `${rotatedCookie.name}=${rotatedCookie.value}`,
                    Origin: getFrontendOrigin(),
                },
                cache: "no-store",
            });

            const response = NextResponse.json(
                { message: "Administrator access required" },
                { status: 403 },
            );

            response.cookies.set(getAccessTokenCookieName(), "", {
                ...getAccessTokenCookieOptions(),
                maxAge: 0,
            });

            response.cookies.set(cookieName, "", {
                ...getRefreshTokenCookieOptions(0),
                maxAge: 0,
            });

            return response;
        }

        const response = NextResponse.json({
            user: auth.user,
            message: "Session refreshed",
        });

        response.cookies.set(
            getAccessTokenCookieName(),
            auth.accessToken,
            getAccessTokenCookieOptions(),
        );

        response.cookies.set(
            rotatedCookie.name,
            rotatedCookie.value,
            getRefreshTokenCookieOptions(rotatedCookie.maxAge),
        );

        return response;
    } catch {
        return NextResponse.json(
            { message: "Unable to refresh session" },
            { status: 502 },
        );
    }
}
