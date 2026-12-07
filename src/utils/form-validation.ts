import * as v from 'valibot'

export type FieldErrors<T> = Partial<Record<keyof T & string, string>>

export type SafeParseResult<T> =
  | { success: true; data: T }
  | { success: false; errors: FieldErrors<T> }

export type FormSchema = v.ObjectSchema<v.ObjectEntries, undefined> & {
  readonly pipe?: undefined
}

type FieldName<Schema extends FormSchema> = keyof v.InferInput<Schema> & string

export function required(message: string) {
  return v.check((value: string) => value.trim().length > 0, message)
}

export function getFormFieldNames<Schema extends FormSchema>(
  schema: Schema,
): readonly FieldName<Schema>[] {
  return Object.keys(schema.entries) as FieldName<Schema>[]
}

export function safeParseForm<Schema extends FormSchema>(
  schema: Schema,
  input: unknown,
): SafeParseResult<v.InferOutput<Schema>> {
  const result = v.safeParse(schema, input, { abortPipeEarly: true })
  if (result.success) {
    return { success: true, data: result.output as v.InferOutput<Schema> }
  }

  const errors: FieldErrors<v.InferInput<Schema>> = {}
  for (const issue of result.issues) {
    const key = issue.path?.[0]?.key
    if (typeof key === 'string' && !Object.hasOwn(errors, key)) {
      errors[key as FieldName<Schema>] = issue.message
    }
  }
  return { success: false, errors }
}
