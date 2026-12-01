import { Pressable, View } from 'react-native';

import { SUPPORTED_LANGUAGES, type Language } from '@/shared/config/constants';
import { i18n, useTranslation } from '@/shared/i18n';

import { Text } from './Text';

const languageNameKeys: Record<Language, string> = {
    en: 'language.english',
    si: 'language.sinhala',
    ta: 'language.tamil',
};

const shortLabelKeys: Record<Language, string> = {
    en: 'language.short.english',
    si: 'language.short.sinhala',
    ta: 'language.short.tamil',
};

export function LanguagePicker() {
    const { t } = useTranslation();
    const activeLanguage = i18n.resolvedLanguage ?? i18n.language;

    return (
        <View
            accessibilityLabel={t('language.label')}
            className="flex-row items-center gap-1"
        >
            {SUPPORTED_LANGUAGES.map((language) => {
                const selected = activeLanguage.startsWith(language);

                return (
                    <Pressable
                        key={language}
                        accessibilityRole="button"
                        accessibilityLabel={t(languageNameKeys[language])}
                        accessibilityState={{ selected }}
                        onPress={() => {
                            void i18n.changeLanguage(language);
                        }}
                        className={`rounded-card px-2 py-1 ${selected ? 'bg-brand' : 'border border-brand bg-surface'
                            }`}
                    >
                        <Text
                            className={`text-xs font-semibold ${selected ? 'text-white' : 'text-brand'
                                }`}
                        >
                            {t(shortLabelKeys[language])}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );
}