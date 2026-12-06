export interface Rule<Value, Context = unknown> {
  check: (value: Value, context: Context) => boolean
  message: string
}

export type Schema<Values, Context = unknown> = {
  [Field in keyof Values]?: readonly Rule<Values[Field], Context>[]
}

export type FieldErrors<Values> = Partial<Record<keyof Values & string, string>>

export interface ValidationResult<Values> {
  valid: boolean
  errors: FieldErrors<Values>
}

export function refine<Value, Context = unknown>(
  check: (value: Value, context: Context) => boolean,
  message: string,
): Rule<Value, Context> {
  return { check, message }
}

export const required = (message: string) =>
  refine<string>((value) => value.trim().length > 0, message)

export const maxCharacters = (max: number, message: string) =>
  refine<string>((value) => [...value.trim()].length <= max, message)

export const minItems = (min: number, message: string) =>
  refine<readonly unknown[]>((items) => items.length >= min, message)

export function validateSchema<Values, Context>(
  schema: Schema<Values, Context>,
  values: Values,
  context: Context,
): ValidationResult<Values> {
  const errors: FieldErrors<Values> = {}

  for (const field of Object.keys(schema) as (keyof Values & string)[]) {
    const failed = schema[field]?.find(
      (rule) => !rule.check(values[field], context),
    )
    if (failed) errors[field] = failed.message
  }

  return { valid: Object.keys(errors).length === 0, errors }
}
