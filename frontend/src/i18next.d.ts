import 'i18next'
import type es from '@/locales/es.json'

// the keys of the dictionary are known to the compiler: one that does not
// exist is an error
declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: typeof es }
  }
}
