import { afterEach, describe, expect, it, vi } from "vitest";

import {
    extractRefreshCookie,
    getAccessTokenCookieOptions,
    getFrontendOrigin,
    getRefreshTokenCookieName,
    getRefreshTokenCookieOptions,
    isTrustedRequestOrigin,
    getAccessTokenCookieClearOptions,
    getRefreshTokenCookieClearOptions,
} from "./auth";

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("Auth cookie utilities", () => {
    it("uses the development refresh cookie name", () => {
        vi.stubEnv("NODE_ENV", "development");

        expect(getRefreshTokenCookieName()).toBe("refresh_token");
    });

    it("uses the secure refresh cookie name in production", () => {
        vi.stubEnv("NODE_ENV", "production");

        expect(getRefreshTokenCookieName()).toBe("__Host-refresh_token");
    });

    it("sets access cookie options correctly", () => {
        vi.stubEnv("NODE_ENV", "development");

        expect(getAccessTokenCookieOptions()).toMatchObject({
            httpOnly: true,
            secure: false,
            sameSite: "strict",
            path: "/api/v1",
            maxAge: 900,
        });
    });

    it("uses the correct refresh cookie path in production", () => {
        vi.stubEnv("NODE_ENV", "production");

        expect(getRefreshTokenCookieOptions()).toMatchObject({
            httpOnly: true,
            secure: true,
            sameSite: "strict",
            path: "/",
        });
    });

    it("extracts a refresh cookie and max age", () => {
        const headers = new Headers();

        headers.append(
            "Set-Cookie",
            "refresh_token=test-refresh-value; Path=/api/v1; HttpOnly; Max-Age=3600",
        );

        expect(extractRefreshCookie(headers)).toEqual({
            name: "refresh_token",
            value: "test-refresh-value",
            maxAge: 3600,
        });
    });

    it("returns null when the refresh cookie is missing", () => {
        expect(extractRefreshCookie(new Headers())).toBeNull();
    });
});

describe("Trusted request origin", () => {
    it("accepts the configured frontend origin", () => {
        vi.stubEnv("FRONTEND_ORIGIN", "http://localhost:3000");

        const request = new Request(
            "http://localhost:3000/api/v1/auth/refresh",
            {
                headers: {
                    Origin: "http://localhost:3000",
                },
            },
        );

        expect(isTrustedRequestOrigin(request)).toBe(true);
    });

    it("rejects an untrusted origin", () => {
        vi.stubEnv("FRONTEND_ORIGIN", "http://localhost:3000");

        const request = new Request(
            "http://localhost:3000/api/v1/auth/refresh",
            {
                headers: {
                    Origin: "http://evil.example",
                },
            },
        );

        expect(isTrustedRequestOrigin(request)).toBe(false);
    });

    it("rejects requests without an origin", () => {
        const request = new Request(
            "http://localhost:3000/api/v1/auth/refresh",
        );

        expect(isTrustedRequestOrigin(request)).toBe(false);
    });

    it("uses the configured frontend origin", () => {
        vi.stubEnv("FRONTEND_ORIGIN", "http://localhost:3000");

        expect(getFrontendOrigin()).toBe("http://localhost:3000");
    });
});

describe("Cookie clearing options", () => {
    it("clears the access cookie using the original path", () => {
        vi.stubEnv("NODE_ENV", "development");

        expect(getAccessTokenCookieClearOptions()).toMatchObject({
            httpOnly: true,
            secure: false,
            sameSite: "strict",
            path: "/api/v1",
        });
    });

    it("clears the refresh cookie using the development path", () => {
        vi.stubEnv("NODE_ENV", "development");

        expect(getRefreshTokenCookieClearOptions()).toMatchObject({
            httpOnly: true,
            secure: false,
            sameSite: "strict",
            path: "/api/v1",
        });
    });

    it("clears the production refresh cookie using the __Host- path", () => {
        vi.stubEnv("NODE_ENV", "production");

        expect(getRefreshTokenCookieClearOptions()).toMatchObject({
            httpOnly: true,
            secure: true,
            sameSite: "strict",
            path: "/",
        });
    });
});

describe("Refresh cookie extraction edge cases", () => {
    it("uses the default max age when the attribute is missing", () => {
        const headers = new Headers();

        headers.append(
            "Set-Cookie",
            "refresh_token=test-value; Path=/api/v1; HttpOnly",
        );

        expect(extractRefreshCookie(headers)?.maxAge).toBe(7 * 24 * 60 * 60);
    });

    it("uses the default max age when the attribute is invalid", () => {
        const headers = new Headers();

        headers.append(
            "Set-Cookie",
            "refresh_token=test-value; Max-Age=invalid",
        );

        expect(extractRefreshCookie(headers)?.maxAge).toBe(7 * 24 * 60 * 60);
    });

    it("uses the default max age when the attribute is negative", () => {
        const headers = new Headers();

        headers.append("Set-Cookie", "refresh_token=test-value; Max-Age=-10");

        expect(extractRefreshCookie(headers)?.maxAge).toBe(7 * 24 * 60 * 60);
    });
});

describe("Trusted request origin edge cases", () => {
    it("rejects a null origin", () => {
        const request = new Request(
            "http://localhost:3000/api/v1/auth/refresh",
            {
                headers: {
                    Origin: "null",
                },
            },
        );

        expect(isTrustedRequestOrigin(request)).toBe(false);
    });

    it("rejects a malformed origin", () => {
        vi.stubEnv("FRONTEND_ORIGIN", "http://localhost:3000");

        const request = new Request(
            "http://localhost:3000/api/v1/auth/refresh",
            {
                headers: {
                    Origin: "not-a-valid-origin",
                },
            },
        );

        expect(isTrustedRequestOrigin(request)).toBe(false);
    });
});
