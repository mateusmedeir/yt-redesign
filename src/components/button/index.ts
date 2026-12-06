import { redirectToEndpoint } from '../../features/sidebar/endpoint'

export type ButtonVariant = '' | 'default' | 'primary' | 'accent' | 'ghost'

interface ButtonBaseOptions {
  iconColor?: 'white' | 'black'
  variant?: ButtonVariant
  type?: 'button' | 'submit'
  className?: string | null
  ariaLabel?: string | null
  title?: string | null
  href?: string | null
  onclick?: ((event: MouseEvent) => void) | null
  form?: HTMLElement | null
  validateForm?: ((form: HTMLElement) => boolean) | null
}

export interface TextButtonOptions extends ButtonBaseOptions {
  text: string
  icon?: string | null
  size?: 'medium' | 'small'
  textSize?: 'medium' | 'small'
}

export interface IconButtonOptions extends ButtonBaseOptions {
  size: 'icon'
  icon: string
  ariaLabel: string
  text?: never
  textSize?: never
}

export type ButtonOptions = TextButtonOptions | IconButtonOptions

export function createButton(options: ButtonOptions): HTMLButtonElement {
  const {
    icon = null,
    iconColor = 'white',
    variant = '',
    type = 'button',
    className = null,
    ariaLabel = null,
    title = null,
    href = null,
    onclick = null,
    form = null,
    validateForm = null,
  } = options
  let initialDisabled = false

  const button = document.createElement('button')
  button.type = type
  button.classList.add('ytr-button-reset')
  button.classList.add('ytr-button')
  button.setAttribute('variant', variant)
  button.setAttribute('size', options.size ?? 'medium')
  if (ariaLabel) button.setAttribute('aria-label', ariaLabel)
  if (title) button.title = title

  if (className) {
    button.classList.add(className)
  }

  if (type === 'submit' && form && validateForm) {
    initialDisabled = !validateForm(form)
    button.disabled = initialDisabled
  }

  if (icon) {
    const buttonIcon = document.createElement('img')
    buttonIcon.classList.add('ytr-button__icon')
    buttonIcon.setAttribute('data-color', iconColor)
    buttonIcon.src = icon
    buttonIcon.alt = ''
    button.appendChild(buttonIcon)
  }

  if (options.size !== 'icon') {
    button.setAttribute('text-size', options.textSize ?? 'medium')
    const buttonText = document.createElement('p')
    buttonText.classList.add('ytr-button__text')
    buttonText.textContent = options.text
    button.appendChild(buttonText)
  }

  if (type === 'submit' && form && validateForm) {
    form.addEventListener('input', () => {
      button.disabled = !validateForm(form)
    })

    form.addEventListener('reset', () => {
      button.disabled = initialDisabled
    })
  }

  button.onclick = (event) => {
    if (type === 'button') event.preventDefault()
    if (onclick) onclick(event)
    if (href) redirectToEndpoint(href)
  }

  return button
}
