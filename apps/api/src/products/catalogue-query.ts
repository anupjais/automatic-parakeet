export interface CatalogueRow {
  id: string;
  name: string;
  created_at: Date;
  min_price: Prisma.Decimal;
  variant_ids: string[];
  total: bigint;
}

import { Prisma } from '../generated/prisma/client.js';
import { ProductQueryDto } from './dto/product-query.dto.js';

export function buildCatalogueQuery(query: ProductQueryDto): Prisma.Sql {
  const {
    search,
    categoryId,
    minPrice,
    maxPrice,
    inStock,
    page,
    limit,
    sortBy,
    sortOrder,
  } = query;

  const productConditions: Prisma.Sql[] = [
    Prisma.sql`p.status = 'ACTIVE'`,
    Prisma.sql`p.deleted_at IS NULL`,
    Prisma.sql`c.is_active = TRUE`,
  ];

  const variantConditions: Prisma.Sql[] = [Prisma.sql`pv.is_active = TRUE`];

  if (search) {
    const escapedSearch = search.replace(/[\\%_]/g, '\\$&');
    const searchPattern = `%${escapedSearch}%`;

    productConditions.push(Prisma.sql`(
      p.name ILIKE ${searchPattern} ESCAPE '\\'
      OR p.slug ILIKE ${searchPattern} ESCAPE '\\'
      OR p.description ILIKE ${searchPattern} ESCAPE '\\'
    )`);
  }

  if (categoryId) {
    productConditions.push(Prisma.sql`p.category_id = ${categoryId}::uuid`);
  }

  if (minPrice !== undefined) {
    variantConditions.push(Prisma.sql`pv.price >= ${minPrice}`);
  }

  if (maxPrice !== undefined) {
    variantConditions.push(Prisma.sql`pv.price <= ${maxPrice}`);
  }

  if (inStock === true) {
    variantConditions.push(
      Prisma.sql`i.id IS NOT NULL
        AND (i.quantity - i.reserved_quantity) > 0`,
    );
  }

  if (inStock === false) {
    variantConditions.push(
      Prisma.sql`(
        i.id IS NULL
        OR (i.quantity - i.reserved_quantity) <= 0
      )`,
    );
  }

  const orderColumn = {
    createdAt: Prisma.sql`counted_catalogue.created_at`,
    price: Prisma.sql`counted_catalogue.min_price`,
    name: Prisma.sql`counted_catalogue.name`,
  }[sortBy];

  const orderDirection =
    sortOrder === 'asc' ? Prisma.sql`ASC` : Prisma.sql`DESC`;

  const offset = (page - 1) * limit;

  return Prisma.sql`
    WITH eligible_variants AS (
      SELECT
        pv.id,
        pv.product_id,
        pv.price
      FROM product_variants pv
      LEFT JOIN inventory i
        ON i.variant_id = pv.id
      WHERE ${Prisma.join(variantConditions, ' AND ')}
    ),
    catalogue AS (
      SELECT
        p.id,
        p.name,
        p.created_at,
        MIN(ev.price) AS min_price,
        ARRAY_AGG(
          ev.id ORDER BY ev.price ASC, ev.id ASC
        ) AS variant_ids
      FROM products p
      INNER JOIN categories c
        ON c.id = p.category_id
      INNER JOIN eligible_variants ev
        ON ev.product_id = p.id
      WHERE ${Prisma.join(productConditions, ' AND ')}
      GROUP BY p.id, p.name, p.created_at
    ),
    counted_catalogue AS (
      SELECT
        catalogue.*,
        COUNT(*) OVER() AS total
      FROM catalogue
    )
    SELECT *
    FROM counted_catalogue
    ORDER BY ${orderColumn} ${orderDirection}, id ASC
    LIMIT ${limit}
    OFFSET ${offset}
  `;
}
