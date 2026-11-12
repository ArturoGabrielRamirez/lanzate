/**
 * Steps of the product import screen (R-17)
 *
 * Rendered with the real Spanish messages: what the person reads at each step of "Importar desde archivo".
 * The steps only call the props they are given; the server actions are not involved.
 */
import { afterEach, describe, expect, it, mock } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl'
import { ImportDoneStep } from '@/features/product-import/components/import-done-step'
import { ImportIssueList } from '@/features/product-import/components/import-issue-list'
import { ImportPickStep } from '@/features/product-import/components/import-pick-step'
import { ImportPreviewStep } from '@/features/product-import/components/import-preview-step'
import { ImportProgressStep } from '@/features/product-import/components/import-progress-step'
import type {
  ImportDoneStepProps,
  ImportPickStepProps,
  ImportReportRow,
} from '@/features/product-import/types/product-import-ui.types'
import type { ProductImportContext } from '@/features/product-import/types/product-import.types'
import { parseProductImport } from '@/features/product-import/utils/parse-product-import'

afterEach(cleanup)

const context: ProductImportContext = {
  limit: 50,
  current: 10,
  remaining: 40,
  canActivate: true,
  existingSkus: [],
  existingSlugs: [],
  existingNames: [],
}

const pickProps = (overrides: Partial<ImportPickStepProps> = {}): ImportPickStepProps => ({
  context,
  contextFailed: false,
  fileState: { status: 'empty' },
  isReading: false,
  branches: [{ id: 'b1', name: 'Centro', isMain: true }],
  stockBranchId: 'b1',
  onBranchChange: () => {},
  onFile: () => {},
  ...overrides,
})

describe('ImportPickStep', () => {
  it('says how many more products the plan allows', () => {
    render(<ImportPickStep {...pickProps()} />)
    expect(screen.getByText('Tu plan permite 40 productos más en esta tienda (10 de 50).')).toBeTruthy()
  })

  it('says the plan is full and does not let a file be chosen', () => {
    render(<ImportPickStep {...pickProps({ context: { ...context, remaining: 0, current: 50 } })} />)
    expect(screen.getByText('Tu plan ya no permite más productos en esta tienda (límite: 50).')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Elegir archivo' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('asks which branch only when the store has more than one', () => {
    const { rerender } = render(<ImportPickStep {...pickProps()} />)
    expect(screen.queryByText('Sucursal del stock inicial')).toBeNull()

    rerender(
      <ImportPickStep
        {...pickProps({ branches: [{ id: 'b1', name: 'Centro', isMain: true }, { id: 'b2', name: 'Norte' }] })}
      />
    )
    expect(screen.getByText('Sucursal del stock inicial')).toBeTruthy()
  })

  it('points an Excel file to the CSV export', () => {
    render(<ImportPickStep {...pickProps({ fileState: { status: 'problem', problem: 'EXCEL_NOT_SUPPORTED' } })} />)
    expect(screen.getByRole('alert').textContent).toContain('Guardalo como CSV')
  })

  it('names the missing required columns of a rejected file', () => {
    const result = parseProductImport('Titulo,Valor\nGorra,10')
    if (result.ok) throw new Error('expected a rejected file')
    render(<ImportPickStep {...pickProps({ fileState: { status: 'rejected', reason: result } })} />)
    expect(screen.getByRole('alert').textContent).toContain('Faltan columnas obligatorias: El precio')
  })

  it('hands the chosen file to the screen', () => {
    const onFile = mock()
    const { container } = render(<ImportPickStep {...pickProps({ onFile })} />)
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File(['Nombre,Precio\nGorra,10'], 'productos.csv', { type: 'text/csv' })
    fireEvent.change(input, { target: { files: [file] } })
    expect(onFile).toHaveBeenCalledWith(file)
  })

  it('tells that the data is loading and that it failed', () => {
    const { rerender } = render(<ImportPickStep {...pickProps({ context: null })} />)
    expect(screen.getByText('Cargando los datos de tu tienda…')).toBeTruthy()

    rerender(<ImportPickStep {...pickProps({ context: null, contextFailed: true })} />)
    expect(screen.getByRole('alert').textContent).toContain('No pudimos cargar los datos de la tienda')
  })
})

describe('ImportPreviewStep', () => {
  const file = 'Nombre,Precio,SKU,Stock\nGorra,1500,G1,4\nTaza,800,T1,6\n,10,X,1'
  const result = parseProductImport(file)
  if (!result.ok) throw new Error('fixture should parse')

  const rows = (kind: ImportReportRow['kind'], count: number): ImportReportRow[] =>
    Array.from({ length: count }, (_, i) => ({ line: i + 2, kind, productName: '', message: `Problema ${i + 1}` }))

  const render_ = (overrides: { remaining?: number; errors?: ImportReportRow[]; branchName?: string | null } = {}) =>
    render(
      <ImportPreviewStep
        fileName="productos.csv"
        result={result}
        context={{ ...context, remaining: overrides.remaining ?? 40 }}
        branchName={overrides.branchName ?? null}
        errorRows={overrides.errors ?? []}
        warningRows={[]}
        onDownloadReport={() => {}}
      />
    )

  it('shows the file, the counts and the products it will create', () => {
    render_()
    expect(screen.getByText('productos.csv')).toBeTruthy()
    expect(screen.getByText('Gorra')).toBeTruthy()
    expect(screen.getByText('Taza')).toBeTruthy()
    expect(screen.getByText('Los productos se crean como borrador.')).toBeTruthy()
  })

  it('shows the SKU of each product and says when it was generated', () => {
    const withGenerated = parseProductImport('Nombre,Precio,SKU\nGorra,10,G1\nTaza,20,')
    if (!withGenerated.ok) throw new Error('fixture should parse')
    render(
      <ImportPreviewStep
        fileName="p.csv"
        result={withGenerated}
        context={context}
        branchName={null}
        errorRows={[]}
        warningRows={[]}
        onDownloadReport={() => {}}
      />
    )
    expect(screen.getByText('SKU G1')).toBeTruthy()
    expect(screen.getByText('SKU TAZ-001 (generado)')).toBeTruthy()
  })

  it('recognizes a Tienda Nube file, shows unlimited stock and lists the columns it leaves out', () => {
    const file = [
      'Identificador de URL;Nombre;Categorías;Precio;Precio promocional;Stock;SKU',
      'gorra;Gorra;Gorras;100.00;80.00;;G1',
      'taza;Taza;Tazas;50.00;;7;T1',
    ].join('\n')
    const tiendanube = parseProductImport(file)
    if (!tiendanube.ok) throw new Error('fixture should parse')

    render(
      <ImportPreviewStep
        fileName="productos.csv"
        result={tiendanube}
        context={context}
        branchName={null}
        errorRows={[]}
        warningRows={[]}
        onDownloadReport={() => {}}
      />
    )
    expect(screen.getByText('Archivo de Tienda Nube')).toBeTruthy()
    expect(screen.getByText('Ilimitado')).toBeTruthy()
    expect(screen.getByText('Categorías, Precio promocional')).toBeTruthy()
    expect(screen.getByText(/El precio promocional no se importa/)).toBeTruthy()
  })

  it('does not show the platform or the ignored columns for a plain file', () => {
    render_()
    expect(screen.queryByText('Archivo de Tienda Nube')).toBeNull()
    expect(screen.queryByText('Columnas que no se importan')).toBeNull()
  })

  it('names the branch that gets the stock when there is a choice', () => {
    render_({ branchName: 'Norte' })
    expect(screen.getByText('Los productos se crean como borrador y el stock se carga en Norte.')).toBeTruthy()
  })

  it('warns when the file has more products than the plan allows', () => {
    render_({ remaining: 1 })
    expect(screen.getByRole('status').textContent).toContain('El archivo trae 2 productos y tu plan permite 1 más')
  })

  it('lists the first problems and counts the rest', () => {
    render_({ errors: rows('error', 11) })
    expect(screen.getByText('Problema 1')).toBeTruthy()
    expect(screen.queryByText('Problema 9')).toBeNull()
    expect(screen.getByText('y 3 más en el informe')).toBeTruthy()
  })

  it('offers the report only when there is something to report', () => {
    const { unmount } = render_()
    expect(screen.queryByRole('button', { name: /Descargar informe/ })).toBeNull()
    unmount()

    render_({ errors: rows('error', 1) })
    expect(screen.getByRole('button', { name: /Descargar informe/ })).toBeTruthy()
  })
})

describe('ImportDoneStep', () => {
  const props = (overrides: Partial<ImportDoneStepProps> = {}): ImportDoneStepProps => ({
    summary: { created: 3, skipped: 1, failed: 0, createdIds: ['a', 'b', 'c'], failures: [], stopped: false },
    runFailed: false,
    reportRows: [],
    canActivate: true,
    isActivating: false,
    activatedCount: null,
    onActivate: () => {},
    onDownloadReport: () => {},
    ...overrides,
  })

  it('says how many were created and that they are drafts, with "Activar todos"', () => {
    const onActivate = mock()
    render(<ImportDoneStep {...props({ onActivate })} />)
    expect(screen.getByText('Se crearon 3 productos')).toBeTruthy()
    expect(screen.getByText(/Quedaron en borrador/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Activar todos' }))
    expect(onActivate).toHaveBeenCalledTimes(1)
  })

  it('turns the button into "Activados" once the products are active, and says they show in the store', () => {
    const onActivate = mock()
    render(<ImportDoneStep {...props({ activatedCount: 3, onActivate })} />)
    const button = screen.getByRole('button', { name: 'Activados' }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
    expect(screen.queryByRole('button', { name: 'Activar todos' })).toBeNull()
    expect(screen.getByText('Ya están activos: se ven en tu tienda.')).toBeTruthy()
    expect(screen.queryByText(/Quedaron en borrador/)).toBeNull()
  })

  it('says "Activado" for a single product', () => {
    render(<ImportDoneStep {...props({ activatedCount: 1 })} />)
    expect(screen.getByRole('button', { name: 'Activado' })).toBeTruthy()
  })

  it('does not offer "Activar todos" without permission to change a product', () => {
    render(<ImportDoneStep {...props({ canActivate: false })} />)
    expect(screen.queryByRole('button', { name: 'Activar todos' })).toBeNull()
  })

  it('does not offer it when nothing was created', () => {
    render(
      <ImportDoneStep
        {...props({ summary: { created: 0, skipped: 2, failed: 0, createdIds: [], failures: [], stopped: false } })}
      />
    )
    expect(screen.queryByText(/Quedaron en borrador/)).toBeNull()
  })

  it('lists the products that were not created, with their line and why', () => {
    render(
      <ImportDoneStep
        {...props({
          reportRows: [{ line: 7, kind: 'failure', productName: 'Taza', message: 'Superaría el límite de productos de tu plan' }],
        })}
      />
    )
    expect(screen.getByText('Línea 7')).toBeTruthy()
    expect(screen.getByText('Taza:')).toBeTruthy()
    expect(screen.getByText('Superaría el límite de productos de tu plan')).toBeTruthy()
  })

  it('tells when the import stopped or was interrupted by an error', () => {
    const stopped = { created: 1, skipped: 0, failed: 0, createdIds: ['a'], failures: [], stopped: true }
    const { rerender } = render(<ImportDoneStep {...props({ summary: stopped })} />)
    expect(screen.getByRole('status').textContent).toContain('Se detuvo antes de terminar')

    rerender(<ImportDoneStep {...props({ summary: stopped, runFailed: true })} />)
    expect(screen.getByRole('alert').textContent).toContain('se interrumpió por un error')
  })
})

describe('ImportProgressStep', () => {
  it('shows a progress bar with the percentage and the count', () => {
    render(<ImportProgressStep progress={{ processed: 50, total: 200 }} stopping={false} />)
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('25')
    expect(screen.getByText('50 de 200 productos')).toBeTruthy()
    expect(screen.getByText('No cierres esta ventana hasta que termine.')).toBeTruthy()
  })

  it('says it is stopping', () => {
    render(<ImportProgressStep progress={{ processed: 0, total: 0 }} stopping />)
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0')
    expect(screen.getByText(/Deteniendo/)).toBeTruthy()
  })
})

describe('ImportIssueList', () => {
  it('renders nothing for an empty list', () => {
    const { container } = render(<ImportIssueList title="Para revisar" rows={[]} tone="warning" />)
    expect(container.textContent).toBe('')
  })
})
