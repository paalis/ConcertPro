import { createExampleProject } from '../model/example';
import { openProject } from '../store/session';

export async function openExample(): Promise<void> {
  await openProject(createExampleProject());
}
