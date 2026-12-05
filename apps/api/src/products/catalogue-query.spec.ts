import { describe, it, expect } from 'vitest';

import { buildCatalogueQuery } from './catalogue-query.js';
import { ProductQueryDto } from './dto/product-query.dto.js';

describe('buildCatalogueQuery', () => {
  const createQuery = (
    overrides: Partial<ProductQueryDto> = {},
  ): ProductQueryDto =>
    ({
      page: 1,
      limit: 12,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      ...overrides,
    }) as ProductQueryDto;

  it('should build the default catalogue query', () => {
    const query = buildCatalogueQuery(createQuery());

    expect(query.sql).toContain('WITH eligible_variants AS');
    expect(query.sql).toContain('counted_catalogue');
    expect(query.sql).toContain('COUNT(*) OVER()');
    expect(query.sql).toContain('LIMIT');
    expect(query.sql).toContain('OFFSET');
    expect(query.values).toContain(12);
    expect(query.values).toContain(0);
  });

  it('should apply search conditions safely', () => {
    const query = buildCatalogueQuery(createQuery({ search: 'premium shirt' }));

    expect(query.sql).toContain('ILIKE');
    expect(query.sql).toContain('p.name');
    expect(query.sql).toContain('p.slug');
    expect(query.sql).toContain('p.description');
    expect(query.values).toContain('%premium shirt%');
  });

  it('should apply category filtering', () => {
    const categoryId = '123e4567-e89b-12d3-a456-426614174000';

    const query = buildCatalogueQuery(createQuery({ categoryId }));

    expect(query.sql).toContain('p.category_id');
    expect(query.values).toContain(categoryId);
  });

  it('should apply minimum and maximum price filters', () => {
    const query = buildCatalogueQuery(
      createQuery({
        minPrice: 500,
        maxPrice: 2000,
      }),
    );

    expect(query.sql).toContain('pv.price >=');
    expect(query.sql).toContain('pv.price <=');
    expect(query.values).toContain(500);
    expect(query.values).toContain(2000);
  });

  it('should filter products with available stock', () => {
    const query = buildCatalogueQuery(createQuery({ inStock: true }));

    expect(query.sql).toContain('i.id IS NOT NULL');
    expect(query.sql).toContain('(i.quantity - i.reserved_quantity) > 0');
  });

  it('should treat missing inventory as out of stock', () => {
    const query = buildCatalogueQuery(createQuery({ inStock: false }));

    expect(query.sql).toContain('i.id IS NULL');
    expect(query.sql).toContain('(i.quantity - i.reserved_quantity) <= 0');
  });

  it('should parameterize search input against SQL injection', () => {
    const maliciousSearch = "' OR 1=1 --";

    const query = buildCatalogueQuery(createQuery({ search: maliciousSearch }));

    expect(query.sql).not.toContain(maliciousSearch);
    expect(query.values).toContain(`%${maliciousSearch}%`);
  });

  it('should apply price sorting in ascending order', () => {
    const query = buildCatalogueQuery(
      createQuery({
        sortBy: 'price',
        sortOrder: 'asc',
      }),
    );

    expect(query.sql).toContain('ORDER BY counted_catalogue.min_price ASC');
  });

  it('should apply name sorting in descending order', () => {
    const query = buildCatalogueQuery(
      createQuery({
        sortBy: 'name',
        sortOrder: 'desc',
      }),
    );

    expect(query.sql).toContain('ORDER BY counted_catalogue.name DESC');
  });

  it('should calculate the correct pagination offset', () => {
    const query = buildCatalogueQuery(
      createQuery({
        page: 3,
        limit: 20,
      }),
    );

    expect(query.values).toContain(40);
    expect(query.values).toContain(20);
  });
});
