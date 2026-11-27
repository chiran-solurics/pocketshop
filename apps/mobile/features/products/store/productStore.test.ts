import * as productApi from '../api/productApi';
import type { NewProduct } from '../model/product';
import { BARCODE_TAKEN, NOT_SIGNED_IN, useProductStore } from './productStore';

jest.mock('../api/productApi', () => ({
  BARCODE_TAKEN: 'barcode_taken',
  list: jest.fn(),
  findNameByBarcode: jest.fn(),
  create: jest.fn(),
}));
jest.mock('../api/categoryApi', () => ({ list: jest.fn() }));

const api = jest.mocked(productApi);

const SHOP = '5b000000-0000-0000-0000-000000000001';
const draft: NewProduct = {
  shop_id: SHOP,
  name: 'Sunlight soap',
  selling_price: 150,
  unit: 'piece',
  barcode: '4790000000011',
  category_id: null,
  cost_price: null,
  reorder_level: null,
};

beforeEach(() => {
  jest.clearAllMocks();
  useProductStore.setState({
    products: [],
    loading: false,
    error: null,
    saving: false,
    saveError: null,
    barcodeTakenBy: null,
  });
  api.list.mockResolvedValue({ data: [], error: null });
});

describe('FR-12: createProduct', () => {
  it('needs a shop and never calls the api without one', async () => {
    await expect(useProductStore.getState().createProduct(null, draft)).resolves.toBe(false);
    expect(useProductStore.getState().saveError).toBe(NOT_SIGNED_IN);
    expect(api.findNameByBarcode).not.toHaveBeenCalled();
    expect(api.create).not.toHaveBeenCalled();
  });

  it('stops before saving when the barcode is already used, naming that product', async () => {
    api.findNameByBarcode.mockResolvedValue({ data: 'Anchor 400g', error: null });

    await expect(useProductStore.getState().createProduct(SHOP, draft)).resolves.toBe(false);

    const state = useProductStore.getState();
    expect(state.saveError).toBe(BARCODE_TAKEN);
    expect(state.barcodeTakenBy).toBe('Anchor 400g');
    expect(state.saving).toBe(false);
    expect(api.create).not.toHaveBeenCalled();
  });

  it('looks the name up again when another phone took the barcode first', async () => {
    api.findNameByBarcode
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: 'Lux soap', error: null });
    api.create.mockResolvedValue({ data: null, error: BARCODE_TAKEN });

    await expect(useProductStore.getState().createProduct(SHOP, draft)).resolves.toBe(false);

    expect(api.create).toHaveBeenCalledWith(SHOP, draft);
    expect(api.findNameByBarcode).toHaveBeenCalledTimes(2);
    expect(useProductStore.getState().barcodeTakenBy).toBe('Lux soap');
  });

  it('returns true and refetches the products on success', async () => {
    api.findNameByBarcode.mockResolvedValue({ data: null, error: null });
    api.create.mockResolvedValue({ data: { id: 'aaaaaaaa-0000-0000-0000-000000000001' }, error: null });

    await expect(useProductStore.getState().createProduct(SHOP, draft)).resolves.toBe(true);

    const state = useProductStore.getState();
    expect(state.saving).toBe(false);
    expect(state.saveError).toBeNull();
    expect(api.create).toHaveBeenCalledWith(SHOP, draft);
    expect(api.list).toHaveBeenCalledWith(SHOP);
  });
});
