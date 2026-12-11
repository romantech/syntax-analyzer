import { ERROR_MESSAGES } from '@/constants/errorMessages';

type ApplicationErrorType = 'invalid-model-output' | 'invalid-quota-data';

export class CustomError extends Error {
  constructor(
    readonly status: number,
    message: string = ERROR_MESSAGES.SERVER_ERROR,
    readonly errorType?: ApplicationErrorType,
  ) {
    super(message);
    Error.captureStackTrace(this, CustomError);
  }
}

export const throwCustomError = (
  message: string,
  status = 500,
  errorType?: ApplicationErrorType,
): never => {
  throw new CustomError(status, message, errorType);
};
