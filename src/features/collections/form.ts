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
  maxCharacters,
  refine,
  required,
  type Rule,
  type Schema,
} from '../../utils/form-validation'
import { buildCollectionChannels, updateCollectionChannels } from './channels'
import { collectionsState, isNameTaken } from './state'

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

export type CollectionIntent = 'create' | 'update'

export function resolveCollectionChannels(
  form: ReturnType<typeof readCollectionForm>,
  intent: CollectionIntent,
) {
  const stored = collectionsState.collections?.[form.oldName]
  return intent === 'update' && stored
    ? updateCollectionChannels(stored, form.offeredChannels, form.channels)
    : buildCollectionChannels(form.channels)
}

interface CollectionFormValues {
  'collection-name': string
  'collection-channels': {
    selected: readonly string[]
    resolved: readonly string[]
  }
}

interface CollectionFormContext {
  oldName: string
}

function unlessUnchanged(
  rule: Rule<string, CollectionFormContext>,
): Rule<string, CollectionFormContext> {
  return refine(
    (rawName, context) =>
      rawName === context.oldName || rule.check(rawName, context),
    rule.message,
  )
}

const collectionSchema: Schema<CollectionFormValues, CollectionFormContext> = {
  'collection-name': [
    required('Collection name is required'),
    unlessUnchanged(
      maxCharacters(
        MAX_COLLECTION_NAME_LENGTH,
        `Collection name must be ${MAX_COLLECTION_NAME_LENGTH} characters or fewer`,
      ),
    ),
    refine(
      (rawName, { oldName }) =>
        rawName === oldName || !isNameTaken(rawName.trim(), oldName),
      'A collection with this name already exists',
    ),
  ],
  'collection-channels': [
    refine(
      ({ selected, resolved }) => selected.length > 0 || resolved.length > 0,
      'Select at least one channel',
    ),
    refine(
      ({ resolved }) => resolved.length > 0,
      'The selected channels are not loaded on this page',
    ),
  ],
}

export function bindCollectionValidation(
  form: HTMLFormElement,
  intent: CollectionIntent,
): FormValidator {
  return bindFormValidation(form, {
    schema: collectionSchema,
    read: (element) => {
      const values = readCollectionForm(element)
      return {
        values: {
          'collection-name': values.rawName,
          'collection-channels': {
            selected: values.channels.map((channel) => channel.value),
            resolved: Object.keys(resolveCollectionChannels(values, intent)),
          },
        },
        context: { oldName: values.oldName },
      }
    },
  })
}
