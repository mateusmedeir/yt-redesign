import { describe, expect, it } from 'vitest'

import { createFormContent } from '../../src/components/form'
import { bindFormValidation } from '../../src/components/form/validation'
import { createInput } from '../../src/components/input'
import { createMultSelect } from '../../src/components/mult-select'
import { minItems, required } from '../../src/utils/form-validation'

function mountForm() {
  const form = document.createElement('form')
  const name = createInput({ label: 'Name', name: 'name' })
  const tags = createMultSelect('Tags', 'tags', 'Search', [
    { label: 'Alpha', value: 'Alpha' },
  ])
  form.appendChild(createFormContent([name, tags]))
  document.body.appendChild(form)

  const validator = bindFormValidation(form, {
    read: () => ({
      values: {
        name: name.querySelector('input')!.value,
        tags: Array.from(
          tags.querySelectorAll('.ytr-mult-select__option input:checked'),
        ),
      },
      context: null,
    }),
    schema: {
      name: [required('Name is required')],
      tags: [minItems(1, 'Pick a tag')],
    },
  })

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

  return { form, validator, field, type, tags }
}

describe('bindFormValidation', () => {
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
    const { validator, field } = mountForm()

    expect(validator.validate()).toBe(false)

    expect(field('name').error.textContent).toBe('Name is required')
    expect(field('tags').error.textContent).toBe('Pick a tag')
    expect(document.activeElement).toBe(field('name').control)
  })

  it('focuses the first invalid control in field order', () => {
    const { validator, field, type } = mountForm()
    type('Fresh')

    expect(validator.validate()).toBe(false)

    expect(document.activeElement).toBe(field('tags').control)
  })

  it('reports success without errors once every field is valid', () => {
    const { validator, field, type, tags } = mountForm()
    type('Fresh')
    tags.querySelector<HTMLInputElement>('.ytr-mult-select__option input')!.click()

    expect(validator.validate()).toBe(true)
    expect(field('name').error.textContent).toBe('')
    expect(field('tags').error.textContent).toBe('')
  })

  it('keeps validating live after a failed submit', () => {
    const { validator, field, type } = mountForm()
    validator.validate()

    type('Fresh')

    expect(field('name').error.textContent).toBe('')
    expect(field('tags').error.textContent).not.toBe('')
  })

  it('clears every error and starts quiet again on reset', () => {
    const { form, validator, field, type } = mountForm()
    validator.validate()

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
    const { validator, field, type } = mountForm()
    validator.validate()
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

  it('reads the form once for each validation', () => {
    const reads: number[] = []
    const form = document.createElement('form')
    form.appendChild(createFormContent([createInput({ label: 'Name', name: 'name' })]))
    const validator = bindFormValidation(form, {
      read: () => {
        reads.push(reads.length)
        return { values: { name: 'x' }, context: null }
      },
      schema: { name: [required('Name is required')] },
    })

    form.querySelector('input')!.dispatchEvent(new Event('input', { bubbles: true }))
    validator.validate()

    expect(reads).toEqual([0, 1])
  })

  it('focuses the multi-select search without opening its options after a failed submit', () => {
    const { validator, type, field } = mountForm()
    type('Fresh')

    validator.validate()

    expect(document.activeElement).toBe(field('tags').control)
    expect(
      field('tags').control.closest('.ytr-mult-select')!.getAttribute('active'),
    ).not.toBe('true')
  })

  it('opens the multi-select options when its already focused search is clicked', () => {
    const { validator, type, field } = mountForm()
    type('Fresh')
    validator.validate()

    field('tags').control.click()

    expect(
      field('tags').control.closest('.ytr-mult-select')!.getAttribute('active'),
    ).toBe('true')
  })
})
