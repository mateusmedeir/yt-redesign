import { icons } from '../../utils/assets'
import { createHtmlElement, createIconImage } from '../../utils/dom'
import { createDomId } from '../../utils/dom-id'
import { setHook } from '../../utils/hooks'
import { createButton } from '../button'
import { createFieldError, registerFieldReader } from '../form/field-errors'
import { FIELD_CONTROL_HOOK, RESET_HOOK } from '../form/hooks'
import { VALIDATION_FOCUS_EVENT } from '../form/validation'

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
  const serializedDefault = multSelectWrapper.getAttribute('data-default-value')
  const defaultValue: string[] = serializedDefault
    ? JSON.parse(serializedDefault)
    : []

  return {
    value: selectedValues,
    defaultValue,
  }
}

function createSelectedOption(
  optionInput: HTMLInputElement,
  selectedOptions: HTMLElement,
  label: string,
  value: string,
): void {
  const selectedOption = createHtmlElement(
    'div',
    'ytr-mult-select__selected-option',
  )
  selectedOption.setAttribute('value', value)

  const selectedOptionLabel = createHtmlElement(
    'span',
    'ytr-mult-select__selected-option-label',
  )
  selectedOptionLabel.textContent = label
  selectedOption.appendChild(selectedOptionLabel)

  const selectedOptionRemoveButton = createButton({
    icon: icons.x(),
    iconColor: 'black',
    ariaLabel: `Remove ${label}`,
    variant: 'ghost',
    size: 'icon',
    className: 'ytr-mult-select__selected-option-remove',
    onclick: () => {
      selectedOptions.removeChild(selectedOption)
      optionInput.checked = false
      optionInput.dispatchEvent(new Event('input', { bubbles: true }))
    },
  })
  selectedOption.appendChild(selectedOptionRemoveButton)

  selectedOptions.appendChild(selectedOption)
}

export function createMultSelect(
  label: string,
  name: string,
  placeholder = '',
  options: MultSelectOption[],
  signal?: AbortSignal,
): HTMLDivElement {
  const multSelectWrapper = createHtmlElement(
    'div',
    'ytr-input-wrapper ytr-mult-select-wrapper',
  )
  multSelectWrapper.setAttribute('data-type', 'mult-select')
  multSelectWrapper.setAttribute('data-name', name)
  multSelectWrapper.setAttribute(
    'data-default-value',
    JSON.stringify(
      options.filter((option) => option.checked).map((option) => option.value),
    ),
  )
  setHook(multSelectWrapper, RESET_HOOK)

  const searchInputId = createDomId(name)

  const multSelectLabel = createHtmlElement(
    'label',
    'ytr-input__label ytr-mult-select__label',
  )
  multSelectLabel.htmlFor = searchInputId
  multSelectLabel.textContent = label
  multSelectWrapper.appendChild(multSelectLabel)

  const multSelect = createHtmlElement('div', 'ytr-mult-select')
  multSelectWrapper.appendChild(multSelect)

  const multSelectInput = createHtmlElement(
    'input',
    'ytr-input ytr-mult-select__input',
  )
  multSelectInput.id = searchInputId
  multSelectInput.type = 'text'
  multSelectInput.placeholder = placeholder
  multSelectInput.autocomplete = 'off'
  setHook(multSelectInput, FIELD_CONTROL_HOOK)
  multSelectInput.setAttribute('aria-haspopup', 'listbox')
  multSelectInput.setAttribute('aria-expanded', 'false')
  multSelect.appendChild(multSelectInput)

  const multSelectOptions = createHtmlElement('ul', 'ytr-mult-select__options')
  multSelect.appendChild(multSelectOptions)

  window.addEventListener(
    'resize',
    () => {
      multSelectOptions.style.maxWidth = `${multSelect.offsetWidth}px`
    },
    { signal },
  )

  const multSelectSelectedOptions = createHtmlElement(
    'div',
    'ytr-mult-select__selected-options',
  )
  multSelect.appendChild(multSelectSelectedOptions)

  options.forEach((option) => {
    const multSelectOption = createHtmlElement('li', 'ytr-mult-select__option')

    const multSelectOptionInput = document.createElement('input')
    multSelectOptionInput.type = 'checkbox'
    multSelectOptionInput.name = name
    multSelectOptionInput.value = option.value
    Object.assign(multSelectOptionInput, { 'data-label': option.label })
    multSelectOptionInput.defaultChecked = option.checked || false
    multSelectOption.appendChild(multSelectOptionInput)

    if (option.checked) {
      createSelectedOption(
        multSelectOptionInput,
        multSelectSelectedOptions,
        option.label,
        option.value,
      )
    }

    const multSelectOptionCheckIcon = createIconImage(
      icons.check(),
      'ytr-mult-select__option-check',
    )
    multSelectOption.appendChild(multSelectOptionCheckIcon)

    const multSelectOptionSpan = createHtmlElement(
      'span',
      'ytr-mult-select__option-label',
    )
    multSelectOptionSpan.textContent = option.label
    multSelectOption.appendChild(multSelectOptionSpan)
    multSelectOption.onclick = () => {
      const isChecked = !multSelectOptionInput.checked

      if (isChecked) {
        multSelectSelectedOptions
          .querySelectorAll(`div[value="${CSS.escape(option.value)}"]`)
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

  const multSelectOptionsEmpty = createHtmlElement(
    'li',
    'ytr-mult-select__empty',
  )
  multSelectOptionsEmpty.textContent = 'No results found.'
  multSelectOptions.appendChild(multSelectOptionsEmpty)

  multSelectWrapper.appendChild(createFieldError(name))
  registerFieldReader(multSelectWrapper, () =>
    Array.from(
      multSelectWrapper.querySelectorAll<HTMLInputElement>(
        '.ytr-mult-select__option input:checked',
      ),
      (input) => input.value,
    ),
  )

  multSelectInput.addEventListener('input', (event) => event.stopPropagation())

  const setOptionsOpen = (open: boolean) => {
    multSelect.setAttribute('active', String(open))
    multSelectInput.setAttribute('aria-expanded', String(open))
  }

  multSelectWrapper.addEventListener('reset', () => {
    multSelectInput.value = ''
    setOptionsOpen(false)
    multSelectOptions.querySelectorAll('li').forEach((option) => {
      option.hidden = false
    })

    multSelectSelectedOptions.replaceChildren()

    options.forEach((option) => {
      const multSelectOptionInput =
        multSelectOptions.querySelector<HTMLInputElement>(
          `input[value="${CSS.escape(option.value)}"]`,
        )
      if (!multSelectOptionInput) return

      multSelectOptionInput.checked = !!option.checked
      if (!option.checked) return

      createSelectedOption(
        multSelectOptionInput,
        multSelectSelectedOptions,
        option.label,
        option.value,
      )
    })
  })

  const clicksInsideMultSelect = new WeakSet<Event>()
  multSelect.addEventListener('click', (event) =>
    clicksInsideMultSelect.add(event),
  )
  window.addEventListener(
    'click',
    (event) => {
      if (
        multSelect.getAttribute('active') === 'true' &&
        !clicksInsideMultSelect.has(event)
      ) {
        setOptionsOpen(false)
      }
    },
    { signal },
  )

  window.addEventListener(
    'keydown',
    (event) => {
      if (
        event.key === 'Escape' &&
        multSelect.getAttribute('active') === 'true'
      ) {
        setOptionsOpen(false)
        multSelectInput.blur()
        event.preventDefault()
      }
    },
    { signal },
  )

  multSelectOptions.addEventListener('keydown', (event) => {
    if (event.isComposing || event.key !== 'Enter') return
    if (
      event.target instanceof HTMLInputElement &&
      event.target.type === 'checkbox'
    )
      event.preventDefault()
  })

  const openOptions = () => {
    multSelectOptions.style.maxWidth = `${multSelect.offsetWidth}px`
    setOptionsOpen(true)
  }

  let focusedByValidation = false
  multSelectInput.addEventListener(VALIDATION_FOCUS_EVENT, () => {
    focusedByValidation = true
    multSelectInput.focus()
    focusedByValidation = false
  })
  multSelectInput.addEventListener('focus', () => {
    if (!focusedByValidation) openOptions()
  })
  multSelectInput.addEventListener('click', openOptions)
  multSelectInput.addEventListener('input', openOptions)

  multSelectInput.addEventListener('keydown', (event) => {
    if (event.isComposing) return
    if (event.key === 'Enter') event.preventDefault()
    if (event.key === 'ArrowDown') openOptions()
  })

  multSelectInput.addEventListener('keyup', () => {
    const value = multSelectInput.value.toLowerCase()
    const items = multSelectOptions.querySelectorAll<HTMLLIElement>(
      '.ytr-mult-select__option',
    )

    items.forEach((item) => {
      const label = item.textContent.toLowerCase()

      item.hidden = !label.includes(value)
    })
  })

  return multSelectWrapper
}
