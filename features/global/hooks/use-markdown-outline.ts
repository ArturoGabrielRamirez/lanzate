import { useState } from 'react';

import type { MarkdownOutlineSection } from '@/features/global/types/markdown-editor.types';
import { parseHeadings } from '@/features/legal/utils/parse-headings';

import type { RefObject } from 'react';

/**
 * Section index of a markdown text box: `##` headings with their `###` children, which section
 * is open, and `jumpToHeading` to move the cursor and the scroll of the textarea to a heading.
 */
export function useMarkdownOutline(content: string, textareaRef: RefObject<HTMLTextAreaElement | null>) {
    const [openSection, setOpenSection] = useState<string | null>(null);

    const headings = parseHeadings(content);

    const sections = headings.reduce<MarkdownOutlineSection[]>((acc, h) => {
        if (h.level === 2) {
            acc.push({ h2: h, children: [] });
        } else if (h.level === 3 && acc.length > 0) {
            acc[acc.length - 1].children.push(h);
        }
        return acc;
    }, []);

    function toggleSection(slug: string) {
        setOpenSection((prev) => (prev === slug ? null : slug));
    }

    // Scrolls the textarea to the line that contains the given heading.
    // Uses the scrollHeight trick: temporarily set the DOM value to the content
    // up to the target char so the browser computes the exact pixel offset,
    // accounting for word-wrap. Restored synchronously before any repaint.
    function jumpToHeading(headingLine: number) {
        const lines = content.split('\n');
        const lineIndex = headingLine - 1;
        if (lineIndex < 0 || lineIndex >= lines.length || !textareaRef.current) return;

        const textarea = textareaRef.current;
        const charIndex = lines.slice(0, lineIndex).reduce((acc, line) => acc + line.length + 1, 0);

        const saved = textarea.value;
        textarea.value = saved.slice(0, charIndex);
        const targetScrollTop = textarea.scrollHeight;
        textarea.value = saved;

        textarea.focus();
        textarea.setSelectionRange(charIndex, charIndex + lines[lineIndex].length);
        // Small negative offset so the heading isn't flush at the top edge
        textarea.scrollTop = Math.max(0, targetScrollTop - 48);
    }

    return { headings, sections, openSection, toggleSection, jumpToHeading };
}
