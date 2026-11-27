import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView } from 'react-native';

import { useAuthStore } from '@/features/auth';
import { useTranslation } from '@/shared/i18n';
import { Button, Screen, Text } from '@/shared/ui';

import { ChoiceChips, type Choice } from '../components/ChoiceChips';
import { FormField } from '../components/FormField';
import {
  EMPTY_PRODUCT_FORM,
  parseProductForm,
  UNITS,
  type ProductForm,
  type ProductFormErrors,
  type ProductFormField,
  type Unit,
} from '../model/product';
import { BARCODE_TAKEN, NOT_SIGNED_IN, useProductStore } from '../store/productStore';

// FR-12: the Owner adds a product. Name and selling price are required.
export function AddProductScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const shopId = useAuthStore((state) => state.shopId);
  const { categories, fetchCategories, createProduct, saving, saveError, barcodeTakenBy, clearSaveError } =
    useProductStore();

  const [form, setForm] = useState<ProductForm>(EMPTY_PRODUCT_FORM);
  const [errors, setErrors] = useState<ProductFormErrors>({});

  useEffect(() => {
    clearSaveError();
    void fetchCategories(shopId);
  }, [clearSaveError, fetchCategories, shopId]);

  const unitChoices = useMemo<Choice<Unit>[]>(
    () => UNITS.map((unit) => ({ value: unit, label: t(`products.units.${unit}`) })),
    [t],
  );
  const categoryChoices = useMemo<Choice<string | null>[]>(
    () => [
      { value: null, label: t('products.form.noCategory') },
      ...categories.map((category) => ({ value: category.id, label: category.name })),
    ],
    [categories, t],
  );

  function update<K extends ProductFormField>(field: K, value: ProductForm[K]) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    if (field === 'barcode' && saveError === BARCODE_TAKEN) clearSaveError();
  }

  async function save() {
    if (!shopId) return;
    const parsed = parseProductForm(shopId, form);
    if (parsed.errors !== null) {
      setErrors(parsed.errors);
      return;
    }
    if (await createProduct(shopId, parsed.data)) router.back();
  }

  const barcodeError =
    saveError === BARCODE_TAKEN
      ? barcodeTakenBy !== null
        ? t('products.form.barcodeTaken', { name: barcodeTakenBy })
        : t('products.form.barcodeTakenUnknown')
      : undefined;
  const otherError =
    !shopId || saveError === NOT_SIGNED_IN
      ? t('common.notSignedIn')
      : saveError !== null && saveError !== BARCODE_TAKEN
        ? t('products.form.saveFailed')
        : null;

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="pb-8">
        <Text variant="heading" className="py-4">
          {t('products.form.title')}
        </Text>

        <FormField
          label={t('products.form.name')}
          value={form.name}
          onChange={(text) => update('name', text)}
          autoCapitalize="sentences"
          maxLength={120}
          error={errors.name ? t('products.form.nameRequired') : undefined}
        />
        <FormField
          label={t('products.form.sellingPrice')}
          value={form.selling_price}
          onChange={(text) => update('selling_price', text)}
          keyboardType="decimal-pad"
          error={errors.selling_price ? t('products.form.priceInvalid') : undefined}
        />
        <FormField
          label={t('products.form.costPrice')}
          value={form.cost_price}
          onChange={(text) => update('cost_price', text)}
          keyboardType="decimal-pad"
          hint={t('products.form.costHint')}
          error={errors.cost_price ? t('products.form.costInvalid') : undefined}
        />
        <ChoiceChips
          label={t('products.form.unit')}
          choices={unitChoices}
          selected={form.unit}
          onSelect={(unit) => update('unit', unit)}
        />
        <FormField
          label={t('products.form.barcode')}
          value={form.barcode}
          onChange={(text) => update('barcode', text)}
          autoCapitalize="none"
          hint={t('products.form.optional')}
          error={barcodeError}
        />
        {categories.length > 0 ? (
          <ChoiceChips
            label={t('products.form.category')}
            choices={categoryChoices}
            selected={form.category_id}
            onSelect={(categoryId) => update('category_id', categoryId)}
          />
        ) : null}
        <FormField
          label={t('products.form.reorderLevel')}
          value={form.reorder_level}
          onChange={(text) => update('reorder_level', text)}
          keyboardType="decimal-pad"
          hint={t('products.form.reorderHint')}
          error={errors.reorder_level ? t('products.form.reorderInvalid') : undefined}
        />

        {otherError !== null ? (
          <Text variant="body" className="mb-4 text-danger">
            {otherError}
          </Text>
        ) : null}

        <Button label={t('products.form.save')} onPress={() => void save()} loading={saving} disabled={!shopId} />
        <Button
          label={t('products.form.cancel')}
          variant="secondary"
          className="mt-2"
          onPress={() => router.back()}
          disabled={saving}
        />
      </ScrollView>
    </Screen>
  );
}
