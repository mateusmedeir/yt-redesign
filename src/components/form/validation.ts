import type * as v from 'valibot'

import {
  type FieldErrors,
  type FormSchema,
  getFormFieldNames,
  type SafeParseResult,
  safeParseForm,
} from '../../utils/form-validation'
import { queryHook } from '../../utils/hooks'
import { logger } from '../../utils/logger'
import { readFieldValue, setFieldError } from './field-errors'
import { FIELD_CONTROL_HOOK } from './hooks'

export interface FormValidator<Output> {
  validate: () => SafeParseResult<Output>
}

export const VALIDATION_FOCUS_EVENT = 'ytr-validation-focus'

export function bindFormValidation<Schema extends FormSchema>(
  form: HTMLFormElement,
  schema: Schema,
): FormValidator<v.InferOutput<Schema>> {
  type Output = v.InferOutput<Schema>
  const fieldNames = getFormFieldNames(schema)
  const edited = new Set<string>()
  let submitted = false

  const fieldOf = (name: string) =>
    form.querySelector(`[data-name="${CSS.escape(name)}"]`)

  const readValues = () => {
    const raw: Record<string, unknown> = {}
    for (const name of fieldNames) {
      const field = fieldOf(name)
      raw[name] = field ? readFieldValue(field) : undefined
    }
    return raw
  }

  const nameOfFieldContaining = (target: EventTarget | null) => {
    const wrapper =
      target instanceof Element ? target.closest('[data-name]') : null
    const name = wrapper?.getAttribute('data-name')
    return name && fieldNames.includes(name as keyof Output & string)
      ? name
      : null
  }

  const render = (errors: FieldErrors<Output>) => {
    fieldNames.forEach((name) => {
      const showing = submitted || edited.has(name)
      const field = fieldOf(name)
      if (field) setFieldError(field, showing ? errors[name] : undefined)
    })
  }

  const check = () => safeParseForm(schema, readValues())

  const markEdited = (event: Event) => {
    const name = nameOfFieldContaining(event.target)
    if (name) edited.add(name)
    const result = check()
    render(result.success ? {} : result.errors)
  }

  const missingFields = fieldNames.filter((name) => !fieldOf(name))
  if (missingFields.length > 0) {
    logger.warn('form: schema fields missing from DOM', missingFields)
  }

  form.addEventListener('input', markEdited)
  form.addEventListener('reset', () => {
    submitted = false
    edited.clear()
    render({})
  })

  return {
    validate() {
      submitted = true
      const result = check()
      render(result.success ? {} : result.errors)
      if (!result.success) {
        const firstInvalidField = Array.from(
          form.querySelectorAll('[data-name]'),
        ).find((field) => {
          const name = field.getAttribute('data-name')
          return name !== null && Object.hasOwn(result.errors, name)
        })
        const control =
          firstInvalidField &&
          queryHook<HTMLElement>(FIELD_CONTROL_HOOK, firstInvalidField)
        control?.dispatchEvent(new Event(VALIDATION_FOCUS_EVENT))
        control?.focus()
      }
      return result
    },
  }
}
