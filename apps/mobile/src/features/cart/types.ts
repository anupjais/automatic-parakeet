import type { Product, ProductVariant } from "@/features/products/types";

export interface CartItemVariant extends ProductVariant {
    product: Product;
}

export interface CartItem {
    id: string;
    cartId: string;
    variantId: string;
    quantity: number;
    createdAt: string;
    updatedAt: string;
    variant: CartItemVariant;
}

export interface Cart {
    id: string;
    userId: string;
    items: CartItem[];
    createdAt: string;
    updatedAt: string;
}

export interface AddToCartRequest {
    variantId: string;
    quantity: number;
}

export interface UpdateCartItemRequest {
    quantity: number;
}
