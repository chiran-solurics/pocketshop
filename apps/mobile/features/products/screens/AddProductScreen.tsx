import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView } from 'react-native';

import { useAuthStore } from '@/features/auth';
import { useTranslation } from '@/shared/i18n';
import { newId } from '@/shared/lib/ids';
import { UNITS, type Unit } from '@/shared/types';
import { Button, Screen, Text } from '@/shared/ui';

import { ChoiceChips, type Choice } from '../components/ChoiceChips';
import { FormField } from '../components/FormField';
import { EMPTY_PRODUCT_FORM, parseProductForm, type ProductForm, type ProductFormField } from '../model/product';
import { BARCODE_TAKEN, NOT_OWNER, NOT_SIGNED_IN, useProductStore } from '../store/productStore';

// FR-12: the Owner adds a product. Name and selling price are required.
// React Hook Form holds the typed text; parseProductForm (Zod) decides what is valid.
export function AddProductScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const shopId = useAuthStore((state) => state.shopId);
  const { categories, fetchCategories, createProduct, saving, saveError, barcodeTakenBy, clearSaveError } =
    useProductStore();

  // One id per form: saving again after a lost reply returns the same product, not a duplicate.
  const [productId] = useState(newId);

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<ProductForm>({ defaultValues: EMPTY_PRODUCT_FORM });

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

  const save = handleSubmit(async (form) => {
    if (!shopId) return;
    const parsed = parseProductForm(shopId, form);
    if (parsed.errors !== null) {
      for (const field of Object.keys(parsed.errors) as ProductFormField[]) setError(field, { type: 'invalid' });
      return;
    }
    if (await createProduct(shopId, productId, parsed.data)) router.back();
  });

  // Editing a field clears its error until the next save.
  function changeHandler<T>(name: ProductFormField, onChange: (value: T) => void) {
    return (value: T) => {
      onChange(value);
      clearErrors(name);
    };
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
      : saveError === NOT_OWNER
        ? t('products.form.ownerOnly')
        : saveError !== null && saveError !== BARCODE_TAKEN
          ? t('products.form.saveFailed')
          : null;
  // handleSubmit does not block a second tap while the first save is still running.
  const busy = saving || isSubmitting;

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="pb-8">
        <Text variant="heading" className="py-4">
          {t('products.form.title')}
        </Text>

        <Controller
          control={control}
          name="name"
          render={({ field }) => (
            <FormField
              label={t('products.form.name')}
              value={field.value}
              onChange={changeHandler('name', field.onChange)}
              autoCapitalize="sentences"
              maxLength={120}
              error={errors.name ? t('products.form.nameRequired') : undefined}
            />
          )}
        />
        <Controller
          control={control}
          name="selling_price"
          render={({ field }) => (
            <FormField
              label={t('products.form.sellingPrice')}
              value={field.value}
              onChange={changeHandler('selling_price', field.onChange)}
              keyboardType="decimal-pad"
              error={errors.selling_price ? t('products.form.priceInvalid') : undefined}
            />
          )}
        />
        <Controller
          control={control}
          name="cost_price"
          render={({ field }) => (
            <FormField
              label={t('products.form.costPrice')}
              value={field.value}
              onChange={changeHandler('cost_price', field.onChange)}
              keyboardType="decimal-pad"
              hint={t('products.form.costHint')}
              error={errors.cost_price ? t('products.form.costInvalid') : undefined}
            />
          )}
        />
        <Controller
          control={control}
          name="unit"
          render={({ field }) => (
            <ChoiceChips
              label={t('products.form.unit')}
              choices={unitChoices}
              selected={field.value}
              onSelect={(unit) => {
                field.onChange(unit);
                // A whole-number rule depends on the unit, so re-check on the next save.
                clearErrors('reorder_level');
              }}
            />
          )}
        />
        <Controller
          control={control}
          name="barcode"
          render={({ field }) => (
            <FormField
              label={t('products.form.barcode')}
              value={field.value}
              onChange={(text) => {
                field.onChange(text);
                clearSaveError();
              }}
              autoCapitalize="none"
              hint={t('products.form.optional')}
              error={barcodeError}
            />
          )}
        />
        {categories.length > 0 ? (
          <Controller
            control={control}
            name="category_id"
            render={({ field }) => (
              <ChoiceChips
                label={t('products.form.category')}
                choices={categoryChoices}
                selected={field.value}
                onSelect={field.onChange}
              />
            )}
          />
        ) : null}
        <Controller
          control={control}
          name="reorder_level"
          render={({ field }) => (
            <FormField
              label={t('products.form.reorderLevel')}
              value={field.value}
              onChange={changeHandler('reorder_level', field.onChange)}
              keyboardType="decimal-pad"
              hint={t('products.form.reorderHint')}
              error={errors.reorder_level ? t('products.form.reorderInvalid') : undefined}
            />
          )}
        />

        {otherError !== null ? (
          <Text variant="body" className="mb-4 text-danger">
            {otherError}
          </Text>
        ) : null}

        <Button
          label={t('products.form.save')}
          onPress={() => void save()}
          loading={busy}
          disabled={!shopId || isSubmitting}
        />
        <Button
          label={t('products.form.cancel')}
          variant="secondary"
          className="mt-2"
          onPress={() => router.back()}
          disabled={busy}
        />
      </ScrollView>
    </Screen>
  );
}
