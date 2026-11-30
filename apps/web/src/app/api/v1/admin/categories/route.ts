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

async function fetchCategories(accessToken: string, queryString = "") {
    return fetch(`${getApiBaseUrl()}/api/v1/categories/admin${queryString}`, {
        headers: {
            Authorization: `Bearer ${accessToken}`,
        },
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

export async function GET(request: NextRequest) {
    try {
        const cookieStore = await cookies();
        const queryString = new URL(request.url).search;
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

        let categoriesResponse: Response | undefined;

        if (accessToken) {
            categoriesResponse = await fetchCategories(
                accessToken,
                queryString,
            );
        }

        let rotatedCookie: ReturnType<typeof extractRefreshCookie> | null =
            null;

        if (!categoriesResponse || categoriesResponse.status === 401) {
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
            categoriesResponse = await fetchCategories(
                accessToken,
                queryString,
            );
        }

        if (!categoriesResponse) {
            return NextResponse.json(
                { message: "Unable to load categories" },
                { status: 502 },
            );
        }

        const result = await categoriesResponse.json();

        const response = NextResponse.json(result.data, {
            status: categoriesResponse.status,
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
            categoriesResponse.status === 401 ||
            categoriesResponse.status === 403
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
            { message: "Unable to load categories" },
            { status: 502 },
        );
    }
}

export async function POST(request: NextRequest) {
    try {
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

        const body = await request.json();

        const createCategory = (token: string) =>
            fetch(`${getApiBaseUrl()}/api/v1/categories`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(body),
                cache: "no-store",
            });

        let categoryResponse: Response | undefined;

        if (accessToken) {
            categoryResponse = await createCategory(accessToken);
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
            categoryResponse = await createCategory(accessToken);
        }

        if (!categoryResponse) {
            return NextResponse.json(
                { message: "Unable to create category" },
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
            { message: "Unable to create category" },
            { status: 502 },
        );
    }
}
