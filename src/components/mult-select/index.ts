import { icons } from '../../utils/assets'

export interface MultSelectOption {
  label: string
  value: string
  checked?: boolean
}

export function getMultSelectValue(multSelectWrapper: Element) {
  const selectedOptions = multSelectWrapper.querySelectorAll(
    '.ytr-mult-select__option input:checked',
  )

  const selectedValues = Array.from(selectedOptions).map((option) => {
    return {
      // Every option input is created with a value.
      value: option.getAttribute('value') as string,
    }
  })
  // TODO(phase-2): throws when the attribute is missing.
  const defaultValue = multSelectWrapper
    .getAttribute('data-default-value')!
    .split(',')

  return {
    value: selectedValues,
    defaultValue: defaultValue,
  }
}

function createSelectedOption(
  optionInput: HTMLInputElement,
  selectedOptions: HTMLElement,
  label: string,
  value: string,
): void {
  const selectedOption = document.createElement('div')
  selectedOption.setAttribute('value', value)
  selectedOption.classList.add('ytr-mult-select__selected-option')

  const selectedOptionLabel = document.createElement('span')
  selectedOptionLabel.classList.add('ytr-mult-select__selected-option-label')
  selectedOptionLabel.innerHTML = label
  selectedOption.appendChild(selectedOptionLabel)

  const selectedOptionRemoveButton = document.createElement('button')
  selectedOptionRemoveButton.classList.add('button')
  selectedOptionRemoveButton.classList.add(
    'ytr-mult-select__selected-option-remove',
  )
  selectedOptionRemoveButton.onclick = () => {
    selectedOptions.removeChild(selectedOption)
    optionInput.checked = false
  }
  selectedOption.appendChild(selectedOptionRemoveButton)

  const removeIcon = document.createElement('img')
  removeIcon.src = icons.x()
  selectedOptionRemoveButton.appendChild(removeIcon)

  selectedOptions.appendChild(selectedOption)
}

export function createMultSelect(
  label: string,
  name: string,
  placeholder = '',
  options: MultSelectOption[],
): HTMLDivElement {
  const multSelectWrapper = document.createElement('div')
  multSelectWrapper.setAttribute('data-type', 'mult-select')
  multSelectWrapper.setAttribute('data-name', name)
  multSelectWrapper.setAttribute(
    'data-default-value',
    options
      .map((option) => {
        return option.value
      })
      .join(','),
  )
  multSelectWrapper.classList.add('ytr-input-wrapper')
  multSelectWrapper.classList.add('ytr-mult-select-wrapper')

  const multSelectLabel = document.createElement('label')
  multSelectLabel.classList.add('ytr-input__label')
  multSelectLabel.classList.add('ytr-mult-select__label')
  multSelectLabel.setAttribute('for', name)
  multSelectLabel.innerHTML = label
  multSelectWrapper.appendChild(multSelectLabel)

  const multSelect = document.createElement('div')
  multSelect.classList.add('ytr-mult-select')
  multSelectWrapper.appendChild(multSelect)

  const multSelectInput = document.createElement('input')
  multSelectInput.classList.add('ytr-input')
  multSelectInput.classList.add('ytr-mult-select__input')
  multSelectInput.type = 'text'
  multSelectInput.name = name
  multSelectInput.placeholder = placeholder
  multSelectInput.autocomplete = 'off'
  multSelect.appendChild(multSelectInput)

  const multSelectOptions = document.createElement('ul')
  multSelectOptions.classList.add('ytr-mult-select__options')
  multSelect.appendChild(multSelectOptions)

  window.addEventListener('resize', () => {
    multSelectOptions.style.maxWidth = `${multSelect.offsetWidth}px`
  })

  const multSelectSelectedOptions = document.createElement('div')
  multSelectSelectedOptions.classList.add('ytr-mult-select__selected-options')
  multSelect.appendChild(multSelectSelectedOptions)

  options.forEach((option) => {
    const multSelectOption = document.createElement('li')
    multSelectOption.classList.add('ytr-mult-select__option')

    const multSelectOptionInput = document.createElement('input')
    multSelectOptionInput.type = 'checkbox'
    multSelectOptionInput.name = name
    multSelectOptionInput.value = option.value
    Object.assign(multSelectOptionInput, { 'data-label': option.label })
    multSelectOptionInput.checked = option.checked || false
    multSelectOption.appendChild(multSelectOptionInput)

    if (option.checked) {
      createSelectedOption(
        multSelectOptionInput,
        multSelectSelectedOptions,
        option.label,
        option.value,
      )
    }

    const multSelectOptionCheckIcon = document.createElement('img')
    multSelectOptionCheckIcon.src = icons.check()
    multSelectOptionCheckIcon.classList.add('ytr-mult-select__option-check')
    multSelectOption.appendChild(multSelectOptionCheckIcon)

    const multSelectOptionSpan = document.createElement('span')
    multSelectOptionSpan.classList.add('ytr-mult-select__option-label')
    multSelectOptionSpan.innerHTML = option.label
    multSelectOption.appendChild(multSelectOptionSpan)
    multSelectOption.onclick = () => {
      const isChecked = !multSelectOptionInput.checked

      if (isChecked) {
        // TODO(phase-2): the value is interpolated without CSS.escape.
        multSelectSelectedOptions
          .querySelectorAll(`div[value="${option.value}"]`)
          .forEach((input) => {
            multSelectSelectedOptions.removeChild(input)
          })
      } else {
        createSelectedOption(
          multSelectOptionInput,
          multSelectSelectedOptions,
          option.label,
          option.value,
        )
      }
    }

    multSelectOptions.appendChild(multSelectOption)
  })

  const multSelectOptionsEmpty = document.createElement('li')
  multSelectOptionsEmpty.classList.add('ytr-mult-select__empty')
  multSelectOptionsEmpty.innerHTML = 'No results found.'
  multSelectOptions.appendChild(multSelectOptionsEmpty)

  multSelectWrapper.addEventListener('reset', () => {
    multSelectOptions.querySelectorAll('li').forEach((option) => {
      option.hidden = false
    })

    multSelectSelectedOptions.innerHTML = ''

    options
      .filter((option) => {
        return option.checked
      })
      .forEach((option) => {
        // TODO(phase-2): the value is interpolated without CSS.escape.
        const multSelectOptionInput =
          multSelectOptions.querySelector<HTMLInputElement>(
            `input[value="${option.value}"]`,
          )
        if (!multSelectOptionInput) return

        multSelectOptionInput.checked = true

        createSelectedOption(
          multSelectOptionInput,
          multSelectSelectedOptions,
          option.label,
          option.value,
        )
      })
  })

  window.addEventListener('click', (event) => {
    if (
      !!multSelect.getAttribute('active') &&
      !multSelect.contains(event.target as Node | null)
    ) {
      multSelect.setAttribute('active', 'false')
    }
  })

  window.addEventListener('keydown', (event) => {
    if (
      event.key === 'Escape' &&
      multSelect.getAttribute('active') === 'true'
    ) {
      multSelect.setAttribute('active', 'false')
      multSelectInput.blur()
      event.preventDefault()
    }
  })

  multSelectInput.addEventListener('focus', () => {
    multSelectOptions.style.maxWidth = `${multSelect.offsetWidth}px`
    multSelect.setAttribute('active', 'true')
  })

  multSelectInput.addEventListener('keyup', () => {
    const value = multSelectInput.value.toLowerCase()
    const items = multSelectOptions.querySelectorAll('li')

    items.forEach((item) => {
      // TODO(phase-2): throws on the empty-state item, which has no span.
      const label = item.querySelector('span')!.innerHTML.toLowerCase()

      item.hidden = !label.includes(value)
    })
  })

  return multSelectWrapper
}
