import { createDebouncedSaver, PROGRESS_SAVE_DELAY_MS } from './create-debounced-saver';

describe('createDebouncedSaver', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('saves the latest position once, two seconds after the last change', () => {
    const save = jest.fn().mockResolvedValue(undefined);
    const saver = createDebouncedSaver(save, 0);

    saver.schedule(3);
    jest.advanceTimersByTime(PROGRESS_SAVE_DELAY_MS - 1);
    saver.schedule(7);
    jest.advanceTimersByTime(PROGRESS_SAVE_DELAY_MS - 1);
    expect(save).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);

    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(7);
  });

  it('does not save the position the server already has', () => {
    const save = jest.fn().mockResolvedValue(undefined);
    const saver = createDebouncedSaver(save, 5);

    saver.schedule(5);
    jest.advanceTimersByTime(PROGRESS_SAVE_DELAY_MS);

    expect(save).not.toHaveBeenCalled();
  });

  it('does not repeat a save of the same position', () => {
    const save = jest.fn().mockResolvedValue(undefined);
    const saver = createDebouncedSaver(save, 0);

    saver.schedule(4);
    jest.advanceTimersByTime(PROGRESS_SAVE_DELAY_MS);
    saver.schedule(4);
    jest.advanceTimersByTime(PROGRESS_SAVE_DELAY_MS);

    expect(save).toHaveBeenCalledTimes(1);
  });

  it('tries the same position again after a failed save', async () => {
    const save = jest.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
    const saver = createDebouncedSaver(save, 0);

    saver.schedule(4);
    jest.advanceTimersByTime(PROGRESS_SAVE_DELAY_MS);
    await Promise.resolve();
    saver.schedule(4);
    jest.advanceTimersByTime(PROGRESS_SAVE_DELAY_MS);

    expect(save).toHaveBeenCalledTimes(2);
  });

  it('saves a waiting position right away on flush and not again later', () => {
    const save = jest.fn().mockResolvedValue(undefined);
    const saver = createDebouncedSaver(save, 0);

    saver.schedule(9);
    saver.flush();
    jest.advanceTimersByTime(PROGRESS_SAVE_DELAY_MS * 2);

    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(9);
  });

  it('does nothing on flush when nothing is waiting', () => {
    const save = jest.fn().mockResolvedValue(undefined);

    createDebouncedSaver(save, 0).flush();

    expect(save).not.toHaveBeenCalled();
  });
});
