import { NextResponse } from "next/server";

import {
    getAccessTokenCookieClearOptions,
    getAccessTokenCookieName,
    getApiBaseUrl,
    getFrontendOrigin,
    getRefreshTokenCookieName,
    getRefreshTokenCookieOptions,
    isTrustedRequestOrigin,
} from "@/lib/server/auth";

export async function POST(request: Request) {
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

    let logoutFailed = false;

    if (refreshCookie) {
        try {
            const apiResponse = await fetch(
                `${getApiBaseUrl()}/api/v1/auth/logout`,
                {
                    method: "POST",
                    headers: {
                        Cookie: refreshCookie,
                        Origin: getFrontendOrigin(),
                    },
                    cache: "no-store",
                },
            );

            logoutFailed = !apiResponse.ok;
        } catch {
            logoutFailed = true;
        }
    }

    const response = NextResponse.json({
        message: logoutFailed
            ? "Local session cleared. Server session revocation could not be confirmed."
            : "Logged out successfully",
    });

    response.cookies.set(getAccessTokenCookieName(), "", {
        ...getAccessTokenCookieClearOptions(),
        maxAge: 0,
    });

    response.cookies.set(cookieName, "", {
        ...getRefreshTokenCookieOptions(0),
        maxAge: 0,
    });

    return response;
}
