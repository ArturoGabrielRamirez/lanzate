import type { Heading } from '@/features/legal/utils/parse-headings';

import type { ReactNode } from 'react';

/** A `##` heading with the `###` headings that follow it. */
export interface MarkdownOutlineSection {
    h2: Heading;
    children: Heading[];
}

export interface MarkdownEditorLabels {
    /** Title of the section index shown next to the text box. */
    sections: string;
    previewButton: string;
    previewDialogTitle: string;
    previewDialogDescription: string;
    /** Title of the heading index inside the preview dialog. */
    previewContents: string;
}

export interface MarkdownEditorProps {
    value: string;
    onChange: (value: string) => void;
    labels: MarkdownEditorLabels;
    placeholder?: string;
    disabled?: boolean;
    textareaId?: string;
    textareaTestId?: string;
    /** Classes of the outer column (e.g. `flex-1 min-h-0` to take the space left by the page). */
    className?: string;
    /** Classes of the bordered editor box (its height, e.g. `h-[calc(100vh-24rem)]` or `flex-1`). */
    editorClassName?: string;
    /** Left side of the footer: character count, markdown hint, guide toggle. */
    footerStart?: ReactNode;
    /** Right side of the footer, after the preview button: the screen's own publish button. */
    actions?: ReactNode;
    /** Rendered below the footer (e.g. the markdown guide panel). */
    children?: ReactNode;
}
