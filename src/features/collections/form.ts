import { getInputValue } from '../../components/input'
import { getMultSelectValue } from '../../components/mult-select'

export function readCollectionForm(form: Element) {
  const nameField = form.querySelector("[data-name='collection-name']")!
  const channelsField = form.querySelector(
    "[data-name='collection-channels']",
  )!
  const { value: name, defaultValue: oldName } = getInputValue(nameField)
  return {
    name,
    oldName: oldName ?? '',
    channels: getMultSelectValue(channelsField).value,
  }
}
