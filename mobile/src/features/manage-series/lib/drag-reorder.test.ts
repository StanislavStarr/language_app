import { edgeScrollSpeed, rowShift, rowStep, targetIndex } from './drag-reorder';

const SLOTS = [
  { top: 0, height: 100 },
  { top: 108, height: 100 },
  { top: 216, height: 100 },
];

describe('targetIndex', () => {
  it('keeps the place while the row stays near its own slot', () => {
    expect(targetIndex(SLOTS, 1, 20)).toBe(1);
    expect(targetIndex(SLOTS, 1, -20)).toBe(1);
  });

  it('moves to the slot whose centre is closest to the dragged row', () => {
    expect(targetIndex(SLOTS, 0, 70)).toBe(1);
    expect(targetIndex(SLOTS, 0, 200)).toBe(2);
    expect(targetIndex(SLOTS, 2, -120)).toBe(1);
    expect(targetIndex(SLOTS, 2, -230)).toBe(0);
  });

  it('stops at the first and last slot', () => {
    expect(targetIndex(SLOTS, 0, -500)).toBe(0);
    expect(targetIndex(SLOTS, 0, 900)).toBe(2);
  });

  it('keeps the index when the row is unknown', () => {
    expect(targetIndex([], 0, 30)).toBe(0);
  });
});

describe('rowStep', () => {
  it('is the dragged row height plus the gap between rows', () => {
    expect(rowStep(SLOTS, 1)).toBe(108);
  });

  it('is the height alone when there is a single row', () => {
    expect(rowStep([{ top: 0, height: 90 }], 0)).toBe(90);
    expect(rowStep([], 0)).toBe(0);
  });
});

describe('rowShift', () => {
  it('moves rows that the dragged row passes down', () => {
    expect(rowShift(1, 0, 2, 108)).toBe(-108);
    expect(rowShift(2, 0, 2, 108)).toBe(-108);
    expect(rowShift(3, 0, 2, 108)).toBe(0);
  });

  it('moves rows that the dragged row passes up', () => {
    expect(rowShift(0, 2, 0, 108)).toBe(108);
    expect(rowShift(1, 2, 0, 108)).toBe(108);
    expect(rowShift(2, 2, 0, 108)).toBe(0);
  });

  it('leaves every row in place while the target is its own slot', () => {
    expect(rowShift(0, 1, 1, 108)).toBe(0);
    expect(rowShift(2, 1, 1, 108)).toBe(0);
  });
});

describe('edgeScrollSpeed', () => {
  const edges = { top: 100, bottom: 700 };

  it('does not scroll away from the edges', () => {
    expect(edgeScrollSpeed(400, edges, 80, 16)).toBe(0);
  });

  it('scrolls up near the top, faster closer to the edge', () => {
    expect(edgeScrollSpeed(140, edges, 80, 16)).toBe(-8);
    expect(edgeScrollSpeed(100, edges, 80, 16)).toBe(-16);
    expect(edgeScrollSpeed(20, edges, 80, 16)).toBe(-16);
  });

  it('scrolls down near the bottom', () => {
    expect(edgeScrollSpeed(660, edges, 80, 16)).toBe(8);
    expect(edgeScrollSpeed(760, edges, 80, 16)).toBe(16);
  });
});
