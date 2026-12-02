export type OrderStatus =
    | "PENDING"
    | "CONFIRMED"
    | "PROCESSING"
    | "SHIPPED"
    | "DELIVERED"
    | "CANCELLED"
    | "REFUNDED";

export interface AdminDashboardResponse {
    overview: {
        totalOrders: number;
        totalCustomers: number;
        totalProducts: number;
        eligibleOrderValueByCurrency: {
            currency: string;
            amount: string;
        }[];
    };

    orders: Record<OrderStatus, number>;

    inventory: {
        totalVariants: number;
        lowStockVariants: number;
        outOfStockVariants: number;
    };

    recentOrders: {
        id: string;
        orderNumber: string;
        status: OrderStatus;
        total: string;
        currency: string;
        createdAt: string;
        user: {
            name: string;
            email: string;
        };
    }[];

    generatedAt: string;
}

export type ProductStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";

export interface AdminPaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

export interface AdminProduct {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    status: ProductStatus;
    categoryId: string;
    deletedAt: string | null;
    createdAt: string;
    updatedAt: string;
    category: {
        id: string;
        name: string;
        slug: string;
    };
    _count: {
        variants: number;
        images: number;
    };
    images: AdminProductImage[];
}

export interface AdminInventory {
    id: string;
    variantId: string;
    quantity: number;
    reservedQuantity: number;
    lowStockThreshold: number;
    createdAt: string;
    updatedAt: string;
}

export interface AdminProductVariant {
    id: string;
    productId: string;
    sku: string;
    name: string;
    price: string;
    compareAtPrice: string | null;
    attributes: Record<string, unknown>;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
    inventory: AdminInventory | null;
}

export interface CreateProductVariantPayload {
    sku: string;
    name: string;
    price: string;
    compareAtPrice?: string;
    attributes?: Record<string, unknown>;
    inventory?: {
        quantity: number;
        lowStockThreshold?: number;
    };
}

export type UpdateProductVariantPayload = Partial<
    Omit<CreateProductVariantPayload, "inventory">
>;

export interface UpdateProductVariantStatusPayload {
    isActive: boolean;
}

export interface AdminCategory {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    parentId: string | null;
    sortOrder: number;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
    parent: {
        id: string;
        name: string;
        slug: string;
    } | null;
    _count: {
        products: number;
        children: number;
    };
}

export interface AdminPaginatedResponse<T> {
    items: T[];
    meta: AdminPaginationMeta;
}

export type AdminProductsResponse = AdminPaginatedResponse<AdminProduct>;

export type AdminCategoriesResponse = AdminPaginatedResponse<AdminCategory>;

export interface AdminProductImage {
    id: string;
    productId: string;
    imageUrl: string;
    altText: string | null;
    sortOrder: number;
    isPrimary: boolean;
    createdAt: string;
    updatedAt: string;
}
