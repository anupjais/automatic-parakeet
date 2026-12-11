import { apiRequest } from "@/services/api/api-client";
import type { ApiResponse } from "@commerce/shared";
import type {
    AuthTokens,
    AuthUser,
    LoginRequest,
    RegisterRequest,
} from "../types";

export async function login(credentials: LoginRequest): Promise<AuthTokens> {
    const response = await apiRequest<AuthTokens>("/auth/mobile/login", {
        method: "POST",
        body: credentials,
    });

    return response.data;
}

export async function refreshSession(
    refreshToken: string,
): Promise<AuthTokens> {
    const response = await apiRequest<AuthTokens>("/auth/mobile/refresh", {
        method: "POST",
        body: { refreshToken },
    });

    return response.data;
}

export async function logout(refreshToken: string): Promise<void> {
    await apiRequest<{ message: string }>("/auth/mobile/logout", {
        method: "POST",
        body: { refreshToken },
    });
}

export async function register(
    details: RegisterRequest,
): Promise<{ message: string; user: AuthUser }> {
    const response = await apiRequest<{
        message: string;
        user: AuthUser;
    }>("/auth/register", {
        method: "POST",
        body: details,
    });

    return response.data;
}
