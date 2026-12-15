import type { ReactNode } from 'react';
import { Checkbox, Stack, Text } from '@mantine/core';
import { setDone, useStore } from '../state/store';

interface Props {
  id: string;
  label: ReactNode;
  detail?: ReactNode;
  /** Called after the box is ticked or unticked. */
  onToggle?: (checked: boolean) => void;
}

/** A tick box bound to the saved progress by id. */
export function CheckRow({ id, label, detail, onToggle }: Props) {
  const done = !!useStore().done[id];
  return (
    <Checkbox
      id={`chk-${id}`}
      checked={done}
      onChange={(e) => {
        setDone(id, e.currentTarget.checked);
        onToggle?.(e.currentTarget.checked);
      }}
      size="md"
      styles={{ body: { alignItems: 'flex-start' } }}
      label={
        <Stack gap={0}>
          <Text fw={600} className={done ? 'done-text' : undefined}>
            {label}
          </Text>
          {detail && (
            <Text size="sm" c="dark.2">
              {detail}
            </Text>
          )}
        </Stack>
      }
    />
  );
}
