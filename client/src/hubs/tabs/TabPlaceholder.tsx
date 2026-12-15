import { EmptyState } from '../../components';

/** What a tab the server lists but the client has no component for shows. */
export function TabPlaceholder({
  tab,
  skill,
  will,
}: {
  tab: string;
  skill: string;
  will?: string;
}) {
  return (
    <EmptyState
      title={`The ${tab} tab is not built yet`}
      description={will ? `For ${skill} it will show ${will}.` : undefined}
    />
  );
}
