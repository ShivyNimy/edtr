import { createTemplateProject } from '@/lib/templates';
import type { Project } from '@/types/editor';

export function createSampleProject(): Project {
  return createTemplateProject('weekend-highlight');
}
