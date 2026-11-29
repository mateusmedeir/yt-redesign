export function pressEnter(input: HTMLInputElement): void {
  const keydown = new KeyboardEvent('keydown', {
    key: 'Enter',
    bubbles: true,
    cancelable: true,
  })
  if (!input.dispatchEvent(keydown)) return

  const defaultButton = Array.from(
    input.form!.querySelectorAll('button'),
  ).find((button) => button.type === 'submit')
  if (!defaultButton?.disabled) defaultButton?.click()
}
