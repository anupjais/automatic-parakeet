import { apiRequest } from "@/services/api/api-client";

import type { Product, ProductListResponse } from "../types";

export interface ProductQuery {
    search?: string;
    categoryId?: string;
    minPrice?: number;
    maxPrice?: number;
    sortBy?: "createdAt" | "price" | "name";
    sortOrder?: "asc" | "desc";
    page?: number;
    limit?: number;
    inStock?: boolean;
}

export async function getProducts(
    query: ProductQuery = {},
): Promise<ProductListResponse> {
    const params = new URLSearchParams();

    Object.entries(query).forEach(([key, value]) => {
        if (value !== undefined && value !== "") {
            params.append(key, String(value));
        }
    });

    const queryString = params.toString();
    const path = queryString ? `/products?${queryString}` : "/products";

    const response = await apiRequest<ProductListResponse>(path);

    return response.data;
}

export async function getProductById(id: string): Promise<Product> {
    const response = await apiRequest<Product>(
        `/products/${encodeURIComponent(id)}`,
    );

    return response.data;
}
