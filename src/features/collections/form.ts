import * as v from 'valibot'

import { createForm } from '../../components/form'
import { createInput } from '../../components/input'
import { createMultSelect } from '../../components/mult-select'
import { required } from '../../utils/form-validation'
import {
  buildCollectionChannels,
  getStoredChannelsNotOffered,
  updateCollectionChannels,
} from './channels'
import { type ChannelData, collectionsState, isNameTaken } from './state'

const MAX_COLLECTION_NAME_LENGTH = 100

export type CollectionIntent = 'create' | 'update'

export interface CollectionSubmission {
  name: string
  rawName: string
  oldName: string
  channels: Record<string, ChannelData>
}

export function createCollectionForm({
  intent,
  collection,
  onSubmit,
  signal,
}: {
  intent: CollectionIntent
  collection?: [string, Record<string, ChannelData>]
  onSubmit: (submission: CollectionSubmission) => void
  signal?: AbortSignal
}): HTMLFormElement {
  const oldName = collection?.[0] ?? ''
  const offeredChannels = Object.keys(collectionsState.subscribedChannels)

  const storedCollection = () =>
    intent === 'update' ? collectionsState.collections?.[oldName] : undefined

  const resolveChannels = (selected: readonly string[]) => {
    const stored = storedCollection()
    const channels = selected.map((value) => ({ value }))
    return stored
      ? updateCollectionChannels(stored, offeredChannels, channels)
      : buildCollectionChannels(channels)
  }

  const hasUnlistedStoredChannels = () => {
    const stored = storedCollection()
    return stored
      ? getStoredChannelsNotOffered(stored, offeredChannels).length > 0
      : false
  }

  const isUnchanged = (rawName: string) => rawName === oldName

  const schema = v.object({
    'collection-name': v.pipe(
      v.string(),
      required('Collection name is required'),
      v.check(
        (rawName) =>
          isUnchanged(rawName) ||
          [...rawName.trim()].length <= MAX_COLLECTION_NAME_LENGTH,
        `Collection name must be ${MAX_COLLECTION_NAME_LENGTH} characters or fewer`,
      ),
      v.check(
        (rawName) =>
          isUnchanged(rawName) || !isNameTaken(rawName.trim(), oldName),
        'A collection with this name already exists',
      ),
    ),
    'collection-channels': v.pipe(
      v.array(v.string()),
      v.check(
        (selected) => selected.length > 0 || hasUnlistedStoredChannels(),
        'Select at least one channel',
      ),
      v.transform((selected) => resolveChannels(selected)),
      v.check(
        (channels) => Object.keys(channels).length > 0,
        'The selected channels are not loaded on this page',
      ),
    ),
  })

  return createForm({
    fields: [
      createInput({
        label: 'Name',
        name: 'collection-name',
        placeholder: 'Ex: Gaming',
        defaultValue: collection?.[0],
      }),
      createMultSelect(
        'Channels',
        'collection-channels',
        'Search channels',
        offeredChannels.map((channel) => ({
          label: channel,
          value: channel,
          checked: !!collection?.[1][channel],
        })),
        signal,
      ),
    ],
    schema,
    onSubmit: (values) => {
      const rawName = values['collection-name']
      onSubmit({
        name: rawName.trim(),
        rawName,
        oldName,
        channels: values['collection-channels'],
      })
    },
  })
}
