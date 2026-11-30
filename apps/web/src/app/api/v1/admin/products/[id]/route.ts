import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import {
    extractRefreshCookie,
    getAccessTokenCookieName,
    getAccessTokenCookieOptions,
    getApiBaseUrl,
    getFrontendOrigin,
    getRefreshTokenCookieName,
    getRefreshTokenCookieOptions,
} from "@/lib/server/auth";

interface AuthResponse {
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

interface RouteContext {
    params: Promise<{ id: string }>;
}

async function updateProduct(accessToken: string, id: string, body: unknown) {
    return fetch(`${getApiBaseUrl()}/api/v1/products/${id}`, {
        method: "PATCH",
        headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        cache: "no-store",
    });
}

function clearSession(response: NextResponse) {
    response.cookies.set(getAccessTokenCookieName(), "", {
        ...getAccessTokenCookieOptions(),
        maxAge: 0,
    });

    response.cookies.set(getRefreshTokenCookieName(), "", {
        ...getRefreshTokenCookieOptions(0),
        maxAge: 0,
    });

    return response;
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
    try {
        const { id } = await params;
        const body = await request.json();

        const cookieStore = await cookies();

        let accessToken = cookieStore.get(getAccessTokenCookieName())?.value;

        const refreshToken = cookieStore.get(
            getRefreshTokenCookieName(),
        )?.value;

        if (!accessToken && !refreshToken) {
            return NextResponse.json(
                { message: "Authentication required" },
                { status: 401 },
            );
        }

        let productResponse: Response | undefined;

        if (accessToken) {
            productResponse = await updateProduct(accessToken, id, body);
        }

        let rotatedCookie: ReturnType<typeof extractRefreshCookie> | null =
            null;

        if (!productResponse || productResponse.status === 401) {
            if (!refreshToken) {
                return clearSession(
                    NextResponse.json(
                        {
                            message: "Session expired. Please log in again.",
                        },
                        { status: 401 },
                    ),
                );
            }

            const refreshResponse = await fetch(
                `${getApiBaseUrl()}/api/v1/auth/refresh`,
                {
                    method: "POST",
                    headers: {
                        Cookie: `${getRefreshTokenCookieName()}=${refreshToken}`,
                        Origin: getFrontendOrigin(),
                    },
                    cache: "no-store",
                },
            );

            const refreshed: AuthResponse = await refreshResponse.json();

            const auth = refreshed.data;

            if (!refreshResponse.ok) {
                return clearSession(
                    NextResponse.json(
                        {
                            message: "Session expired. Please log in again.",
                        },
                        { status: 401 },
                    ),
                );
            }

            rotatedCookie = extractRefreshCookie(refreshResponse.headers);

            if (!auth?.accessToken || !auth.user || !rotatedCookie) {
                return clearSession(
                    NextResponse.json(
                        { message: "Invalid refresh response" },
                        { status: 502 },
                    ),
                );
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

                return clearSession(
                    NextResponse.json(
                        {
                            message: "Administrator access required",
                        },
                        { status: 403 },
                    ),
                );
            }

            accessToken = auth.accessToken;

            productResponse = await updateProduct(accessToken, id, body);
        }

        if (!productResponse) {
            return NextResponse.json(
                { message: "Unable to update product" },
                { status: 502 },
            );
        }

        const result = await productResponse.json();

        const response = NextResponse.json(result.data ?? result, {
            status: productResponse.status,
        });

        if (rotatedCookie && accessToken) {
            response.cookies.set(
                getAccessTokenCookieName(),
                accessToken,
                getAccessTokenCookieOptions(),
            );

            response.cookies.set(
                rotatedCookie.name,
                rotatedCookie.value,
                getRefreshTokenCookieOptions(rotatedCookie.maxAge),
            );
        }

        if (productResponse.status === 401 || productResponse.status === 403) {
            if (rotatedCookie) {
                await fetch(`${getApiBaseUrl()}/api/v1/auth/logout`, {
                    method: "POST",
                    headers: {
                        Cookie: `${rotatedCookie.name}=${rotatedCookie.value}`,
                        Origin: getFrontendOrigin(),
                    },
                    cache: "no-store",
                });
            }

            return clearSession(response);
        }

        return response;
    } catch {
        return NextResponse.json(
            { message: "Unable to update product" },
            { status: 502 },
        );
    }
}
