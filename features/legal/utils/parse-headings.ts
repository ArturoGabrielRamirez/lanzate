/** `line` is the 1-based line number of the heading in the markdown source. */
export type Heading = { text: string; slug: string; level: 2 | 3; line: number };

type SourceHeading = { text: string; slug: string; level: 1 | 2 | 3; line: number };

export function slugify(text: string): string {
    return text
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-');
}

/**
 * Walks every h1/h2/h3 of the markdown source (skipping fenced code blocks) and
 * assigns each one a slug that is unique within the document: repeated titles
 * get `-2`, `-3`, … appended. Slugs are keyed to the heading's source line so
 * the editor index, the preview and the renderer's DOM ids always agree.
 */
export function collectHeadings(markdown: string): SourceHeading[] {
    const headings: SourceHeading[] = [];
    const used = new Set<string>();
    let inFence = false;

    markdown.split('\n').forEach((rawLine, index) => {
        const line = rawLine.replace(/\r$/, '');
        if (/^\s*(```|~~~)/.test(line)) {
            inFence = !inFence;
            return;
        }
        if (inFence) return;

        const match = line.match(/^(#{1,3}) (.+)/);
        if (!match) return;

        const text = match[2].trim();
        const base = slugify(text);
        let slug = base;
        let suffix = 2;
        while (used.has(slug)) {
            slug = `${base}-${suffix}`;
            suffix += 1;
        }
        used.add(slug);

        headings.push({ text, slug, level: match[1].length as 1 | 2 | 3, line: index + 1 });
    });

    return headings;
}

/** h2 and h3 headings, used for tables of contents. */
export function parseHeadings(markdown: string): Heading[] {
    return collectHeadings(markdown)
        .filter((h): h is SourceHeading & { level: 2 | 3 } => h.level !== 1)
        .map(({ text, slug, level, line }) => ({ text, slug, level, line }));
}

/** Source line (1-based) → unique slug, for every h1/h2/h3. Used by the markdown renderer. */
export function headingSlugsByLine(markdown: string): Map<number, string> {
    return new Map(collectHeadings(markdown).map((h) => [h.line, h.slug]));
}
