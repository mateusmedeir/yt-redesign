export interface TabOption {
  label: string
  value: string
  checked?: boolean
  onClick?: (event: MouseEvent) => void
}

export function selectTab(root: ParentNode, value: string): void {
  const input = root.querySelector<HTMLInputElement>(
    `.ytr-tabs input[value="${CSS.escape(value)}"]`,
  )
  if (input) input.checked = true
}

export function createTabs({
  name,
  options,
}: {
  name: string
  options: TabOption[]
}): HTMLUListElement {
  const tabs = document.createElement('ul')
  tabs.classList.add('ytr-tabs')

  options.forEach((option, index) => {
    const tabOption = document.createElement('li')
    tabOption.classList.add('ytr-tabs__option')

    const tabOptionInput = document.createElement('input')
    tabOptionInput.type = 'radio'
    tabOptionInput.name = name
    tabOptionInput.value = option.value
    Object.assign(tabOptionInput, { 'data-label': option.label })
    tabOptionInput.checked = !!option.checked
    tabOption.appendChild(tabOptionInput)
    tabOptionInput.onclick = (event) => {
      if (option.onClick) {
        option.onClick(event)
      }
    }

    const tabOptionSpan = document.createElement('span')
    tabOptionSpan.textContent = option.label
    tabOption.appendChild(tabOptionSpan)

    tabs.appendChild(tabOption)

    if (index < options.length - 1) {
      const divider = document.createElement('hr')
      divider.classList.add('ytr-divider--vertical')
      divider.classList.add('ytr-divider--tabs')
      tabs.appendChild(divider)
    }
  })

  return tabs
}
