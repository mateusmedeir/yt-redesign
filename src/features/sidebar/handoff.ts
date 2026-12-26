import { writeCollectionsPageHandoff } from '../../storage/handoff'

export async function openCollectionsTab(): Promise<void> {
  await writeCollectionsPageHandoff()
}
