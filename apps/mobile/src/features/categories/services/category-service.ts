import { apiRequest } from "@/services/api/api-client";

import type { Category } from "../types";

export async function getCategories(): Promise<Category[]> {
    const response = await apiRequest<Category[]>("/categories");

    return response.data;
}

export async function getCategoryById(id: string): Promise<Category> {
    const response = await apiRequest<Category>(
        `/categories/${encodeURIComponent(id)}`,
    );

    return response.data;
}

export async function getCategoryBySlug(slug: string): Promise<Category> {
    const response = await apiRequest<Category>(
        `/categories/slug/${encodeURIComponent(slug)}`,
    );

    return response.data;
}
