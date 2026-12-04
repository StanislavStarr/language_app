import { ApiError } from './api-error';
import serverErrorCodes from './error-codes.json';
import { getErrorMessage } from './error-messages';

const GENERIC_MESSAGE = getErrorMessage(new ApiError('no_such_code', 'x', null, null));

describe('server error codes', () => {
  it.each(serverErrorCodes)('%s has its own message for the learner', (code) => {
    const message = getErrorMessage(new ApiError(code, 'x', null, null));

    expect(message).not.toBe(GENERIC_MESSAGE);
  });
});
