export interface OrderItem {
    id: string;
    productName: string;
    variantName: string;
    sku: string;
    quantity: number;
    unitPrice: string | number;
    lineTotal: string | number;
}

export interface OrderSummary {
    id: string;
    orderNumber: string;
    status: string;
    fulfillmentStatus: string;
    subtotal: string | number;
    discount: string | number;
    shippingFee: string | number;
    total: string | number;
    currency: string;
    createdAt: string;
    updatedAt: string;
    items: OrderItem[];
}

export interface UserOrdersResponse {
    data: OrderSummary[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}
