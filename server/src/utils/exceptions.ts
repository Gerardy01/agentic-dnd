import type { ActiveGenerationReturn } from '@/interfaces/ICampaign';
import type { ReadinessIssue } from '@/interfaces/IWorkshop';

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

/** The body passed its schema but refers to something that is not there, or breaks a rule of one field. */
export class InvalidFields extends Error {
  constructor(public readonly errors: { field: string; message: string }[]) {
    super('bad request');
    this.name = 'InvalidFieldsError';
  }
}

/** A blueprint still has blockers, so no campaign can be made from it. */
export class BlueprintNotReady extends Error {
  constructor(public readonly blockers: ReadinessIssue[]) {
    super('The blueprint is not ready yet');
    this.name = 'BlueprintNotReadyError';
  }
}

/** A third-party service (the AI provider) failed. */
export class UpstreamFailure extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UpstreamFailureError';
  }
}
