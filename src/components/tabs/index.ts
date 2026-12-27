import { createHtmlElement } from '../../utils/dom'

interface TabOption {
  label: string
  value: string
  checked?: boolean
}

export function selectTab(root: ParentNode, value: string): void {
  root.querySelectorAll<HTMLInputElement>('.ytr-tabs input').forEach((input) => {
    if (input.value === value) input.checked = true
  })
}

export function createTabs({
  name,
  options,
}: {
  name: string
  options: TabOption[]
}): HTMLUListElement {
  const tabs = createHtmlElement('ul', 'ytr-tabs')

  options.forEach((option, index) => {
    const tabOption = createHtmlElement('li', 'ytr-tabs__option')

    const tabOptionInput = document.createElement('input')
    tabOptionInput.type = 'radio'
    tabOptionInput.name = name
    tabOptionInput.value = option.value
    tabOptionInput.checked = !!option.checked
    tabOption.appendChild(tabOptionInput)

    const tabOptionSpan = document.createElement('span')
    tabOptionSpan.textContent = option.label
    tabOption.appendChild(tabOptionSpan)

    tabs.appendChild(tabOption)

    if (index < options.length - 1) {
      tabs.appendChild(
        createHtmlElement('hr', 'ytr-divider--vertical ytr-divider--tabs'),
      )
    }
  })

  return tabs
}
