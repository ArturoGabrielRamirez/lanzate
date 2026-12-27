/**
 * IndustrialDataTable Tests
 *
 * A minimal table for any array of records: headers, one row per record, custom cells,
 * a totals row only when a column has a footer, and a message when there is nothing to show.
 */

import { describe, it, expect, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';
import { IndustrialDataTable } from '@/features/global/components/industrial-table';

afterEach(() => {
  cleanup();
});

type Row = { id: string; method: string; amount: number };
const rows: Row[] = [
  { id: '1', method: 'Cash', amount: 10 },
  { id: '2', method: 'Card', amount: 5 },
];

describe('IndustrialDataTable', () => {
  it('renders the headers and one row per record', () => {
    render(
      <IndustrialDataTable
        rows={rows}
        getRowKey={(row) => row.id}
        columns={[
          { id: 'method', header: 'Method', accessor: (row) => row.method },
          { id: 'amount', header: 'Amount', accessor: (row) => row.amount },
        ]}
      />,
    );
    expect(screen.getByText('Method')).toBeTruthy();
    expect(screen.getByText('Cash')).toBeTruthy();
    expect(screen.getByText('5')).toBeTruthy();
    expect(screen.getAllByRole('row').length).toBe(3);
  });

  it('uses a custom cell and aligns figures to the right by default', () => {
    render(
      <IndustrialDataTable
        rows={rows}
        getRowKey={(row) => row.id}
        columns={[
          { id: 'method', header: 'Method', accessor: (row) => row.method },
          { id: 'amount', header: 'Amount', accessor: (row) => row.amount, cell: (value) => `$ ${value}` },
        ]}
      />,
    );
    expect(screen.getByText('$ 10').className).toContain('text-right');
  });

  it('shows the totals row only when a column has a footer', () => {
    const columns = [
      { id: 'method', header: 'Method', accessor: (row: Row) => row.method, footer: 'Total' },
      { id: 'amount', header: 'Amount', accessor: (row: Row) => row.amount, footer: 15 },
    ];
    const { rerender } = render(<IndustrialDataTable rows={rows} getRowKey={(row) => row.id} columns={columns} />);
    expect(screen.getByText('Total')).toBeTruthy();
    rerender(
      <IndustrialDataTable rows={rows} getRowKey={(row) => row.id} columns={columns.map(({ footer: _footer, ...column }) => column)} />,
    );
    expect(screen.queryByText('Total')).toBeNull();
  });

  it('shows the empty message instead of the table', () => {
    render(
      <IndustrialDataTable
        rows={[]}
        getRowKey={(row: Row) => row.id}
        emptyMessage="Nothing here"
        columns={[{ id: 'method', header: 'Method', accessor: (row: Row) => row.method }]}
      />,
    );
    expect(screen.getByText('Nothing here')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });
});
