import type { ActiveGenerationReturn } from '@/interfaces/ICampaign';

export class ExistData extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExistDataError';
  }
}

export class DataNotFound extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DataNotFoundError';
  }
}

export class WrongFormat extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WrongFormatError';
  }
}

export class NotValid extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotValidError';
  }
}

export class Forbidden extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export class GenerationInProgress extends Error {
  constructor(message: string, public readonly activeGeneration: ActiveGenerationReturn) {
    super(message);
    this.name = 'GenerationInProgressError';
  }
}

/** The request is valid but clashes with the current state (e.g. a turn is already running). */
export class Conflict extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

/** A third-party service (the AI provider) failed. */
export class UpstreamFailure extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UpstreamFailureError';
  }
}
