import type { ApiResponse } from "@commerce/shared";
import { env } from "@/constants/env";

type RequestOptions = Omit<RequestInit, "body"> & {
    body?: unknown;
    accessToken?: string;
};

export class ApiError extends Error {
    constructor(
        message: string,
        public readonly status: number,
        public readonly data?: unknown,
    ) {
        super(message);
        this.name = "ApiError";
    }
}

export async function apiRequest<T>(
    path: string,
    options: RequestOptions = {},
): Promise<ApiResponse<T>> {
    const { body, accessToken, headers, ...requestOptions } = options;

    let response: Response;

    try {
        response = await fetch(
            `${env.API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`,
            {
                ...requestOptions,
                headers: {
                    Accept: "application/json",
                    ...(body !== undefined
                        ? { "Content-Type": "application/json" }
                        : {}),
                    ...(accessToken
                        ? { Authorization: `Bearer ${accessToken}` }
                        : {}),
                    ...headers,
                },
                body: body !== undefined ? JSON.stringify(body) : undefined,
            },
        );
    } catch (error) {
        throw new ApiError(
            error instanceof Error
                ? error.message
                : "Unable to connect to the server",
            0,
        );
    }

    const responseText = await response.text();

    let data: unknown;

    try {
        data = responseText ? JSON.parse(responseText) : undefined;
    } catch {
        data = responseText;
    }

    if (!response.ok) {
        const message =
            typeof data === "object" && data !== null && "message" in data
                ? String(data.message)
                : `Request failed with status ${response.status}`;

        throw new ApiError(message, response.status, data);
    }

    if (
        typeof data !== "object" ||
        data === null ||
        !("success" in data) ||
        !("data" in data)
    ) {
        throw new ApiError(
            "Invalid API response format",
            response.status,
            data,
        );
    }

    return data as ApiResponse<T>;
}
