import { apiRequest } from "@/services/api/api-client";

import type { UserOrdersResponse } from "../types";

export async function getUserOrders(
    accessToken: string,
    page = 1,
    limit = 20,
): Promise<UserOrdersResponse> {
    const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
    });
    const response = await apiRequest<UserOrdersResponse>(
        `/orders?${params.toString()}`,
        { accessToken },
    );

    return response.data;
}
