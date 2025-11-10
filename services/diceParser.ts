
import { RollResult } from '../types';

export const diceParser = (input: string): RollResult | null => {
  const sanitizedInput = input.trim().toLowerCase();
  const diceRegex = /^(\d+)d(\d+)([\+\-]\d+)?$/;
  const match = sanitizedInput.match(diceRegex);

  if (!match) return null;

  const numDice = parseInt(match[1], 10);
  const numSides = parseInt(match[2], 10);
  const modifier = match[3] ? parseInt(match[3], 10) : 0;

  if (numDice === 0 || numSides === 0 || numDice > 100 || numSides > 1000) return null;

  const rolls: number[] = [];
  let total = 0;

  for (let i = 0; i < numDice; i++) {
    const roll = Math.floor(Math.random() * numSides) + 1;
    rolls.push(roll);
    total += roll;
  }

  total += modifier;

  return {
    notation: input,
    rolls,
    modifier,
    total,
  };
};
