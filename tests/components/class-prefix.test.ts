import { describe, expect, it, vi } from 'vitest'

import { createButton } from '../../src/components/button'
import {
  createCollapsible,
  createCollapsibleToggle,
} from '../../src/components/collapsible-button'
import { createDialog } from '../../src/components/dialog'
import { createFlyout } from '../../src/components/flyout'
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

  it('prefixes every class emitted by Flyout', () => {
    const anchor = document.createElement('div')
    const content = document.createElement('div')
    content.classList.add(CALLER_CLASS)
    createFlyout({
      anchor,
      title: 'Collections',
      content,
      signal: new AbortController().signal,
    })

    expect(unprefixedClasses(document.querySelector('[data-ytr-flyout]')!)).toEqual([])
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

describe('collapsible', () => {
  const content = () => document.createElement('div')
  const row = (wrapper: HTMLElement) =>
    wrapper.querySelector<HTMLElement>('.ytr-collapsible__header')!

  it('keeps the legacy design: title, divider, then a chevron toggle, aria-expanded on the toggle and the toggle header only', () => {
    const header = createCollapsibleToggle({ title: 'Explore' })
    const wrapper = createCollapsible(header, content())
    const toggle = wrapper.querySelector<HTMLButtonElement>(
      '.ytr-collapsible__toggle',
    )!

    expect(Array.from(row(wrapper).children, (child) => child.className)).toEqual([
      'ytr-collapsible__title',
      'ytr-collapsible__divider',
      'ytr-collapsible__toggle',
    ])
    expect(wrapper.classList).not.toContain('ytr-collapsible--native')
    expect(wrapper.querySelector('.ytr-collapsible__chevron-button')).toBeNull()
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(header.getAttribute('aria-expanded')).toBe('false')

    toggle.click()
    expect(wrapper.classList).toContain('ytr-collapsible--open')
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(header.getAttribute('aria-expanded')).toBe('true')
  })

  it('keeps a link header out of the legacy toggles', () => {
    const header = document.createElement('a')
    const wrapper = createCollapsible(header, content())

    header.click()

    expect(header.hasAttribute('aria-expanded')).toBe(false)
    expect(wrapper.classList).not.toContain('ytr-collapsible--open')
  })

  it('makes the whole native row the toggle when the header has no link', () => {
    const header = createCollapsibleToggle({ title: 'Explore' })
    const wrapper = createCollapsible(header, content(), { variant: 'native' })

    expect(wrapper.classList).toContain('ytr-collapsible--native')
    expect(Array.from(row(wrapper).children)).toEqual([header])
    expect(header.querySelector('.ytr-collapsible__chevron')).not.toBeNull()
    expect(header.getAttribute('aria-expanded')).toBe('false')

    header.click()
    expect(header.getAttribute('aria-expanded')).toBe('true')
    expect(wrapper.classList).toContain('ytr-collapsible--open')
  })

  it('splits the native row into the link and a chevron button when the header is a link', () => {
    const header = document.createElement('a')
    header.textContent = 'Collections'
    const onToggle = vi.fn()
    const wrapper = createCollapsible(header, content(), {
      variant: 'native',
      onToggle,
    })
    const trigger = wrapper.querySelector<HTMLButtonElement>(
      '.ytr-collapsible__chevron-button',
    )!

    expect(Array.from(row(wrapper).children)).toEqual([header, trigger])
    expect(trigger.getAttribute('type')).toBe('button')
    expect(trigger.getAttribute('aria-label')).toBe('Collections')
    expect(header.hasAttribute('aria-expanded')).toBe(false)

    header.click()
    expect(onToggle).not.toHaveBeenCalled()
    trigger.click()
    expect(onToggle).toHaveBeenCalledWith(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
  })
})
