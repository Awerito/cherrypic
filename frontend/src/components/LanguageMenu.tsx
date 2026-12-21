import { Globe } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Menu, MenuItem } from '@/components/Menu'
import { chooseLanguage, LANGUAGES } from '@/i18n'

/**
 * The choice of language, in the bar of every page: a globe with the
 * language in use, which opens the languages the site is written in.
 */
export function LanguageMenu() {
  const { t, i18n } = useTranslation()
  return (
    <Menu
      label={t('language.label')}
      trigger={
        <>
          <Globe />
          {/* on a phone the bar has room for the globe alone */}
          <b className="hidden uppercase sm:inline">{i18n.resolvedLanguage}</b>
        </>
      }
    >
      {LANGUAGES.map((language) => (
        <MenuItem
          key={language}
          onClick={() => chooseLanguage(language)}
          className={
            language === i18n.resolvedLanguage ? 'bg-main font-heading' : ''
          }
        >
          {t(`language.${language}`)}
        </MenuItem>
      ))}
    </Menu>
  )
}
