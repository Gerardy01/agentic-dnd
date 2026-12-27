import { Response } from 'express';
import { CampaignProgressUpdate } from '@/interfaces/IProgress';
import { MapDrawProgress } from '@/interfaces/IWorkshop';

export type SSEProgressEvent = (CampaignProgressUpdate | MapDrawProgress) & {
  type: 'step';
};

export interface SSECompleteEvent {
  type: 'complete';
  message: string;
  data: any;
}

export interface SSEErrorEvent {
  type: 'error';
  message: string;
}

export type SSEEvent = SSEProgressEvent | SSECompleteEvent | SSEErrorEvent;

interface ChannelData {
  accountId: string;
  /** Several tabs may watch the same process */
  responses: Set<Response>;
  /** Latest event, replayed to every client that (re)connects */
  lastEvent?: SSEEvent;
  ttlTimer?: NodeJS.Timeout;
}

export class SSEManager {
  private channels = new Map<string, ChannelData>();
  // A finished channel is kept this long so a returning client can still read the final event
  private readonly FINISHED_CHANNEL_TTL_MS = 15 * 60 * 1000;

  /**
   * Initializes a new SSE channel for a process.
   * It stays open for as long as the process runs, however long that takes.
   */
  initChannel(processId: string, accountId: string): void {
    this.channels.set(processId, {
      accountId,
      responses: new Set(),
    });
  }

  /**
   * Connects an HTTP Response to the SSE stream.
   * Replays the latest event immediately, so reconnecting clients catch up.
   */
  connect(processId: string, accountId: string, res: Response): boolean {
    const channel = this.channels.get(processId);

    if (!channel) {
      return false;
    }

    if (channel.accountId !== accountId) {
      return false;
    }

    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable proxy buffering (Nginx, etc.)
    res.flushHeaders?.();

    // Send initial comment to keep connection alive
    res.write(': connected\n\n');

    if (channel.lastEvent) {
      this.writeEvent(res, channel.lastEvent);

      // The process already finished: nothing more will arrive
      if (this.isFinalEvent(channel.lastEvent)) {
        res.end();
        return true;
      }
    }

    channel.responses.add(res);

    // Clean up when client disconnects
    res.on('close', () => {
      channel.responses.delete(res);
    });

    return true;
  }

  /**
   * Emits a milestone step event (e.g. [1/11] ...) to the process channel.
   */
  emitStep(processId: string, data: CampaignProgressUpdate | MapDrawProgress): void {
    const event: SSEProgressEvent = {
      type: 'step',
      ...data,
    };
    this.publish(processId, event);
  }

  /**
   * Emits a completion event with the generated data and closes the stream.
   */
  emitComplete(processId: string, data: any, message = 'Campaign creation complete'): void {
    const event: SSECompleteEvent = {
      type: 'complete',
      message,
      data,
    };
    this.publish(processId, event);
    this.finishChannel(processId);
  }

  /**
   * Emits an error event and closes the stream.
   */
  emitError(processId: string, message: string): void {
    const event: SSEErrorEvent = {
      type: 'error',
      message,
    };
    this.publish(processId, event);
    this.finishChannel(processId);
  }

  private publish(processId: string, event: SSEEvent): void {
    const channel = this.channels.get(processId);
    if (!channel) return;

    channel.lastEvent = event;

    for (const res of channel.responses) {
      if (!res.writableEnded) {
        this.writeEvent(res, event);
      }
    }
  }

  private isFinalEvent(event: SSEEvent): boolean {
    return event.type === 'complete' || event.type === 'error';
  }

  private writeEvent(res: Response, event: SSEEvent): void {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  }

  /**
   * Ends every stream of a finished process and schedules the channel for removal.
   */
  private finishChannel(processId: string): void {
    const channel = this.channels.get(processId);
    if (!channel) return;

    for (const res of channel.responses) {
      if (!res.writableEnded) {
        res.end();
      }
    }
    channel.responses.clear();

    channel.ttlTimer = setTimeout(() => {
      this.closeChannel(processId);
    }, this.FINISHED_CHANNEL_TTL_MS);
  }

  /**
   * Closes and removes the channel.
   */
  closeChannel(processId: string): void {
    const channel = this.channels.get(processId);
    if (!channel) return;

    if (channel.ttlTimer) {
      clearTimeout(channel.ttlTimer);
    }

    for (const res of channel.responses) {
      if (!res.writableEnded) {
        res.end();
      }
    }

    this.channels.delete(processId);
  }
}

export const sseManager = new SSEManager();
