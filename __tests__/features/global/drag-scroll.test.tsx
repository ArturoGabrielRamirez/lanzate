/**
 * DragScroll
 *
 * A row that scrolls sideways with the wheel or the scrollbar and also by pressing the mouse and
 * dragging (a touch screen scrolls natively).
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl';
import { DragScroll } from '@/features/global/components/drag-scroll/drag-scroll';

afterEach(cleanup);

function setup() {
  render(
    <DragScroll className="row">
      <span>tile</span>
    </DragScroll>,
  );
  return screen.getByText('tile').parentElement as HTMLElement;
}

describe('DragScroll', () => {
  it('renders its children in an element with the given class', () => {
    const row = setup();
    expect(row.className).toContain('row');
  });

  it('dragging with the mouse to the left scrolls the row to the right', () => {
    const row = setup();
    row.scrollLeft = 50;
    fireEvent.pointerDown(row, { pointerType: 'mouse', button: 0, clientX: 200 });
    fireEvent.pointerMove(row, { pointerType: 'mouse', clientX: 150 });
    expect(row.scrollLeft).toBe(100);
    fireEvent.pointerMove(row, { pointerType: 'mouse', clientX: 220 });
    expect(row.scrollLeft).toBe(30);
  });

  it('stops following the mouse after it is released', () => {
    const row = setup();
    fireEvent.pointerDown(row, { pointerType: 'mouse', button: 0, clientX: 200 });
    fireEvent.pointerUp(row, { pointerType: 'mouse', clientX: 200 });
    row.scrollLeft = 10;
    fireEvent.pointerMove(row, { pointerType: 'mouse', clientX: 100 });
    expect(row.scrollLeft).toBe(10);
  });

  it('does not drag with a touch (it scrolls natively) or with another mouse button', () => {
    const row = setup();
    row.scrollLeft = 10;
    fireEvent.pointerDown(row, { pointerType: 'touch', button: 0, clientX: 200 });
    fireEvent.pointerMove(row, { pointerType: 'touch', clientX: 100 });
    expect(row.scrollLeft).toBe(10);
    fireEvent.pointerDown(row, { pointerType: 'mouse', button: 2, clientX: 200 });
    fireEvent.pointerMove(row, { pointerType: 'mouse', clientX: 100 });
    expect(row.scrollLeft).toBe(10);
  });
});
