import { plasma } from './plasma';
import { imageScene } from './image';
import type { Scene } from '../types';

/** Registry — add new scenes here and reference them by key from <AsciiBackground scene="..."/>. */
export const scenes: Record<string, () => Scene> = {
  plasma: () => plasma,
  // Example: drop a sprite at public/art/sprite.png and use scene="sprite"
  sprite: () => imageScene('/art/sprite.png', { fit: 'contain' }),
};

export type SceneKey = keyof typeof scenes;
