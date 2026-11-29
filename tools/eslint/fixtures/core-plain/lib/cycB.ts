// a fixture for effects/core-is-plain's tests: the other half of the cycle, which imports a picture's file
import { cycA } from './cycA';
import { view } from './view';
export const cycB = () => [cycA, view];
