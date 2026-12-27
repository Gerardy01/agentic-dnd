import { Response } from 'express';
import { Conflict, DataNotFound, ExistData, NotValid, UpstreamFailure } from '@/utils/exceptions';

const STATUS_BY_EXCEPTION = [
  { type: DataNotFound, status: 404 },
  { type: Conflict, status: 409 },
  { type: ExistData, status: 409 },
  { type: NotValid, status: 422 },
  { type: UpstreamFailure, status: 502 },
];

/** Turns a thrown domain exception into the response envelope. */
export function respondWithError(res: Response, error: unknown): Response {
  const known = STATUS_BY_EXCEPTION.find((entry) => error instanceof entry.type);

  if (known) {
    const { message } = error as Error;
    return res.status(known.status).json({ status: 'failed', message, userMessage: message });
  }

  console.error(error);
  return res.status(500).json({ status: 'failed', message: 'Internal server error', userMessage: '500' });
}
