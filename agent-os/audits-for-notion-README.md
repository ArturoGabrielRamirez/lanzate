# Audit Files JSON Export for Notion

## Overview

This JSON file contains metadata for 124 audit files from `agent-os/audits/` directory, formatted for easy import into Notion.

**Generated:** 2026-11-25
**File:** `agent-os/audits-for-notion.json`

## Excluded Files

The following files were excluded as requested:
- `pos-full-audit.md`
- `sales-full-audit-2026-10-28.md`
- `README.md`
- `flujo-de-compra.html` (HTML file)

## Statistics

### Total Files
- **124 audit files** processed

### By Status
- **Completed:** 72 files
- **Not Started:** 52 files

### By Priority
- **High:** 3 files
- **Medium:** 42 files
- **Low:** 79 files

### By Category
- **Business Logic:** 73 files
- **General:** 42 files
- **Feature:** 8 files
- **UX/UI:** 1 file

### By Tags
- **Sales:** 47 files
- **POS:** 26 files
- **Payments:** 4 files
- **Products:** 4 files

## JSON Structure

Each entry in the JSON array contains:

```json
{
  "Name": "Title extracted from first # heading",
  "File Path": "agent-os/audits/filename.md",
  "Description": "First 200 characters from initial paragraph",
  "Status": "Completed | Not Started",
  "Priority": "High | Medium | Low",
  "Category": "Business Logic | Feature | UX/UI | General",
  "Tags": ["Sales", "POS", "Products", "Payments"]
}
```

## Categorization Rules

### Category Assignment
- `sales-*` → **Business Logic** + Tags: ["Sales"]
- `pos-*` → **Business Logic** + Tags: ["POS"]
- `product-*` → **Feature** + Tags: ["Products"]
- `mp-*` → **Feature** + Tags: ["Payments"]
- `ui-*` or `*-ux` → **UX/UI**
- `*-audit` → **General**
- Others → **General**

### Priority Assignment
- **High:** Files with "block" in name
- **Medium:** Files with "bajo", "m[0-9]", "pending", "plan", or "design" in name
- **Low:** All others

### Status Detection
- **Completed:** File content contains "FIXED", "COMPLETED", "✅", "TERMINADO", or "IMPLEMENTADO"
- **Not Started:** File content contains "PENDING", "TODO", or "PENDIENTE", or default state

## Import to Notion

### Option 1: CSV Import (Recommended)
Notion works better with CSV for bulk imports. Convert JSON to CSV:

```bash
python3 << 'EOF'
import json
import csv

with open('agent-os/audits-for-notion.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

with open('agent-os/audits-for-notion.csv', 'w', newline='', encoding='utf-8') as f:
    writer = csv.DictWriter(f, fieldnames=['Name', 'File Path', 'Description', 'Status', 'Priority', 'Category', 'Tags'])
    writer.writeheader()
    for row in data:
        row['Tags'] = ', '.join(row['Tags'])
        writer.writerow(row)
EOF
```

### Option 2: Manual Import
1. Create a new database in Notion with these properties:
   - Name (Title)
   - File Path (Text)
   - Description (Text)
   - Status (Select: "Completed", "Not Started")
   - Priority (Select: "High", "Medium", "Low")
   - Category (Select: "Business Logic", "Feature", "UX/UI", "General")
   - Tags (Multi-select: "Sales", "POS", "Products", "Payments")

2. Import the JSON data using Notion's import feature or API

### Option 3: Notion API
Use the Notion API to programmatically create database entries from the JSON file.

## Notes

- File paths are relative to the repository root
- Descriptions are truncated to 200 characters
- Status detection is based on first 20 lines of each file
- Some files may have empty descriptions if the markdown structure doesn't match the expected pattern

## Verification

To verify the count:
```bash
find agent-os/audits -name "*.md" -type f | \
  grep -v "pos-full-audit.md" | \
  grep -v "sales-full-audit-2026-10-28.md" | \
  grep -v "README.md" | \
  wc -l
```

Expected output: 124 files
