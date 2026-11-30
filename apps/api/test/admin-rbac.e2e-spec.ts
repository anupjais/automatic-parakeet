import { randomUUID } from 'node:crypto';
import { ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { UserRole } from '../src/generated/prisma/enums.js';

describe('Admin RBAC (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = randomUUID();
  const customerEmail = `customer-${suffix}@example.com`;
  const adminEmail = `admin-${suffix}@example.com`;
  const password = 'TestPassword@123';

  let customerAccessToken: string;
  let adminAccessToken: string;
  let testCategoryId: string;
  let testProductId: string;
  let testVariantId: string;
  let testImageId: string;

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

    // Register CUSTOMER.
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'RBAC Customer',
        email: customerEmail,
        password,
      })
      .expect(201);
    await prisma.user.update({
      where: { email: customerEmail },
      data: {
        emailVerifiedAt: new Date(),
      },
    });

    // Login CUSTOMER.
    const customerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: customerEmail, password })
      .expect(200);

    customerAccessToken = customerLogin.body.accessToken;

    // Register a separate account for ADMIN.
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'RBAC Admin',
        email: adminEmail,
        password,
      })
      .expect(201);

    // Promote the isolated test account to ADMIN.
    await prisma.user.update({
      where: { email: adminEmail },
      data: { role: UserRole.ADMIN, emailVerifiedAt: new Date() },
    });

    // Login after promotion to obtain an ADMIN token.
    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: adminEmail, password })
      .expect(200);

    adminAccessToken = adminLogin.body.accessToken;

    // Create an isolated test category.
    const category = await prisma.category.create({
      data: {
        name: `E2E Category ${suffix}`,
        slug: `e2e-category-${suffix}`,
      },
    });

    testCategoryId = category.id;

    // Create an isolated test product.
    const product = await prisma.product.create({
      data: {
        name: `E2E Product ${suffix}`,
        slug: `e2e-product-${suffix}`,
        categoryId: testCategoryId,
      },
    });

    testProductId = product.id;
  });

  afterAll(async () => {
    if (prisma && testProductId) {
      await prisma.product.delete({
        where: { id: testProductId },
      });
    }

    if (prisma && testCategoryId) {
      await prisma.category.delete({
        where: { id: testCategoryId },
      });
    }

    if (prisma) {
      await prisma.user.deleteMany({
        where: {
          email: {
            in: [customerEmail, adminEmail],
          },
        },
      });
    }

    if (app) {
      await app.close();
    }
  });

  it('should reject requests without an access token', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard')
      .expect(401);
  });

  it('should reject CUSTOMER access to the admin dashboard', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${customerAccessToken}`)
      .expect(403);
  });

  it('should allow ADMIN access to the admin dashboard', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200);

    expect(response.body.overview).toBeDefined();
    expect(response.body.overview.totalOrders).toEqual(expect.any(Number));
    expect(response.body.overview.totalCustomers).toEqual(expect.any(Number));
    expect(response.body.overview.totalProducts).toEqual(expect.any(Number));

    expect(response.body.orders).toBeDefined();
    expect(response.body.inventory).toBeDefined();
    expect(response.body.recentOrders).toBeInstanceOf(Array);
    expect(response.body.generatedAt).toBeDefined();
  });

  it('should reject unauthenticated access to admin products', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/products/admin')
      .expect(401);
  });

  it('should reject CUSTOMER access to admin products', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/products/admin')
      .set('Authorization', `Bearer ${customerAccessToken}`)
      .expect(403);
  });

  it('should allow ADMIN access to admin products', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/products/admin')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200);
  });

  it('should reject unauthenticated access to admin categories', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/categories/admin')
      .expect(401);
  });

  it('should reject CUSTOMER access to admin categories', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/categories/admin')
      .set('Authorization', `Bearer ${customerAccessToken}`)
      .expect(403);
  });

  it('should allow ADMIN access to admin categories', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/categories/admin')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200);
  });

  it('should reject unauthenticated variant creation', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/products/${testProductId}/variants`)
      .send({
        sku: `E2E-SKU-${suffix}`,
        name: 'E2E Variant',
        price: '99.00',
      })
      .expect(401);
  });

  it('should reject CUSTOMER variant creation', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/products/${testProductId}/variants`)
      .set('Authorization', `Bearer ${customerAccessToken}`)
      .send({
        sku: `E2E-SKU-${suffix}`,
        name: 'E2E Variant',
        price: '99.00',
      })
      .expect(403);
  });

  it('should allow ADMIN to create a product variant', async () => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/products/${testProductId}/variants`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        sku: `E2E-SKU-${suffix}`,
        name: 'E2E Variant',
        price: '99.00',
        inventory: {
          quantity: 10,
          lowStockThreshold: 5,
        },
      })
      .expect(201);

    expect(response.body.id).toBeDefined();
    expect(response.body.sku).toBe(`E2E-SKU-${suffix}`);
    expect(response.body.inventory.quantity).toBe(10);

    testVariantId = response.body.id;
  });

  it('should allow ADMIN to update a product variant', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/products/${testProductId}/variants/${testVariantId}`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        name: 'Updated E2E Variant',
      })
      .expect(200);

    expect(response.body.id).toBe(testVariantId);
    expect(response.body.name).toBe('Updated E2E Variant');
  });

  it('should allow ADMIN to deactivate a product variant', async () => {
    const response = await request(app.getHttpServer())
      .patch(
        `/api/v1/products/${testProductId}/variants/${testVariantId}/status`,
      )
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ isActive: false })
      .expect(200);

    expect(response.body.id).toBe(testVariantId);
    expect(response.body.isActive).toBe(false);
  });

  it('should allow ADMIN to create a product image', async () => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/products/${testProductId}/images`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        imageUrl: 'https://cdn.example.com/e2e/product.jpg',
        altText: 'E2E product image',
        sortOrder: 0,
        isPrimary: true,
      })
      .expect(201);

    expect(response.body.id).toBeDefined();
    expect(response.body.productId).toBe(testProductId);
    expect(response.body.isPrimary).toBe(true);

    testImageId = response.body.id;
  });

  it('should allow ADMIN to update a product image', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/products/${testProductId}/images/${testImageId}`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        altText: 'Updated E2E product image',
        isPrimary: true,
      })
      .expect(200);

    expect(response.body.id).toBe(testImageId);
    expect(response.body.altText).toBe('Updated E2E product image');
    expect(response.body.isPrimary).toBe(true);
  });

  it('should allow ADMIN to delete a product image', async () => {
    await request(app.getHttpServer())
      .delete(`/api/v1/products/${testProductId}/images/${testImageId}`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200);

    const deletedImage = await prisma.productImage.findUnique({
      where: { id: testImageId },
    });

    expect(deletedImage).toBeNull();
  });

  it('should allow ADMIN to restore a soft-deleted product', async () => {
    await prisma.product.update({
      where: { id: testProductId },
      data: { deletedAt: new Date() },
    });

    const response = await request(app.getHttpServer())
      .patch(`/api/v1/products/${testProductId}/restore`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(200);

    expect(response.body.id).toBe(testProductId);
    expect(response.body.deletedAt).toBeNull();
  });
});
