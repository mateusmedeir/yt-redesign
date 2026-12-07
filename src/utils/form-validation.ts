import * as v from 'valibot'

export type FieldErrors<T> = Partial<Record<keyof T & string, string>>

export type SafeParseResult<T> =
  | { success: true; data: T }
  | { success: false; errors: FieldErrors<T> }

interface ObjectSchemaEntries {
  readonly entries: v.ObjectEntries
}

export type FormSchema = v.GenericSchema &
  (
    | ObjectSchemaEntries
    | { readonly pipe: readonly [ObjectSchemaEntries, ...unknown[]] }
  )

export function required(message: string) {
  return v.check((value: string) => value.trim().length > 0, message)
}

export function maxCodePoints(max: number, message: string) {
  return v.check((value: string) => [...value].length <= max, message)
}

export function getFormFieldNames<Schema extends FormSchema>(
  schema: Schema,
): readonly (keyof v.InferOutput<Schema> & string)[] {
  const entries = 'entries' in schema ? schema.entries : schema.pipe[0].entries
  return Object.keys(entries) as (keyof v.InferOutput<Schema> & string)[]
}

export function safeParseForm<Schema extends FormSchema>(
  schema: Schema,
  input: unknown,
): SafeParseResult<v.InferOutput<Schema>> {
  const result = v.safeParse(schema, input, { abortPipeEarly: true })
  if (result.success) {
    return { success: true, data: result.output as v.InferOutput<Schema> }
  }

  const errors: FieldErrors<v.InferOutput<Schema>> = {}
  for (const issue of result.issues) {
    const key = issue.path?.[0]?.key
    if (typeof key === 'string' && !(key in errors)) {
      errors[key as keyof v.InferOutput<Schema> & string] = issue.message
    }
  }
  return { success: false, errors }
}
