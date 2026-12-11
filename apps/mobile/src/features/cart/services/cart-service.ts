import { apiRequest } from "@/services/api/api-client";

import type { AddToCartRequest, Cart, UpdateCartItemRequest } from "../types";

export async function getCart(accessToken: string): Promise<Cart> {
    const response = await apiRequest<Cart>("/cart", {
        accessToken,
    });

    return response.data;
}

export async function addToCart(
    payload: AddToCartRequest,
    accessToken: string,
): Promise<Cart> {
    const response = await apiRequest<Cart>("/cart/items", {
        method: "POST",
        body: payload,
        accessToken,
    });

    return response.data;
}

export async function updateCartItem(
    itemId: string,
    payload: UpdateCartItemRequest,
    accessToken: string,
): Promise<Cart> {
    const response = await apiRequest<Cart>(
        `/cart/items/${encodeURIComponent(itemId)}`,
        {
            method: "PATCH",
            body: payload,
            accessToken,
        },
    );

    return response.data;
}

export async function removeCartItem(
    itemId: string,
    accessToken: string,
): Promise<Cart> {
    const response = await apiRequest<Cart>(
        `/cart/items/${encodeURIComponent(itemId)}`,
        {
            method: "DELETE",
            accessToken,
        },
    );

    return response.data;
}

export async function clearCart(accessToken: string): Promise<void> {
    await apiRequest<{ message: string }>("/cart", {
        method: "DELETE",
        accessToken,
    });
}
