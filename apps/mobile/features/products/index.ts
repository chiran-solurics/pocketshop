export {
  allowsDecimals,
  DECIMAL_UNITS,
  isLowStock,
  NewProductSchema,
  ProductSchema,
  type NewProduct,
  type Product,
} from './model/product';
// Kept so existing imports work; new code imports these from @/shared/types.
export { UNITS, type Unit } from '@/shared/types';
export { CategorySchema, type Category } from './model/category';
export { AddProductScreen } from './screens/AddProductScreen';
export { ProductsListScreen } from './screens/ProductsListScreen';
export { useProductStore } from './store/productStore';
