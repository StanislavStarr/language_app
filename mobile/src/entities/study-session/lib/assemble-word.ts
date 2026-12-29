import type {
  AssemblyAction,
  AssemblyCell,
  AssemblyLetter,
  AssemblyState,
} from '../model/study-state';
import { normalizeAnswer } from './check-answer';
import { seededOrder } from './seeded-order';

const LETTER = /\p{L}/u;
const RESHUFFLE_ATTEMPTS = 12;

function charsOf(letters: readonly AssemblyLetter[]): string {
  return letters.map((letter) => letter.char).join('');
}

function shuffled(letters: readonly AssemblyLetter[], seed: string): AssemblyLetter[] {
  const target = charsOf(letters);
  const distinct = new Set(letters.map((letter) => letter.char)).size;
  for (let attempt = 0; attempt < RESHUFFLE_ATTEMPTS; attempt += 1) {
    const order = seededOrder(letters, (letter) => String(letter.id), `${seed}:${String(attempt)}`);
    if (distinct < 2 || charsOf(order) !== target) {
      return order;
    }
  }
  const first = letters.findIndex((letter) => letter.char !== letters[0]?.char);
  const swapped = [...letters];
  const [head, other] = [swapped[0], swapped[first]];
  if (head !== undefined && other !== undefined) {
    swapped[0] = other;
    swapped[first] = head;
  }
  return swapped;
}

export function parseCells(text: string): AssemblyCell[] {
  return [...text.normalize('NFC')].map((char) =>
    LETTER.test(char)
      ? { kind: 'letter', expected: char, letterId: null }
      : { kind: 'fixed', char },
  );
}

export function createAssembly(text: string, seed: string): AssemblyState {
  const cells = parseCells(text);
  const letters = cells.flatMap((cell) =>
    cell.kind === 'letter' ? [{ id: 0, char: cell.expected }] : [],
  );
  return {
    cells,
    letters: shuffled(
      letters.map((letter, id) => ({ ...letter, id })),
      seed,
    ),
    wrongCells: [],
  };
}

export function placedLetterIds(state: AssemblyState): Set<number> {
  const placed = new Set<number>();
  for (const cell of state.cells) {
    if (cell.kind === 'letter' && cell.letterId !== null) {
      placed.add(cell.letterId);
    }
  }
  return placed;
}

export function charAt(state: AssemblyState, cell: AssemblyCell): string {
  if (cell.kind === 'fixed') {
    return cell.char;
  }
  return state.letters.find((letter) => letter.id === cell.letterId)?.char ?? '';
}

export function assemblyAnswer(state: AssemblyState): string {
  return state.cells.map((cell) => charAt(state, cell)).join('');
}

export function assemblyIsComplete(state: AssemblyState): boolean {
  return state.cells.every((cell) => cell.kind === 'fixed' || cell.letterId !== null);
}

export function assemblyReducer(state: AssemblyState, action: AssemblyAction): AssemblyState {
  switch (action.type) {
    case 'place': {
      const free = state.cells.findIndex(
        (cell) => cell.kind === 'letter' && cell.letterId === null,
      );
      const known = state.letters.some((letter) => letter.id === action.letterId);
      if (free === -1 || !known || placedLetterIds(state).has(action.letterId)) {
        return state;
      }
      return {
        ...state,
        cells: state.cells.map((cell, index) =>
          index === free && cell.kind === 'letter' ? { ...cell, letterId: action.letterId } : cell,
        ),
        wrongCells: state.wrongCells.filter((index) => index !== free),
      };
    }
    case 'remove': {
      const cell = state.cells[action.cellIndex];
      if (cell?.kind !== 'letter' || cell.letterId === null) {
        return state;
      }
      return {
        ...state,
        cells: state.cells.map((item, index) =>
          index === action.cellIndex && item.kind === 'letter' ? { ...item, letterId: null } : item,
        ),
        wrongCells: state.wrongCells.filter((index) => index !== action.cellIndex),
      };
    }
    case 'markWrong':
      return {
        ...state,
        wrongCells: state.cells.flatMap((cell, index) =>
          cell.kind === 'letter' &&
          normalizeAnswer(charAt(state, cell)) !== normalizeAnswer(cell.expected)
            ? [index]
            : [],
        ),
      };
  }
}
