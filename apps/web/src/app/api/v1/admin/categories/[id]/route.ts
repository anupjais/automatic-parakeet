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

interface RouteContext {
    params: Promise<{ id: string }>;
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

async function forwardCategoryRequest(
    request: NextRequest,
    id: string,
    method: "PATCH" | "DELETE",
) {
    try {
        if (!id) {
            return NextResponse.json(
                { message: "Category ID is required" },
                { status: 400 },
            );
        }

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

        const body = method === "PATCH" ? await request.json() : undefined;

        const sendRequest = (token: string) =>
            fetch(
                `${getApiBaseUrl()}/api/v1/categories/${encodeURIComponent(id)}`,
                {
                    method,
                    headers: {
                        Authorization: `Bearer ${token}`,
                        ...(body && { "Content-Type": "application/json" }),
                    },
                    ...(body && { body: JSON.stringify(body) }),
                    cache: "no-store",
                },
            );

        let categoryResponse: Response | undefined;

        if (accessToken) {
            categoryResponse = await sendRequest(accessToken);
        }

        let rotatedCookie: ReturnType<typeof extractRefreshCookie> | null =
            null;

        if (!categoryResponse || categoryResponse.status === 401) {
            if (!refreshToken) {
                return clearSession(
                    NextResponse.json(
                        { message: "Session expired. Please log in again." },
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
                        { message: "Session expired. Please log in again." },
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
                return clearSession(
                    NextResponse.json(
                        { message: "Administrator access required" },
                        { status: 403 },
                    ),
                );
            }

            accessToken = auth.accessToken;
            categoryResponse = await sendRequest(accessToken);
        }

        if (!categoryResponse) {
            return NextResponse.json(
                { message: `Unable to ${method.toLowerCase()} category` },
                { status: 502 },
            );
        }

        const result = await categoryResponse.json();

        const response = NextResponse.json(result.data, {
            status: categoryResponse.status,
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
            categoryResponse.status === 401 ||
            categoryResponse.status === 403
        ) {
            return clearSession(response);
        }

        return response;
    } catch {
        return NextResponse.json(
            { message: `Unable to ${method.toLowerCase()} category` },
            { status: 502 },
        );
    }
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
    const { id } = await params;
    return forwardCategoryRequest(request, id, "PATCH");
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
    const { id } = await params;
    return forwardCategoryRequest(request, id, "DELETE");
}
