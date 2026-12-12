import { describe, expect, it } from 'vitest'

import { createButton } from '../../src/components/button'
import { createCollapsible } from '../../src/components/collapsible-button'
import { createDialog } from '../../src/components/dialog'
import { createForm } from '../../src/components/form'
import { createInput } from '../../src/components/input'
import { createSelect } from '../../src/components/select'
import { createTabs } from '../../src/components/tabs'

const CALLER_CLASS = 'caller-class'

function unprefixedClasses(root: Element): string[] {
  return [root, ...root.querySelectorAll('*')].flatMap((element) =>
    Array.from(element.classList).filter(
      (name) => !name.startsWith('ytr-') && name !== CALLER_CLASS,
    ),
  )
}

describe('component class prefix', () => {
  it('prefixes every class emitted by Dialog and Form', () => {
    const form = createForm({
      fields: [createInput({ label: 'Name', name: 'name' })],
      onSubmit: () => {},
    })
    const dialog = createDialog({
      title: 'Manage',
      content: form,
      footerActions: [createButton({ text: 'Save', type: 'submit', form: form.id })],
    })

    expect(unprefixedClasses(dialog)).toEqual([])
  })

  it('prefixes every class emitted by Button', () => {
    const button = createButton({
      text: 'Save',
      variant: 'accent',
      className: CALLER_CLASS,
    })

    expect(button.classList.contains(CALLER_CLASS)).toBe(true)
    expect(unprefixedClasses(button)).toEqual([])
  })

  it('prefixes every class emitted by Select, including its active state', () => {
    const select = createSelect(
      'Sort',
      'sort',
      [
        { label: 'Newest', value: 'new' },
        { label: 'Oldest', value: 'old' },
      ],
      'new',
    )
    document.body.appendChild(select)
    select.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click()

    expect(select.classList.contains('ytr-select--active')).toBe(true)
    expect(unprefixedClasses(select)).toEqual([])
  })

  it('prefixes every class emitted by Tabs, including the dividers', () => {
    const tabs = createTabs({
      name: 'tabs',
      options: [
        { label: 'One', value: 'one', checked: true },
        { label: 'Two', value: 'two' },
      ],
    })

    expect(tabs.querySelector('hr')).not.toBeNull()
    expect(unprefixedClasses(tabs)).toEqual([])
  })

  it('prefixes every class emitted by Collapsible and exposes its content wrapper by prefixed class', () => {
    const header = document.createElement('div')
    header.classList.add(CALLER_CLASS)
    const content = document.createElement('div')
    content.classList.add(CALLER_CLASS)

    const collapsible = createCollapsible(header, content)

    expect(collapsible.querySelector('.ytr-collapsible__content')).not.toBeNull()
    expect(unprefixedClasses(collapsible)).toEqual([])
  })
})
