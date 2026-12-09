import type { RouteObject } from 'react-router-dom';
import type { IconName } from '@/components/Icon';
import { flipbookTool } from '@/tools/flipbook';

/**
 * Every tool on the platform is one entry here. To add a tool:
 *   1. Create src/tools/<tool-id>/index.tsx exporting a ToolDefinition.
 *   2. Add it to `tools` below. The sidebar, overview page and routes pick it up.
 * See README.md → "Adding a tool".
 */
export interface ToolDefinition {
  id: string;
  name: string;
  /** One sentence: what the tool does, for the overview page. */
  summary: string;
  icon: IconName;
  /** Base path, e.g. "/flipbooks". */
  path: string;
  /** Child routes, relative to `path`. */
  routes: RouteObject[];
}

export const tools: ToolDefinition[] = [flipbookTool];
