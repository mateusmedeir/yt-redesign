import { getInputValue } from '../../components/input'
import {
  getMultSelectOptionValues,
  getMultSelectValue,
} from '../../components/mult-select'

export function readCollectionForm(form: Element) {
  const nameField = form.querySelector("[data-name='collection-name']")!
  const channelsField = form.querySelector(
    "[data-name='collection-channels']",
  )!
  const { value: name, defaultValue: oldName } = getInputValue(nameField)
  return {
    name: name.trim(),
    oldName: oldName ?? '',
    channels: getMultSelectValue(channelsField).value,
    offeredChannels: getMultSelectOptionValues(channelsField),
  }
}
