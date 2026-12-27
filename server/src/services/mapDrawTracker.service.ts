export interface IMapDrawTrackerService {
  /** Claims the POI for one drawing; false when it is already being drawn. */
  start(poiId: number): boolean;
  finish(poiId: number): void;
}

/**
 * Which Workshop maps are being drawn right now. Kept apart from the generation tracker:
 * the Create Campaign page would take an entry there for a running campaign.
 */
export class MapDrawTrackerService implements IMapDrawTrackerService {
  private drawingPoiIds = new Set<number>();

  start(poiId: number): boolean {
    if (this.drawingPoiIds.has(poiId)) return false;

    this.drawingPoiIds.add(poiId);
    return true;
  }

  finish(poiId: number): void {
    this.drawingPoiIds.delete(poiId);
  }
}
