export type FieldErrors<T> = Partial<Record<keyof T & string, string>>

export type SafeParseResult<T> =
  | { success: true; data: T }
  | { success: false; errors: FieldErrors<T> }

export type FieldParseResult<T> =
  | { success: true; data: T }
  | { success: false; error: string }

export interface FieldSchema<Output> {
  safeParse: (input: unknown) => FieldParseResult<Output>
  refine: (
    check: (value: Output) => boolean,
    message: string,
  ) => FieldSchema<Output>
  transform: <Next>(fn: (value: Output) => Next) => FieldSchema<Next>
}

export interface StringSchema extends FieldSchema<string> {
  trim: () => StringSchema
  required: (message: string) => StringSchema
  min: (min: number, message: string) => StringSchema
  max: (max: number, message: string) => StringSchema
  refine: (check: (value: string) => boolean, message: string) => StringSchema
}

export interface ArraySchema<Item> extends FieldSchema<Item[]> {
  min: (min: number, message: string) => ArraySchema<Item>
  max: (max: number, message: string) => ArraySchema<Item>
  refine: (
    check: (value: Item[]) => boolean,
    message: string,
  ) => ArraySchema<Item>
}

type FieldParser<Output> = (input: unknown) => FieldParseResult<Output>

type ObjectShape = Record<string, FieldSchema<unknown>>

type InferShape<Shape extends ObjectShape> = {
  [Key in keyof Shape]: Shape[Key] extends FieldSchema<infer Output>
    ? Output
    : never
}

export interface ObjectRefineOptions<Output> {
  path: keyof Output & string
  message: string
}

export interface ObjectSchema<Output> {
  readonly fields: readonly (keyof Output & string)[]
  safeParse: (input: unknown) => SafeParseResult<Output>
  refine: (
    check: (data: Output) => boolean,
    options: ObjectRefineOptions<Output>,
  ) => ObjectSchema<Output>
}

export type Infer<S> =
  S extends ObjectSchema<infer Output>
    ? Output
    : S extends FieldSchema<infer Output>
      ? Output
      : never

const ok = <T>(data: T): FieldParseResult<T> => ({ success: true, data })
const fail = (error: string): FieldParseResult<never> => ({
  success: false,
  error,
})

function makeField<Output>(parse: FieldParser<Output>): FieldSchema<Output> {
  return {
    safeParse: parse,
    refine(check, message) {
      return makeField((input) => {
        const result = parse(input)
        if (!result.success) return result
        return check(result.data) ? result : fail(message)
      })
    },
    transform(fn) {
      return makeField((input) => {
        const result = parse(input)
        return result.success ? ok(fn(result.data)) : result
      })
    },
  }
}

function makeString(parse: FieldParser<string>): StringSchema {
  const base = makeField(parse)
  const pipe = (next: (value: string) => FieldParseResult<string>) =>
    makeString((input) => {
      const result = parse(input)
      return result.success ? next(result.data) : result
    })
  const check = (predicate: (value: string) => boolean, message: string) =>
    pipe((value) => (predicate(value) ? ok(value) : fail(message)))
  return {
    ...base,
    trim: () => pipe((value) => ok(value.trim())),
    required: (message) => check((value) => value.trim().length > 0, message),
    min: (min, message) => check((value) => [...value].length >= min, message),
    max: (max, message) => check((value) => [...value].length <= max, message),
    refine: check,
  }
}

export function string(message = 'Expected a string'): StringSchema {
  return makeString((input) =>
    typeof input === 'string' ? ok(input) : fail(message),
  )
}

function makeArray<Item>(parse: FieldParser<Item[]>): ArraySchema<Item> {
  const base = makeField(parse)
  const check = (predicate: (items: Item[]) => boolean, message: string) =>
    makeArray((input) => {
      const result = parse(input)
      if (!result.success) return result
      return predicate(result.data) ? result : fail(message)
    })
  return {
    ...base,
    min: (min, message) => check((items) => items.length >= min, message),
    max: (max, message) => check((items) => items.length <= max, message),
    refine: check,
  }
}

export function array<Item>(
  item: FieldSchema<Item>,
  message = 'Expected a list',
): ArraySchema<Item> {
  return makeArray((input) => {
    if (!Array.isArray(input)) return fail(message)
    const data: Item[] = []
    for (const entry of input) {
      const parsed = item.safeParse(entry)
      if (!parsed.success) return parsed
      data.push(parsed.data)
    }
    return ok(data)
  })
}

interface ObjectCheck<Output> {
  check: (data: Output) => boolean
  path: keyof Output & string
  message: string
}

function makeObject<Output>(
  shape: ObjectShape,
  checks: readonly ObjectCheck<Output>[],
): ObjectSchema<Output> {
  const fieldSchemas = { ...shape }
  const fields = Object.keys(fieldSchemas) as (keyof Output & string)[]
  return {
    fields,
    safeParse(input) {
      const isRecord = typeof input === 'object' && input !== null
      const record = isRecord ? (input as Record<string, unknown>) : {}
      const data: Record<string, unknown> = {}
      const errors: FieldErrors<Output> = {}

      for (const field of fields) {
        const result = fieldSchemas[field]!.safeParse(record[field])
        if (result.success) {
          data[field] = result.data
        } else {
          errors[field] = result.error
        }
      }

      if (!isRecord || Object.keys(errors).length > 0) {
        return { success: false, errors }
      }

      const typed = data as Output
      for (const { check, path, message } of checks) {
        if (!errors[path] && !check(typed)) {
          errors[path] = message
        }
      }

      return Object.keys(errors).length === 0
        ? { success: true, data: typed }
        : { success: false, errors }
    },
    refine(check, { path, message }) {
      return makeObject(fieldSchemas, [...checks, { check, path, message }])
    },
  }
}

export function object<Shape extends ObjectShape>(
  shape: Shape,
): ObjectSchema<InferShape<Shape>> {
  return makeObject<InferShape<Shape>>(shape, [])
}
