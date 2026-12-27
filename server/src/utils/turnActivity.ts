// ==========================================
// What a running turn is busy with, for turns that take long (drawing a new place).
// Kept in memory: it only matters while this server process runs the turn.
// ==========================================

export enum TurnActivityKindEnum {
  DRAWING_PLACE = 'drawing_place',
}

export type TurnActivity = { kind: TurnActivityKindEnum; name: string };

const activities = new Map<number, TurnActivity>();

export const turnActivity = {
  set(campaignId: number, activity: TurnActivity): void {
    activities.set(campaignId, activity);
  },
  get(campaignId: number): TurnActivity | null {
    return activities.get(campaignId) ?? null;
  },
  clear(campaignId: number): void {
    activities.delete(campaignId);
  },
};
