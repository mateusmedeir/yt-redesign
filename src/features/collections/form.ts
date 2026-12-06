import { createForm } from '../../components/form'
import type { FormValidationOptions } from '../../components/form/validation'
import { createInput, getInputValue } from '../../components/input'
import {
  createMultSelect,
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
import { type ChannelData, collectionsState, isNameTaken } from './state'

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

export interface CollectionSubmission {
  name: string
  rawName: string
  oldName: string
  channels: Record<string, ChannelData>
}

interface CollectionFormContext {
  oldName: string
  submission: CollectionSubmission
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

export function collectionValidation(
  intent: CollectionIntent,
): FormValidationOptions<CollectionFormValues, CollectionFormContext> {
  return {
    schema: collectionSchema,
    read: (form) => {
      const values = readCollectionForm(form)
      const channels = resolveCollectionChannels(values, intent)
      return {
        values: {
          'collection-name': values.rawName,
          'collection-channels': {
            selected: values.channels.map((channel) => channel.value),
            resolved: Object.keys(channels),
          },
        },
        context: {
          oldName: values.oldName,
          submission: {
            name: values.name,
            rawName: values.rawName,
            oldName: values.oldName,
            channels,
          },
        },
      }
    },
  }
}

export function createCollectionForm({
  intent,
  collection,
  onSubmit,
}: {
  intent: CollectionIntent
  collection?: [string, Record<string, ChannelData>]
  onSubmit: (submission: CollectionSubmission) => void
}): HTMLFormElement {
  const nameInput = createInput({
    label: 'Name',
    name: 'collection-name',
    placeholder: 'Ex: Gaming',
    defaultValue: collection?.[0],
  })

  const channelsMultSelect = createMultSelect(
    'Channels',
    'collection-channels',
    'Search channels',
    Object.keys(collectionsState.subscribedChannels).map((channel) => ({
      label: channel,
      value: channel,
      checked: !!collection?.[1][channel],
    })),
  )

  return createForm({
    fields: [nameInput, channelsMultSelect],
    validation: collectionValidation(intent),
    onSubmit: (_values, { submission }) => onSubmit(submission),
  })
}
