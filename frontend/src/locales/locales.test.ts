import { expect, test } from 'vitest'
import en from '@/locales/en.json'
import es from '@/locales/es.json'

type Dictionary = { [key: string]: string | Dictionary }

/** every key of a dictionary, written as a path: "link.gone" */
const keys = (dictionary: Dictionary, prefix = ''): string[] =>
  Object.entries(dictionary).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [prefix + key]
      : keys(value, `${prefix}${key}.`),
  )

/** the {{names}} a text takes */
const names = (text: string) =>
  [...text.matchAll(/{{(\w+)}}/g)].map(([, name]) => name).sort()

const texts = (dictionary: Dictionary, prefix = ''): [string, string][] =>
  Object.entries(dictionary).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[prefix + key, value] as [string, string]]
      : texts(value, `${prefix}${key}.`),
  )

test('every text is written in every language', () => {
  expect(keys(en).sort()).toEqual(keys(es).sort())
})

test('no text is left empty', () => {
  for (const [key, text] of [...texts(en), ...texts(es)]) {
    expect(text.trim(), key).not.toBe('')
  }
})

test('a text takes the same values in every language', () => {
  const spanish = new Map(texts(es))
  for (const [key, text] of texts(en)) {
    // "Descargar la muestra" needs no count where "Download the 1 sample" does
    if (key.endsWith('_one')) continue
    expect(names(spanish.get(key) ?? ''), key).toEqual(names(text))
  }
})
