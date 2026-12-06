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
      name: name.querySelector('input')!.value,
      tags: Array.from(
        tags.querySelectorAll('.ytr-mult-select__option input:checked'),
      ),
    }),
    schema: {
      name: [required('Name is required')],
      tags: [minItems(1, 'Pick a tag')],
    },
    context: () => null,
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
      expect(error.hidden).toBe(true)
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
    expect(field('name').error.hidden).toBe(false)
    expect(field('name').control.getAttribute('aria-invalid')).toBe('true')
    expect(field('name').control.getAttribute('aria-describedby')).toBe(
      field('name').error.id,
    )
    expect(field('tags').error.hidden).toBe(true)

    type('Fresh')
    expect(field('name').error.hidden).toBe(true)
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

    expect(field('tags').error.hidden).toBe(true)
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
    expect(field('name').error.hidden).toBe(true)
    expect(field('tags').error.hidden).toBe(true)
  })

  it('keeps validating live after a failed submit', () => {
    const { validator, field, type } = mountForm()
    validator.validate()

    type('Fresh')

    expect(field('name').error.hidden).toBe(true)
    expect(field('tags').error.hidden).toBe(false)
  })

  it('clears every error and starts quiet again on reset', () => {
    const { form, validator, field, type } = mountForm()
    validator.validate()

    form.reset()
    expect(field('name').error.hidden).toBe(true)
    expect(field('tags').error.hidden).toBe(true)
    expect(field('name').control.hasAttribute('aria-invalid')).toBe(false)

    type('Fresh')
    expect(field('tags').error.hidden).toBe(true)
  })
})
