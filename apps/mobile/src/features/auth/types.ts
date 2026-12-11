export interface AuthUser {
    id: string;
    name: string;
    email: string;
    role: "CUSTOMER" | "ADMIN";
}

export interface AuthTokens {
    accessToken: string;
    refreshToken: string;
    tokenType: "Bearer";
    expiresIn: number;
    user: AuthUser;
}

export interface LoginRequest {
    email: string;
    password: string;
}

export interface RegisterRequest {
    name: string;
    email: string;
    password: string;
}
