/** Character ramps, darkest → brightest. Leading space = empty cell. */
export const RAMPS = {
  classic: ' .:-=+*#%@',
  dense: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  blocks: ' ░▒▓█',
  dots: ' ·•●',
  minimal: ' .·:*',
} as const;

export type RampName = keyof typeof RAMPS;
