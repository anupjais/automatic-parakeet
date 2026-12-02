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

type ApiMethod = "PATCH" | "DELETE";

async function requestProductImage(
    accessToken: string,
    productId: string,
    imageId: string,
    method: ApiMethod,
    body?: unknown,
) {
    return fetch(
        `${getApiBaseUrl()}/api/v1/products/${productId}/images/${imageId}`,
        {
            method,
            headers: {
                Authorization: `Bearer ${accessToken}`,
                ...(body !== undefined
                    ? { "Content-Type": "application/json" }
                    : {}),
            },
            ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
            cache: "no-store",
        },
    );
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

async function handleImageRequest(
    request: NextRequest,
    context: RouteContext<"/api/v1/admin/products/[id]/images/[imageId]">,
    method: ApiMethod,
) {
    try {
        const { id, imageId } = await context.params;
        const body = method === "PATCH" ? await request.json() : undefined;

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

        let apiResponse: Response | undefined;

        if (accessToken) {
            apiResponse = await requestProductImage(
                accessToken,
                id,
                imageId,
                method,
                body,
            );
        }

        let rotatedCookie: ReturnType<typeof extractRefreshCookie> | null =
            null;

        if (!apiResponse || apiResponse.status === 401) {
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
                        { message: "Administrator access required" },
                        { status: 403 },
                    ),
                );
            }

            accessToken = auth.accessToken;

            apiResponse = await requestProductImage(
                accessToken,
                id,
                imageId,
                method,
                body,
            );
        }

        if (!apiResponse) {
            return NextResponse.json(
                { message: "Unable to process product image request" },
                { status: 502 },
            );
        }

        const result = await apiResponse.json();

        const response = NextResponse.json(result.data ?? result, {
            status: apiResponse.status,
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

        if (apiResponse.status === 401 || apiResponse.status === 403) {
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
            { message: "Unable to process product image request" },
            { status: 502 },
        );
    }
}

export async function PATCH(
    request: NextRequest,
    context: RouteContext<"/api/v1/admin/products/[id]/images/[imageId]">,
) {
    return handleImageRequest(request, context, "PATCH");
}

export async function DELETE(
    request: NextRequest,
    context: RouteContext<"/api/v1/admin/products/[id]/images/[imageId]">,
) {
    return handleImageRequest(request, context, "DELETE");
}
