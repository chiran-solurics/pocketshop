import { parseCategories } from './category';

const dairy = { id: 'ca000000-0000-0000-0000-000000000001', shop_id: '5b000000-0000-0000-0000-000000000001', name: 'Dairy' };

describe('parseCategories', () => {
  it('keeps valid rows and skips bad ones', () => {
    const { categories, skipped } = parseCategories([dairy, { ...dairy, id: 'not-an-id' }]);
    expect(categories).toEqual([dairy]);
    expect(skipped).toBe(1);
  });
});
