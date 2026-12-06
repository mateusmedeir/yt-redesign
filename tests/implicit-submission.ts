export function pressEnter(input: HTMLInputElement): void {
  const keydown = new KeyboardEvent('keydown', {
    key: 'Enter',
    bubbles: true,
    cancelable: true,
  })
  if (!input.dispatchEvent(keydown)) return

  const defaultButton = Array.from(input.form!.elements).find(
    (element): element is HTMLButtonElement =>
      element instanceof HTMLButtonElement && element.type === 'submit',
  )
  if (!defaultButton?.disabled) defaultButton?.click()
}
