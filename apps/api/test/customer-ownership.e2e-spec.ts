import { randomUUID } from 'node:crypto';
import { ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/database/prisma.service.js';

describe('Customer Ownership (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = randomUUID();
  const customerAEmail = `customer-a-${suffix}@example.com`;
  const customerBEmail = `customer-b-${suffix}@example.com`;
  const password = 'TestPassword@123';

  let customerAAccessToken: string;
  let customerBAccessToken: string;
  let customerBAddressId: string;
  let customerBId: string;
  let customerBProductId: string;
  let customerBVariantId: string;
  let customerBCartItemId: string;
  let customerBPendingOrderId: string;
  let customerBDeliveredOrderId: string;

  const addressData = {
    fullName: 'Customer B',
    phone: '+919876543210',
    addressLine1: '123 Test Street',
    addressLine2: null,
    city: 'Pune',
    state: 'Maharashtra',
    postalCode: '411001',
    country: 'India',
    isDefault: true,
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: {
          enableImplicitConversion: true,
        },
      }),
    );

    prisma = app.get(PrismaService);
    await app.init();

    // Register Customer A.
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Customer A',
        email: customerAEmail,
        password,
      })
      .expect(201);

    await prisma.user.update({
      where: { email: customerAEmail },
      data: { emailVerifiedAt: new Date() },
    });

    const customerALogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: customerAEmail, password })
      .expect(200);

    customerAAccessToken = customerALogin.body.accessToken;

    // Register Customer B.
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Customer B',
        email: customerBEmail,
        password,
      })
      .expect(201);

    const customerB = await prisma.user.update({
      where: { email: customerBEmail },
      data: { emailVerifiedAt: new Date() },
      select: { id: true },
    });

    customerBId = customerB.id;

    const customerBLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: customerBEmail, password })
      .expect(200);

    customerBAccessToken = customerBLogin.body.accessToken;

    // Create an address owned by Customer B.
    const address = await prisma.address.create({
      data: {
        ...addressData,
        userId: customerB.id,
      },
    });

    customerBAddressId = address.id;
    // Create an isolated active category.
    const category = await prisma.category.create({
      data: {
        name: `Ownership Category ${suffix}`,
        slug: `ownership-category-${suffix}`,
      },
    });

    // Create an active product owned by the test catalogue.
    const product = await prisma.product.create({
      data: {
        name: `Ownership Product ${suffix}`,
        slug: `ownership-product-${suffix}`,
        categoryId: category.id,
        status: 'ACTIVE',
      },
    });

    customerBProductId = product.id;

    // Create an active variant.
    const variant = await prisma.productVariant.create({
      data: {
        productId: product.id,
        sku: `OWNERSHIP-SKU-${suffix}`,
        name: 'Test Variant',
        price: '99.00',
        isActive: true,
      },
    });

    customerBVariantId = variant.id;

    // Create available inventory.
    await prisma.inventory.create({
      data: {
        variantId: variant.id,
        quantity: 10,
        reservedQuantity: 0,
        lowStockThreshold: 5,
      },
    });

    // Create Customer B cart and cart item.
    const cart = await prisma.cart.create({
      data: {
        userId: customerBId,
      },
    });

    const cartItem = await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        variantId: customerBVariantId,
        quantity: 2,
      },
    });

    customerBCartItemId = cartItem.id;

    // Create Customer B wishlist and wishlist item.
    const wishlist = await prisma.wishlist.create({
      data: {
        userId: customerBId,
      },
    });

    await prisma.wishlistItem.create({
      data: {
        wishlistId: wishlist.id,
        productId: customerBProductId,
      },
    });

    // Shared shipping snapshot for isolated test orders.
    const shippingSnapshot = {
      shippingName: 'Customer B',
      shippingPhone: '+919876543210',
      shippingAddress: '123 Test Street',
      shippingCity: 'Pune',
      shippingState: 'Maharashtra',
      shippingPostalCode: '411001',
      shippingCountry: 'India',
      subtotal: '99.00',
      discount: '0.00',
      shippingFee: '0.00',
      total: '99.00',
      currency: 'INR',
    };

    // Customer B pending order: used for cancellation isolation.
    const pendingOrder = await prisma.order.create({
      data: {
        orderNumber: `OWN-PENDING-${suffix}`,
        userId: customerBId,
        ...shippingSnapshot,
        status: 'PENDING',
        items: {
          create: [
            {
              variantId: customerBVariantId,
              productName: product.name,
              variantName: variant.name,
              sku: variant.sku,
              quantity: 1,
              unitPrice: '99.00',
              lineTotal: '99.00',
            },
          ],
        },
      },
    });

    customerBPendingOrderId = pendingOrder.id;

    // Customer B delivered order: used for return isolation.
    const deliveredOrder = await prisma.order.create({
      data: {
        orderNumber: `OWN-DELIVERED-${suffix}`,
        userId: customerBId,
        ...shippingSnapshot,
        status: 'DELIVERED',
        fulfillmentStatus: 'DELIVERED',
        items: {
          create: [
            {
              variantId: customerBVariantId,
              productName: product.name,
              variantName: variant.name,
              sku: variant.sku,
              quantity: 1,
              unitPrice: '99.00',
              lineTotal: '99.00',
            },
          ],
        },
      },
    });

    customerBDeliveredOrderId = deliveredOrder.id;
  });

  afterAll(async () => {
    if (prisma) {
      // Delete test orders before users and products.
      await prisma.order.deleteMany({
        where: {
          id: {
            in: [customerBPendingOrderId, customerBDeliveredOrderId].filter(
              Boolean,
            ),
          },
        },
      });

      // Delete isolated customers and their dependent records.
      await prisma.user.deleteMany({
        where: {
          email: {
            in: [customerAEmail, customerBEmail],
          },
        },
      });

      // Delete the isolated product after cart records are removed.
      if (customerBProductId) {
        await prisma.product.delete({
          where: { id: customerBProductId },
        });
      }

      await prisma.category.deleteMany({
        where: {
          slug: `ownership-category-${suffix}`,
        },
      });
    }

    if (app) {
      await app.close();
    }
  });

  it('should not expose Customer B addresses in Customer A address list', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/addresses')
      .set('Authorization', `Bearer ${customerAAccessToken}`)
      .expect(200);

    expect(response.body).toBeInstanceOf(Array);
    expect(response.body).toHaveLength(0);
  });

  it('should reject Customer A reading Customer B address', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/addresses/${customerBAddressId}`)
      .set('Authorization', `Bearer ${customerAAccessToken}`)
      .expect(404);
  });

  it('should reject Customer A updating Customer B address', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/addresses/${customerBAddressId}`)
      .set('Authorization', `Bearer ${customerAAccessToken}`)
      .send({ city: 'Unauthorized City' })
      .expect(404);

    const address = await prisma.address.findUnique({
      where: { id: customerBAddressId },
    });

    expect(address?.city).toBe('Pune');
  });

  it('should reject Customer A deleting Customer B address', async () => {
    await request(app.getHttpServer())
      .delete(`/api/v1/addresses/${customerBAddressId}`)
      .set('Authorization', `Bearer ${customerAAccessToken}`)
      .expect(404);

    const address = await prisma.address.findUnique({
      where: { id: customerBAddressId },
    });

    expect(address).not.toBeNull();
  });

  it('should reject Customer A changing Customer B default address', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/addresses/${customerBAddressId}/default`)
      .set('Authorization', `Bearer ${customerAAccessToken}`)
      .expect(404);

    const address = await prisma.address.findUnique({
      where: { id: customerBAddressId },
    });

    expect(address?.isDefault).toBe(true);
  });

  // Cart ownership tests

  it('should not expose Customer B cart items to Customer A', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/cart')
      .set('Authorization', `Bearer ${customerAAccessToken}`)
      .expect(200);

    expect(response.body.items).toBeInstanceOf(Array);
    expect(response.body.items).toHaveLength(0);
  });

  it('should reject Customer A updating Customer B cart item', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/cart/items/${customerBCartItemId}`)
      .set('Authorization', `Bearer ${customerAAccessToken}`)
      .send({ quantity: 5 })
      .expect(404);

    const item = await prisma.cartItem.findUnique({
      where: { id: customerBCartItemId },
    });

    expect(item?.quantity).toBe(2);
  });

  it('should reject Customer A deleting Customer B cart item', async () => {
    await request(app.getHttpServer())
      .delete(`/api/v1/cart/items/${customerBCartItemId}`)
      .set('Authorization', `Bearer ${customerAAccessToken}`)
      .expect(404);

    const item = await prisma.cartItem.findUnique({
      where: { id: customerBCartItemId },
    });

    expect(item).not.toBeNull();
  });

  // Wishlist ownership tests

  it('should not expose Customer B wishlist item to Customer A', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/wishlist/items/${customerBProductId}`)
      .set('Authorization', `Bearer ${customerAAccessToken}`)
      .expect(200);

    expect(response.body).toEqual({
      productId: customerBProductId,
      isWishlisted: false,
    });
  });

  it('should reject Customer A removing Customer B wishlist item', async () => {
    await request(app.getHttpServer())
      .delete(`/api/v1/wishlist/items/${customerBProductId}`)
      .set('Authorization', `Bearer ${customerAAccessToken}`)
      .expect(404);

    const item = await prisma.wishlistItem.findFirst({
      where: {
        productId: customerBProductId,
        wishlist: {
          userId: customerBId,
        },
      },
    });

    expect(item).not.toBeNull();
  });

  it('should allow Customer B to access their own wishlist item', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/wishlist/items/${customerBProductId}`)
      .set('Authorization', `Bearer ${customerBAccessToken}`)
      .expect(200);

    expect(response.body).toEqual({
      productId: customerBProductId,
      isWishlisted: true,
    });
  });

  // Order ownership tests

  it('should reject Customer A reading Customer B pending order', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/orders/${customerBPendingOrderId}`)
      .set('Authorization', `Bearer ${customerAAccessToken}`)
      .expect(404);
  });

  it('should reject Customer A cancelling Customer B order', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/orders/${customerBPendingOrderId}/cancel`)
      .set('Authorization', `Bearer ${customerAAccessToken}`)
      .expect(404);

    const order = await prisma.order.findUnique({
      where: { id: customerBPendingOrderId },
    });

    expect(order?.status).toBe('PENDING');
  });

  it('should reject Customer A requesting return for Customer B order', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/orders/${customerBDeliveredOrderId}/return-request`)
      .set('Authorization', `Bearer ${customerAAccessToken}`)
      .send({ reason: 'Unauthorized return request' })
      .expect(404);

    const order = await prisma.order.findUnique({
      where: { id: customerBDeliveredOrderId },
    });

    expect(order?.status).toBe('DELIVERED');
    expect(order?.fulfillmentStatus).toBe('DELIVERED');
  });

  it('should allow Customer B to access their own order', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/orders/${customerBPendingOrderId}`)
      .set('Authorization', `Bearer ${customerBAccessToken}`)
      .expect(200);

    expect(response.body.id).toBe(customerBPendingOrderId);
    expect(response.body.userId).toBe(customerBId);
  });
});
