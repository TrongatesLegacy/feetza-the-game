// a fixture for effects/core-is-plain's tests: one half of an import cycle that reaches Phaser through the other
import { cycB } from './cycB';
export const cycA = () => cycB;
