import type * as React from 'react';

export interface DetailActionsCardProps {
  /** Mono title in the header strip. */
  title: React.ReactNode;
  /** The buttons, stacked. They fill the width and align their content to the start. */
  children: React.ReactNode;
  /** Dialogs and other things the buttons open. Rendered outside the card, so its edges do not clip them. */
  dialogs?: React.ReactNode;
  className?: string;
}
