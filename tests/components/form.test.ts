import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'

import { createForm } from '../../src/components/form'
import {
  readFieldValue,
  registerFieldReader,
} from '../../src/components/form/field-errors'
import { createInput } from '../../src/components/input'
import { createMultSelect } from '../../src/components/mult-select'
import { required } from '../../src/utils/form-validation'

function mountForm() {
  const name = createInput({ label: 'Name', name: 'name' })
  const tags = createMultSelect('Tags', 'tags', 'Search', [
    { label: 'Alpha', value: 'Alpha' },
  ])
  const submissions: { name: string; tags: string[] }[] = []
  const reads: number[] = []
  registerFieldReader(name, () => {
    reads.push(reads.length)
    return name.querySelector('input')!.value
  })
  const form = createForm({
    fields: [name, tags],
    schema: v.object({
      name: v.pipe(v.string(), required('Name is required')),
      tags: v.pipe(v.array(v.string()), v.minLength(1, 'Pick a tag')),
    }),
    onSubmit: (values) => submissions.push(values),
  })
  document.body.appendChild(form)

  const field = (key: string) => {
    const wrapper = form.querySelector(`[data-name="${key}"]`)!
    return {
      control: wrapper.querySelector<HTMLInputElement>(
        '[data-ytr-field-control]',
      )!,
      error: wrapper.querySelector<HTMLElement>('.ytr-field__error')!,
    }
  }
  const type = (value: string) => {
    const { control } = field('name')
    control.value = value
    control.dispatchEvent(new Event('input', { bubbles: true }))
  }
  const submit = () => form.requestSubmit()

  return { form, submit, field, type, tags, submissions, reads }
}

describe('createForm with a schema', () => {
  it('shows no error when the form opens', () => {
    const { field } = mountForm()

    for (const key of ['name', 'tags']) {
      const { control, error } = field(key)
      expect(error.textContent).toBe('')
      expect(control.hasAttribute('aria-invalid')).toBe(false)
      expect(control.hasAttribute('aria-describedby')).toBe(false)
    }
  })

  it('gives every field an announced, hidden error slot next to its control', () => {
    const { field } = mountForm()

    for (const key of ['name', 'tags']) {
      expect(field(key).error.getAttribute('aria-live')).toBe('polite')
      expect(field(key).error.id).toMatch(/^ytr-.+-error-/)
    }
  })

  it('shows and clears the error of an edited field only', () => {
    const { field, type } = mountForm()

    type('')
    expect(field('name').error.textContent).toBe('Name is required')
    expect(field('name').error.textContent).not.toBe('')
    expect(field('name').control.getAttribute('aria-invalid')).toBe('true')
    expect(field('name').control.getAttribute('aria-describedby')).toBe(
      field('name').error.id,
    )
    expect(field('tags').error.textContent).toBe('')

    type('Fresh')
    expect(field('name').error.textContent).toBe('')
    expect(field('name').control.hasAttribute('aria-invalid')).toBe(false)
    expect(field('name').control.hasAttribute('aria-describedby')).toBe(false)
  })

  it('keeps other ids in aria-describedby', () => {
    const { field, type } = mountForm()
    field('name').control.setAttribute('aria-describedby', 'hint')

    type('')
    expect(field('name').control.getAttribute('aria-describedby')).toBe(
      `hint ${field('name').error.id}`,
    )

    type('Fresh')
    expect(field('name').control.getAttribute('aria-describedby')).toBe('hint')
  })

  it('does not treat typing in the multi-select search as an edit', () => {
    const { field } = mountForm()
    const search = field('tags').control

    search.value = 'alp'
    search.dispatchEvent(new Event('input', { bubbles: true }))

    expect(field('tags').error.textContent).toBe('')
  })

  it('shows every error on submit, focuses the first invalid control and reports failure', () => {
    const { submit, field, submissions } = mountForm()

    submit()

    expect(submissions).toEqual([])

    expect(field('name').error.textContent).toBe('Name is required')
    expect(field('tags').error.textContent).toBe('Pick a tag')
    expect(document.activeElement).toBe(field('name').control)
  })

  it('focuses the first invalid control in field order', () => {
    const { submit, field, type } = mountForm()
    type('Fresh')

    submit()

    expect(document.activeElement).toBe(field('tags').control)
  })

  it('reports success without errors once every field is valid', () => {
    const { submit, field, type, tags, submissions } = mountForm()
    type('Fresh')
    tags.querySelector<HTMLInputElement>('.ytr-mult-select__option input')!.click()

    submit()

    expect(submissions).toEqual([{ name: 'Fresh', tags: ['Alpha'] }])
    expect(field('name').error.textContent).toBe('')
    expect(field('tags').error.textContent).toBe('')
  })

  it('keeps validating live after a failed submit', () => {
    const { submit, field, type } = mountForm()
    submit()

    type('Fresh')

    expect(field('name').error.textContent).toBe('')
    expect(field('tags').error.textContent).not.toBe('')
  })

  it('clears every error and starts quiet again on reset', () => {
    const { form, submit, field, type } = mountForm()
    submit()

    form.reset()
    expect(field('name').error.textContent).toBe('')
    expect(field('tags').error.textContent).toBe('')
    expect(field('name').control.hasAttribute('aria-invalid')).toBe(false)

    type('Fresh')
    expect(field('tags').error.textContent).toBe('')
  })

  it('keeps each live region rendered, even with no message', () => {
    const { field } = mountForm()

    for (const key of ['name', 'tags']) {
      expect(field(key).error.hidden).toBe(false)
      expect(field(key).error.getAttribute('aria-live')).toBe('polite')
    }
  })

  it('does not rewrite a message that has not changed', () => {
    const { field, type } = mountForm()
    type('')
    const announced = field('name').error.firstChild

    type('')
    type(' ')

    expect(field('name').error.firstChild).toBe(announced)
  })

  it('rewrites the message when it changes', () => {
    const { submit, field, type } = mountForm()
    submit()
    const announced = field('name').error.firstChild

    type('Fresh')
    type('')

    expect(field('name').error.firstChild).not.toBe(announced)
    expect(field('name').error.textContent).toBe('Name is required')
  })

  it('splits aria-describedby on any whitespace', () => {
    const { field, type } = mountForm()
    field('name').control.setAttribute('aria-describedby', 'hint\n  other\thelp')

    type('')
    type('Fresh')

    expect(field('name').control.getAttribute('aria-describedby')).toBe(
      'hint other help',
    )
  })

  it('reads each field once for each validation and hands the parsed values to onSubmit', () => {
    const { submit, type, tags, reads, submissions } = mountForm()
    type('Fresh')
    tags.querySelector<HTMLInputElement>('.ytr-mult-select__option input')!.click()
    reads.length = 0

    submit()

    expect(reads).toEqual([0])
    expect(submissions).toEqual([{ name: 'Fresh', tags: ['Alpha'] }])
  })

  it('focuses the multi-select search without opening its options after a failed submit', () => {
    const { submit, type, field } = mountForm()
    type('Fresh')

    submit()

    expect(document.activeElement).toBe(field('tags').control)
    expect(
      field('tags').control.closest('.ytr-mult-select')!.getAttribute('active'),
    ).not.toBe('true')
  })

  it('opens the multi-select options when its already focused search is clicked', () => {
    const { submit, type, field } = mountForm()
    type('Fresh')
    submit()

    field('tags').control.click()

    expect(
      field('tags').control.closest('.ytr-mult-select')!.getAttribute('active'),
    ).toBe('true')
  })

  it('opens the closed options on ArrowDown after a failed submit', () => {
    const { submit, type, field } = mountForm()
    type('Fresh')
    submit()
    const multSelect = field('tags').control.closest('.ytr-mult-select')!
    expect(multSelect.getAttribute('active')).not.toBe('true')

    field('tags').control.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    )

    expect(multSelect.getAttribute('active')).toBe('true')
    expect(field('tags').control.getAttribute('aria-expanded')).toBe('true')
  })

  it('opens the options on the next real focus even when validation found the search already focused', () => {
    const { submit, type, field } = mountForm()
    type('Fresh')
    const search = field('tags').control
    search.focus()
    const multSelect = search.closest('.ytr-mult-select')!
    multSelect.setAttribute('active', 'false')

    submit()
    search.blur()
    search.focus()

    expect(multSelect.getAttribute('active')).toBe('true')
  })
})

describe('field readers', () => {
  it('reads the value a component registered for its field', () => {
    const wrapper = document.createElement('div')
    wrapper.innerHTML = '<input value="native">'
    registerFieldReader(wrapper, () => ['custom'])

    expect(readFieldValue(wrapper)).toEqual(['custom'])
  })

  it.each([
    ['input', '<input value="typed">', 'typed'],
    ['textarea', '<textarea>long text</textarea>', 'long text'],
    [
      'select',
      '<select><option value="a">A</option><option value="b" selected>B</option></select>',
      'b',
    ],
  ])('falls back to the native value of a %s', (_name, html, expected) => {
    const wrapper = document.createElement('div')
    wrapper.innerHTML = html

    expect(readFieldValue(wrapper)).toBe(expected)
  })

  it.each([
    ['checkbox', '<input type="checkbox">'],
    ['radio', '<input type="radio">'],
    [
      'multiple select',
      '<select multiple><option value="a" selected>A</option><option value="b" selected>B</option></select>',
    ],
  ])('falls back to an empty string for an unregistered %s', (_name, html) => {
    const wrapper = document.createElement('div')
    wrapper.innerHTML = html

    expect(readFieldValue(wrapper)).toBe('')
  })

  it('falls back to an empty string when the field has no control', () => {
    expect(readFieldValue(document.createElement('div'))).toBe('')
  })

  it('reads a multi-select as the list of its checked values, not its search text', () => {
    const tags = createMultSelect('Tags', 'tags', 'Search', [
      { label: 'Alpha', value: 'Alpha', checked: true },
      { label: 'Beta', value: 'Beta' },
    ])
    tags.querySelector<HTMLInputElement>('.ytr-mult-select__input')!.value = 'be'

    expect(readFieldValue(tags)).toEqual(['Alpha'])
    expect(tags.querySelector('.ytr-mult-select__input')!.hasAttribute('name')).toBe(false)
  })

  it('does not parse the default value of a multi-select when reading it', () => {
    const tags = createMultSelect('Tags', 'tags', 'Search', [
      { label: 'Alpha', value: 'Alpha', checked: true },
    ])
    tags.setAttribute('data-default-value', '{not json')

    expect(readFieldValue(tags)).toEqual(['Alpha'])
  })

  it('reads an input as the text it holds', () => {
    const name = createInput({ label: 'Name', name: 'name', defaultValue: 'Gaming' })

    expect(readFieldValue(name)).toBe('Gaming')
  })
})

describe('createForm onSubmit', () => {
  it('receives the parsed values and the submit event', () => {
    const received: { values: { count: number }; event: SubmitEvent }[] = []
    const form = createForm({
      fields: [createInput({ label: 'Name', name: 'name', defaultValue: 'abc' })],
      schema: v.object({
        name: v.pipe(
          v.string(),
          v.transform((value) => ({ count: value.length })),
        ),
      }),
      onSubmit: ({ name }, event) => received.push({ values: name, event }),
    })
    document.body.appendChild(form)

    form.requestSubmit()

    expect(received).toHaveLength(1)
    expect(received[0]!.values).toEqual({ count: 3 })
    expect(received[0]!.event.defaultPrevented).toBe(true)
  })

  it('does not throw nor call onSubmit when a schema field is not in the DOM', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    let calls = 0
    const name = createInput({ label: 'Name', name: 'name', defaultValue: 'ok' })
    const form = createForm({
      fields: [name],
      schema: v.object({
        name: v.pipe(v.string(), required('Required')),
        missing: v.string(),
      }),
      onSubmit: () => calls++,
    })
    document.body.appendChild(form)

    expect(() => form.requestSubmit()).not.toThrow()
    expect(() =>
      name.querySelector('input')!.dispatchEvent(new Event('input', { bubbles: true })),
    ).not.toThrow()
    expect(calls).toBe(0)
  })

  it('warns once, naming the schema fields missing from the DOM', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const form = createForm({
      fields: [createInput({ label: 'Name', name: 'name', defaultValue: 'ok' })],
      schema: v.object({ name: v.string(), missing: v.string() }),
      onSubmit: () => {},
    })
    document.body.appendChild(form)

    form.requestSubmit()
    form.requestSubmit()

    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]).toContainEqual(['missing'])
  })

  it('focuses the first invalid field in DOM order, even for integer-like names', () => {
    const first = createInput({ label: 'First', name: 'name' })
    const second = createInput({ label: 'Second', name: '2' })
    const form = createForm({
      fields: [first, second],
      schema: v.object({
        name: v.pipe(v.string(), required('Required')),
        '2': v.pipe(v.string(), required('Required')),
      }),
      onSubmit: () => {},
    })
    document.body.appendChild(form)

    form.requestSubmit()

    expect(document.activeElement).toBe(first.querySelector('input'))
  })

  it('is not called while a field is invalid', () => {
    let calls = 0
    const form = createForm({
      fields: [createInput({ label: 'Name', name: 'name' })],
      schema: v.object({ name: v.pipe(v.string(), required('Required')) }),
      onSubmit: () => calls++,
    })
    document.body.appendChild(form)

    form.requestSubmit()

    expect(calls).toBe(0)
  })
})

describe('createForm without validation', () => {
  it('hands the submit event to onSubmit with the default prevented', () => {
    const events: SubmitEvent[] = []
    const form = createForm({
      fields: [createInput({ label: 'Name', name: 'name' })],
      onSubmit: (event) => events.push(event),
    })
    document.body.appendChild(form)

    form.requestSubmit()

    expect(events).toHaveLength(1)
    expect(events[0]!.defaultPrevented).toBe(true)
  })

  it('gives each form its own id and marks it novalidate', () => {
    const forms = [1, 2].map(() =>
      createForm({ fields: [], onSubmit: () => {} }),
    )

    expect(new Set(forms.map((form) => form.id)).size).toBe(2)
    expect(forms.every((form) => form.noValidate)).toBe(true)
  })

  it('restores the defaults of every field and clears the search on reset', () => {
    const name = createInput({ label: 'Name', name: 'name', defaultValue: 'Gaming' })
    const tags = createMultSelect('Tags', 'tags', 'Search', [
      { label: 'Alpha', value: 'Alpha', checked: true },
      { label: 'Beta', value: 'Beta' },
    ])
    const form = createForm({ fields: [name, tags], onSubmit: () => {} })
    document.body.appendChild(form)
    const search = tags.querySelector<HTMLInputElement>('.ytr-mult-select__input')!
    const checked = () =>
      Array.from(
        tags.querySelectorAll<HTMLInputElement>('.ytr-mult-select__option input'),
        (input) => input.checked,
      )
    const chips = () =>
      tags.querySelectorAll('.ytr-mult-select__selected-option').length
    name.querySelector('input')!.value = 'Other'
    search.value = 'be'
    search.focus()
    tags.querySelectorAll<HTMLInputElement>('.ytr-mult-select__option input')[1]!.click()
    search.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }))

    form.reset()

    expect(name.querySelector('input')!.value).toBe('Gaming')
    expect(checked()).toEqual([true, false])
    expect(chips()).toBe(1)
    expect(search.value).toBe('')
    expect(search.getAttribute('aria-expanded')).toBe('false')
    expect(tags.querySelector('.ytr-mult-select')!.getAttribute('active')).toBe('false')
    expect(
      Array.from(tags.querySelectorAll<HTMLElement>('.ytr-mult-select__option'), (item) => item.hidden),
    ).toEqual([false, false])
  })
})
