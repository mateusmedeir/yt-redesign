const CATALOG = {
  en: {
    moreOptions: 'More options',
    back: 'Back',
    stickyOnScroll: 'Sticky on scroll',
    collections: 'Collections',
    showCollections: 'Show collections',
    noCollectionsYet: 'No collections yet',
    manageCollections: 'Manage collections',
  },
  pt: {
    moreOptions: 'Mais opções',
    back: 'Voltar',
    stickyOnScroll: 'Fixar ao rolar',
    collections: 'Coleções',
    showCollections: 'Mostrar coleções',
    noCollectionsYet: 'Nenhuma coleção ainda',
    manageCollections: 'Gerenciar coleções',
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
