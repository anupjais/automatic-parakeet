export type OrderStatus =
    | "PENDING"
    | "CONFIRMED"
    | "PROCESSING"
    | "SHIPPED"
    | "DELIVERED"
    | "CANCELLED"
    | "REFUNDED";

export type FulfillmentStatus =
    | "UNFULFILLED"
    | "PROCESSING"
    | "SHIPPED"
    | "DELIVERED"
    | "RETURN_REQUESTED"
    | "RETURNED";

export type InventoryStockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

export type InventoryAdjustmentType = "ADD" | "REMOVE";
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

export interface AdminOrder {
    id: string;
    orderNumber: string;
    userId: string;
    status: OrderStatus;
    fulfillmentStatus: FulfillmentStatus;
    subtotal: string;
    discount: string;
    shippingFee: string;
    total: string;
    currency: string;
    shippingName: string;
    shippingPhone: string;
    shippingAddress: string;
    shippingCity: string;
    shippingState: string;
    shippingPostalCode: string;
    shippingCountry: string;
    trackingNumber: string | null;
    carrier: string | null;
    trackingUrl: string | null;
    estimatedDeliveryAt: string | null;
    shippedAt: string | null;
    deliveredAt: string | null;
    notes: string | null;
    createdAt: string;
    updatedAt: string;

    user: {
        id: string;
        name: string;
        email: string;
    };

    items: {
        id: string;
        variantId: string;
        productName: string;
        variantName: string;
        sku: string;
        quantity: number;
        unitPrice: string;
        lineTotal: string;
    }[];
}

export interface AdminOrdersResponse {
    data: AdminOrder[];
    pagination: AdminPaginationMeta;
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

export interface AdminInventoryItem {
    id: string;
    variantId: string;
    quantity: number;
    reservedQuantity: number;
    lowStockThreshold: number;
    availableQuantity: number;
    status: InventoryStockStatus;
    updatedAt: string;
    variant: {
        id: string;
        sku: string;
        name: string;
        price: string;
        isActive: boolean;
        product: {
            id: string;
            name: string;
            slug: string;
            status: ProductStatus;
        };
    };
}
export interface AdminInventorySummary {
    totalVariants: number;
    totalPhysicalStock: number;
    totalReservedStock: number;
    totalAvailableStock: number;
    lowStockVariants: number;
    outOfStockVariants: number;
}

export interface AdminInventoryResponse {
    data: AdminInventoryItem[];
    pagination: AdminPaginationMeta;
}

export interface AdjustInventoryPayload {
    type: InventoryAdjustmentType;
    quantity: number;
    reason: string;
}

export type CustomerStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";

export interface AdminCustomer {
    id: string;
    name: string;
    email: string;
    role: "CUSTOMER";
    status: CustomerStatus;
    emailVerifiedAt: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface AdminCustomersResponse {
    data: AdminCustomer[];
    pagination: AdminPaginationMeta;
}

export interface UpdateCustomerStatusPayload {
    status: CustomerStatus;
}

export type CouponType = "PERCENTAGE" | "FIXED";

export interface AdminCoupon {
    id: string;
    code: string;
    type: CouponType;
    value: string;
    minimumOrderAmount: string | null;
    maximumDiscount: string | null;
    usageLimit: number | null;
    usageCount: number;
    startsAt: string | null;
    expiresAt: string | null;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface AdminCouponsResponse {
    data: AdminCoupon[];
    pagination: AdminPaginationMeta;
}

export interface CreateCouponPayload {
    code: string;
    type: CouponType;
    value: number;
    minimumOrderAmount?: number;
    maximumDiscount?: number;
    usageLimit?: number;
    startsAt?: string;
    expiresAt?: string;
}

export type UpdateCouponPayload = Partial<Omit<CreateCouponPayload, "code">>;

export interface UpdateCouponStatusPayload {
    isActive: boolean;
}

export type ReviewStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface AdminReview {
    id: string;
    userId: string;
    productId: string;
    rating: number;
    title: string | null;
    comment: string | null;
    status: ReviewStatus;
    isVerifiedPurchase: boolean;
    createdAt: string;
    updatedAt: string;

    user: {
        id: string;
        name: string;
        email: string;
    };

    product: {
        id: string;
        name: string;
        slug: string;
    };
}

export type AdminReviewsResponse = AdminPaginatedResponse<AdminReview>;

export interface UpdateReviewStatusPayload {
    status: ReviewStatus;
}
