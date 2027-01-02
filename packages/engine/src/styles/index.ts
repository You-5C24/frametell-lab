import { TECH_DARK_STYLE } from './tech-dark.js';
import type { PaletteToken, StylePack } from './types.js';
import { WARM_STORY_STYLE } from './warm-story.js';

export type { PaletteMap, PaletteToken, StylePack } from './types.js';
export { TECH_DARK_STYLE, WARM_STORY_STYLE };

const STYLE_REGISTRY: Record<string, StylePack> = {
  'warm-story': WARM_STORY_STYLE,
  'tech-dark': TECH_DARK_STYLE,
};

export const AVAILABLE_STYLES = Object.keys(STYLE_REGISTRY);

/** 按 id 取一个登记过的样式包，默认是 `warm-story`。 */
export function resolveStylePack(id?: string | null): StylePack {
  if (id && STYLE_REGISTRY[id]) return STYLE_REGISTRY[id];
  return WARM_STORY_STYLE;
}

/** 把语义 token 名换成当前样式调色板里的颜色；CSS 颜色字面量原样返回。 */
export function resolveColor(style: StylePack, tokenOrCss?: string): string {
  if (!tokenOrCss) return style.palette.ink;
  const hit = style.palette[tokenOrCss as PaletteToken];
  return hit ?? tokenOrCss;
}
