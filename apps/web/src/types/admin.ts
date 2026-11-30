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
