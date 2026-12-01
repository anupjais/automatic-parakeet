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

type ApiMethod = "GET" | "POST";

async function requestVariants(
    accessToken: string,
    id: string,
    method: ApiMethod,
    body?: unknown,
) {
    return fetch(`${getApiBaseUrl()}/api/v1/products/${id}/variants`, {
        method,
        headers: {
            Authorization: `Bearer ${accessToken}`,
            ...(body !== undefined && {
                "Content-Type": "application/json",
            }),
        },
        ...(body !== undefined && {
            body: JSON.stringify(body),
        }),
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

async function handleVariantsRequest(
    request: NextRequest,
    { params }: RouteContext,
    method: ApiMethod,
) {
    try {
        const { id } = await params;
        const body = method === "POST" ? await request.json() : undefined;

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

        let variantsResponse: Response | undefined;

        if (accessToken) {
            variantsResponse = await requestVariants(
                accessToken,
                id,
                method,
                body,
            );
        }

        let rotatedCookie: ReturnType<typeof extractRefreshCookie> | null =
            null;

        if (!variantsResponse || variantsResponse.status === 401) {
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

            variantsResponse = await requestVariants(
                accessToken,
                id,
                method,
                body,
            );
        }

        if (!variantsResponse) {
            return NextResponse.json(
                { message: "Unable to process variants request" },
                { status: 502 },
            );
        }

        const result = await variantsResponse.json();

        const response = NextResponse.json(result.data ?? result, {
            status: variantsResponse.status,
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

        if (
            variantsResponse.status === 401 ||
            variantsResponse.status === 403
        ) {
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
            { message: "Unable to process variants request" },
            { status: 502 },
        );
    }
}

export async function GET(request: NextRequest, context: RouteContext) {
    return handleVariantsRequest(request, context, "GET");
}

export async function POST(request: NextRequest, context: RouteContext) {
    return handleVariantsRequest(request, context, "POST");
}
