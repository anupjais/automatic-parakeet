export interface ProductCategory {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    parentId: string | null;
    sortOrder: number;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface ProductImage {
    id: string;
    productId: string;
    imageUrl: string;
    publicId: string | null;
    altText: string | null;
    sortOrder: number;
    isPrimary: boolean;
    createdAt: string;
}

export interface ProductInventory {
    id: string;
    variantId: string;
    quantity: number;
    reservedQuantity: number;
    lowStockThreshold: number;
    createdAt: string;
    updatedAt: string;
}

export interface ProductVariant {
    id: string;
    productId: string;
    sku: string;
    name: string;
    price: string | number;
    compareAtPrice: string | number | null;
    attributes: Record<string, unknown>;
    isActive: boolean;
    inventory: ProductInventory | null;
    createdAt: string;
    updatedAt: string;
}

export interface Product {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    status: string;
    categoryId: string;
    category: ProductCategory;
    images: ProductImage[];
    variants: ProductVariant[];
    ratingSummary: {
        average: number | null;
        count: number;
    };
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
}

export interface ProductListResponse {
    items: Product[];
    meta: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    };
}
