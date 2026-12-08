const ACCESS_TOKEN_COOKIE = "access_token";

export function getApiBaseUrl(): string {
    const url = process.env.API_URL?.trim();

    if (!url) {
        throw new Error("API_URL is not configured");
    }

    return url.replace(/\/+$/, "");
}

export function getFrontendOrigin(): string {
    return process.env.FRONTEND_ORIGIN?.trim() || "http://localhost:3000";
}

export function getAccessTokenCookieName(): string {
    return ACCESS_TOKEN_COOKIE;
}

export function getRefreshTokenCookieName(): string {
    return process.env.NODE_ENV === "production"
        ? "__Host-refresh_token"
        : "refresh_token";
}

export function getAccessTokenCookieOptions() {
    return {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict" as const,
        path: "/api/v1",
        maxAge: 15 * 60,
    };
}

export function getAccessTokenCookieClearOptions() {
    return {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict" as const,
        path: "/api/v1",
    };
}

export function getRefreshTokenCookieOptions(maxAge = 7 * 24 * 60 * 60) {
    const isProduction = process.env.NODE_ENV === "production";

    return {
        httpOnly: true,
        secure: isProduction,
        sameSite: "strict" as const,
        path: isProduction ? "/" : "/api/v1",
        maxAge,
    };
}

export function getRefreshTokenCookieClearOptions() {
    const isProduction = process.env.NODE_ENV === "production";

    return {
        httpOnly: true,
        secure: isProduction,
        sameSite: "strict" as const,
        path: isProduction ? "/" : "/api/v1",
    };
}

export function extractRefreshCookie(headers: Headers) {
    const cookieName = getRefreshTokenCookieName();

    const cookie = headers
        .getSetCookie()
        .find((value) => value.startsWith(`${cookieName}=`));

    if (!cookie) {
        return null;
    }

    const [nameValue, ...attributes] = cookie.split(";");
    const separator = nameValue.indexOf("=");

    if (separator === -1) {
        return null;
    }

    const name = nameValue.slice(0, separator).trim();
    const value = nameValue.slice(separator + 1).trim();

    if (!value) {
        return null;
    }

    const maxAgeAttribute = attributes.find((attribute) =>
        attribute.trim().toLowerCase().startsWith("max-age="),
    );

    const parsedMaxAge = maxAgeAttribute
        ? Number(maxAgeAttribute.trim().slice("max-age=".length))
        : 7 * 24 * 60 * 60;

    return {
        name,
        value,
        maxAge:
            Number.isFinite(parsedMaxAge) && parsedMaxAge >= 0
                ? parsedMaxAge
                : 7 * 24 * 60 * 60,
    };
}

export function isTrustedRequestOrigin(request: Request): boolean {
    const requestOrigin = request.headers.get("origin");
    const frontendOrigin = getFrontendOrigin();

    if (!requestOrigin || requestOrigin === "null") {
        return false;
    }

    try {
        return new URL(requestOrigin).origin === new URL(frontendOrigin).origin;
    } catch {
        return false;
    }
}
