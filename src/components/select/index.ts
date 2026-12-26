import { icons } from '../../utils/assets'
import { createHtmlElement, createIconImage } from '../../utils/dom'

export interface SelectOption {
  label: string
  value: string
  disabled?: boolean
}

export function createSelect(
  label: string,
  name: string,
  options: SelectOption[],
  selectedValue: string,
  optionalCallback?: (event: Event) => void,
  signal?: AbortSignal,
): HTMLDivElement {
  const select = createHtmlElement('div', 'ytr-select ytr-text-base')

  const selectButton = createHtmlElement('div', 'ytr-select__button')
  select.appendChild(selectButton)

  const selectLabels = createHtmlElement('div', 'ytr-select__labels')
  selectButton.appendChild(selectLabels)

  const selectLabel = createHtmlElement('p', 'ytr-select__label')
  selectLabel.textContent = label + ':'
  selectLabels.appendChild(selectLabel)

  const selectSelectedLabel = createHtmlElement(
    'p',
    'ytr-select__selected-label',
  )
  const selected = options.find((option) => option.value === selectedValue)
  selectSelectedLabel.textContent = selected?.label ?? options[0]?.label ?? ''
  selectLabels.appendChild(selectSelectedLabel)

  const selectButtonInput = document.createElement('input')
  selectButtonInput.type = 'checkbox'
  selectButtonInput.classList.add('ytr-select__button-input')
  selectButtonInput.setAttribute('aria-haspopup', 'listbox')
  selectButtonInput.setAttribute('aria-expanded', 'false')
  selectButton.appendChild(selectButtonInput)

  const selectIcon = createIconImage(icons.arrowDown(), 'ytr-select__icon')
  selectButton.appendChild(selectIcon)

  const selectOptions = createHtmlElement('ul', 'ytr-select__options')
  select.appendChild(selectOptions)

  options.forEach((option) => {
    const selectOption = createHtmlElement('li', 'ytr-select__option')

    const selectOptionInput = document.createElement('input')
    selectOptionInput.type = 'radio'
    selectOptionInput.name = name
    selectOptionInput.value = option.value
    Object.assign(selectOptionInput, { 'data-label': option.label })
    selectOptionInput.disabled = !!option.disabled
    selectOption.appendChild(selectOptionInput)

    const selectOptionSpan = document.createElement('span')
    selectOptionSpan.textContent = option.label
    selectOption.appendChild(selectOptionSpan)

    selectOptions.appendChild(selectOption)
  })

  window.addEventListener(
    'click',
    (event) => {
      if (
        select.classList.contains('ytr-select--active') &&
        !select.contains(event.target as Node | null)
      )
        selectButtonInput.click()
    },
    { signal },
  )

  selectButtonInput.addEventListener('input', () => {
    const active = select.classList.toggle('ytr-select--active')
    selectButtonInput.setAttribute('aria-expanded', String(active))
  })

  selectOptions.addEventListener('click', (event) => {
    const target = event.target as HTMLElement & { 'data-label'?: string }
    if (target.tagName === 'INPUT') {
      selectSelectedLabel.textContent = target['data-label'] as string
    }

    if (optionalCallback) optionalCallback(event)

    const { pointerType } = event as PointerEvent
    const isSelected = pointerType == 'mouse' || pointerType == 'touch'

    if (isSelected) selectButtonInput.click()
  })

  return select
}
