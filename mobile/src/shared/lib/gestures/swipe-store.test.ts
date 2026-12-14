import { closeOpenSwipeRow, useSwipeStore } from './swipe-store';

describe('useSwipeStore', () => {
  beforeEach(() => {
    useSwipeStore.setState({ openRowId: null, touchedRowId: null });
  });

  it('closes the open row on a touch that did not start in it', () => {
    useSwipeStore.getState().open('a');

    useSwipeStore.getState().closeOnOutsideTouch();

    expect(useSwipeStore.getState().openRowId).toBeNull();
  });

  it('keeps the row open for a touch that started in it', () => {
    useSwipeStore.getState().open('a');
    useSwipeStore.getState().touch('a');

    useSwipeStore.getState().closeOnOutsideTouch();

    expect(useSwipeStore.getState().openRowId).toBe('a');
    expect(useSwipeStore.getState().touchedRowId).toBeNull();
  });

  it('closes the open row when another row is touched', () => {
    useSwipeStore.getState().open('a');
    useSwipeStore.getState().touch('b');

    useSwipeStore.getState().closeOnOutsideTouch();

    expect(useSwipeStore.getState().openRowId).toBeNull();
  });

  it('forgets a touch so the next outside touch closes the row', () => {
    useSwipeStore.getState().open('a');
    useSwipeStore.getState().touch('a');
    useSwipeStore.getState().closeOnOutsideTouch();

    useSwipeStore.getState().closeOnOutsideTouch();

    expect(useSwipeStore.getState().openRowId).toBeNull();
  });

  it('closes whichever row is open on scroll', () => {
    useSwipeStore.getState().open('a');

    closeOpenSwipeRow();

    expect(useSwipeStore.getState().openRowId).toBeNull();
  });

  it('does nothing on scroll when no row is open', () => {
    const before = useSwipeStore.getState();

    closeOpenSwipeRow();

    expect(useSwipeStore.getState()).toBe(before);
  });
});
