const CATALOG = {
  en: {
    moreOptions: 'More options',
    back: 'Back',
    stickyOnScroll: 'Sticky on scroll',
  },
  pt: {
    moreOptions: 'Mais opções',
    back: 'Voltar',
    stickyOnScroll: 'Fixar ao rolar',
  },
} as const

type Locale = keyof typeof CATALOG
export type MessageKey = keyof (typeof CATALOG)['en']

function isLocale(language: string): language is Locale {
  return Object.hasOwn(CATALOG, language)
}

export function translate(
  key: MessageKey,
  pageLanguage = document.documentElement.lang,
): string {
  const language = pageLanguage.split('-')[0]!.toLowerCase()
  return CATALOG[isLocale(language) ? language : 'en'][key]
}
