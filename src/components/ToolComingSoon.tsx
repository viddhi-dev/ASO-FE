import { Construction } from 'lucide-react';
import type { Tool } from '@/lib/tools';
import { EmptyState, Panel } from './ui';

/** Placeholder card for a tool page whose tool is not built yet. Unused since Phase 2 replaced it on the Tool 2 page. */
export function ToolComingSoon({ tool, message }: { tool: Tool; message: string }) {
  return (
    <div className="relative mx-auto mt-12 max-w-3xl">
      <Panel
        label={
          <>
            <tool.icon className="size-3.5" aria-hidden /> {tool.title}
          </>
        }
      >
        <EmptyState icon={<Construction className="size-8 text-disabled" aria-hidden />} title="Coming soon" message={message} />
      </Panel>
    </div>
  );
}
