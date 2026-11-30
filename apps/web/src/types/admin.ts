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
