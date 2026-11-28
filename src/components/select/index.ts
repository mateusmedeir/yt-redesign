import { icons } from '../../utils/assets'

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
): HTMLDivElement {
  const select = document.createElement('div')
  select.classList.add('select')
  select.classList.add('text-base')

  const selectButton = document.createElement('div')
  selectButton.classList.add('select__button')
  select.appendChild(selectButton)

  const selectLabels = document.createElement('div')
  selectLabels.classList.add('select__labels')
  selectButton.appendChild(selectLabels)

  const selectLabel = document.createElement('p')
  selectLabel.classList.add('select__label')
  selectLabel.textContent = label + ':'
  selectLabels.appendChild(selectLabel)

  const selectSelectedLabel = document.createElement('p')
  selectSelectedLabel.classList.add('select__selected-label')
  const selected = options.find((option) => option.value === selectedValue)
  // TODO(phase-2): throws when no option matches the selected value.
  selectSelectedLabel.textContent = selected!.label
  selectLabels.appendChild(selectSelectedLabel)

  const selectButtonInput = document.createElement('input')
  selectButtonInput.type = 'checkbox'
  selectButtonInput.classList.add('select__button-input')
  selectButton.appendChild(selectButtonInput)

  const selectIcon = document.createElement('img')
  selectIcon.classList.add('select__icon')
  selectIcon.src = icons.arrowDown()
  selectButton.appendChild(selectIcon)

  const selectOptions = document.createElement('ul')
  selectOptions.classList.add('select__options')
  select.appendChild(selectOptions)

  options.forEach((option) => {
    const selectOption = document.createElement('li')
    selectOption.classList.add('select__option')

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

  window.addEventListener('click', (event) => {
    if (
      select.classList.contains('select--active') &&
      !select.contains(event.target as Node | null)
    )
      selectButtonInput.click()
  })

  selectButtonInput.addEventListener('input', () => {
    select.classList.toggle('select--active')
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
