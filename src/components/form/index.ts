export function createFormContent(contents: HTMLElement[]): HTMLDivElement {
  const formContent = document.createElement('div')
  formContent.classList.add('ytr-form__content')

  contents.forEach((content) => {
    content.classList.add('ytr-form__item')
    formContent.appendChild(content)
  })

  formContent.addEventListener('reset', () => {
    contents.forEach((content) => {
      content.dispatchEvent(new Event('reset'))
    })
  })

  return formContent
}
