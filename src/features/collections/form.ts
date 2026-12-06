import {
  bindFormValidation,
  type FormValidator,
} from '../../components/form/validation'
import { getInputValue } from '../../components/input'
import {
  getMultSelectOptionValues,
  getMultSelectValue,
} from '../../components/mult-select'
import {
  maxLength,
  minItems,
  refine,
  required,
  type Schema,
} from '../../utils/form-validation'
import { buildCollectionChannels, updateCollectionChannels } from './channels'
import { collectionsState, hasCollection, isNameTaken } from './state'

export const MAX_COLLECTION_NAME_LENGTH = 100

export function readCollectionForm(form: Element) {
  const nameField = form.querySelector("[data-name='collection-name']")!
  const channelsField = form.querySelector(
    "[data-name='collection-channels']",
  )!
  const { value: rawName, defaultValue: oldName } = getInputValue(nameField)
  return {
    rawName,
    name: rawName.trim(),
    oldName: oldName ?? '',
    channels: getMultSelectValue(channelsField).value,
    offeredChannels: getMultSelectOptionValues(channelsField),
  }
}

export function resolveCollectionChannels(
  form: ReturnType<typeof readCollectionForm>,
) {
  const stored = collectionsState.collections?.[form.oldName]
  return hasCollection(form.oldName) && stored
    ? updateCollectionChannels(stored, form.offeredChannels, form.channels)
    : buildCollectionChannels(form.channels)
}

interface CollectionFormValues {
  'collection-name': string
  'collection-channels': string[]
}

interface CollectionFormContext {
  oldName: string
}

const collectionSchema: Schema<CollectionFormValues, CollectionFormContext> = {
  'collection-name': [
    required('Collection name is required'),
    maxLength(
      MAX_COLLECTION_NAME_LENGTH,
      `Collection name must be ${MAX_COLLECTION_NAME_LENGTH} characters or fewer`,
    ),
    refine(
      (rawName, { oldName }) =>
        rawName === oldName || !isNameTaken(rawName.trim(), oldName),
      'A collection with this name already exists',
    ),
  ],
  'collection-channels': [
    minItems(1, 'Select at least one channel'),
  ],
}

export function bindCollectionValidation(form: HTMLFormElement): FormValidator {
  return bindFormValidation(form, {
    schema: collectionSchema,
    read: (element) => ({
      'collection-name': readCollectionForm(element).rawName,
      'collection-channels': Object.keys(
        resolveCollectionChannels(readCollectionForm(element)),
      ),
    }),
    context: (element) => ({ oldName: readCollectionForm(element).oldName }),
  })
}
