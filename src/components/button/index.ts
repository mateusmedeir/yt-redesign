import { redirectToEndpoint } from '../../features/sidebar/endpoint'

export type ButtonVariant = '' | 'default' | 'primary' | 'accent' | 'ghost'

interface ButtonBaseOptions {
  iconColor?: 'white' | 'black'
  variant?: ButtonVariant
  type?: 'button' | 'submit'
  form?: string
  autofocus?: boolean
  className?: string | null
  ariaLabel?: string | null
  title?: string | null
  href?: string | null
  onclick?: ((event: MouseEvent) => void) | null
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
    form = null,
    autofocus = false,
    className = null,
    ariaLabel = null,
    title = null,
    href = null,
    onclick = null,
  } = options

  const button = document.createElement('button')
  button.type = type
  if (form) button.setAttribute('form', form)
  button.toggleAttribute('autofocus', autofocus)
  button.classList.add('ytr-button-base')
  button.classList.add('ytr-button')
  button.setAttribute('variant', variant)
  button.setAttribute('size', options.size ?? 'medium')
  if (ariaLabel) button.setAttribute('aria-label', ariaLabel)
  if (title) button.title = title

  if (className) {
    button.classList.add(className)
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

  button.onclick = (event) => {
    if (type === 'button') event.preventDefault()
    if (onclick) onclick(event)
    if (href) void redirectToEndpoint(href)
  }

  return button
}
