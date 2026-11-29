export type ManualTarget = {
  kind: 'manual';
  text: string;
  context: string | null;
};

export type BookTarget = {
  kind: 'book';
  bookId: string;
  paragraphId: number;
  charStart: number;
  charEnd: number;
};

export type LookupTarget = ManualTarget | BookTarget;
