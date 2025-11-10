
export type EntityType = 'Token' | 'Creature';
export type LightType = 'None' | 'Dim' | 'Clear';

export interface Entity {
  id: string;
  type: EntityType;
  name: string;
  x: number;
  y: number;
  size: number;
  color: string;
  imageUrl?: string;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  lightType: LightType;
  clearLightRadius: number;
  dimLightRadius: number;
  ownerId?: string; // For player ownership
}

export interface RollResult {
  notation: string;
  rolls: number[];
  modifier: number;
  total: number;
}

export interface ChatMessage {
  id: string;
  author: string;
  content: string;
  isRoll?: boolean;
  rollResult?: RollResult;
  timestamp: number;
}

export interface InitiativeEntry {
  entityId: string;
  initiative: number;
}

export interface ViewState {
  pan: { x: number; y: number };
  zoom: number;
}

export interface Ruler {
  active: boolean;
  start: { x: number; y: number };
  end: { x: number; y: number };
}
