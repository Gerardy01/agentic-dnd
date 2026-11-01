export enum EventTypeEnum {
  OTP_GENERATED = 'otpGenerated',
}

export enum CampaignModeEnum {
  NARRATIVE = 'narrative',
  COMBAT = 'combat',
}

export enum GenerationTypeEnum {
  CREATE = 'create',
  CONTINUE = 'continue',
}

export enum CharacterSourceEnum {
  RACE = 'race',
  CLASS = 'class',
}

export enum SpellPreparationTypeEnum {
  PREPARED = 'prepared',
  KNOWN = 'known',
  PACT_MAGIC = 'pact_magic',
}

export enum PoiTileKindEnum {
  FLOOR = 'floor',
  WALL = 'wall',
  LIQUID = 'liquid',
  VEGETATION = 'vegetation',
  OBJECT = 'object',
  DOOR = 'door',
}

export enum PoiFloorPatternEnum {
  PLAIN = 'plain',
  FLAGSTONE = 'flagstone',
  PLANK = 'plank',
  COBBLE = 'cobble',
  PLATE = 'plate',
  GRATE = 'grate',
  DIRT = 'dirt',
  SAND = 'sand',
}

export enum PoiWallPatternEnum {
  STONE = 'stone',
  BRICK = 'brick',
  ROCK = 'rock',
  WOOD = 'wood',
  RIVET = 'rivet',
  PLAIN = 'plain',
}
