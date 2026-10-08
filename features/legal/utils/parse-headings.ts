export type Heading = { text: string; slug: string; level: 2 | 3 };

export function slugify(text: string): string {
    return text
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-');
}

export function parseHeadings(markdown: string): Heading[] {
    const headings: Heading[] = [];
    for (const line of markdown.split('\n')) {
        const h3 = line.match(/^### (.+)/);
        const h2 = !h3 && line.match(/^## (.+)/);
        if (h2) headings.push({ text: h2[1].trim(), slug: slugify(h2[1].trim()), level: 2 });
        if (h3) headings.push({ text: h3[1].trim(), slug: slugify(h3[1].trim()), level: 3 });
    }
    return headings;
}
