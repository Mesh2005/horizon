import 'server-only';
// The small Horizon logo on photos that people outside Horizon see. The photo that was uploaded is never changed:
// the logo is added on the way out. It goes in the calmest corner, white on a dark place and dark green on a bright one.
import type { Sharp } from 'sharp';

const MARK = 'M0 0H26V60L102.500 23L205.500 80V196H178.500V95L102.500 53L26 92V196H0ZM42 127H69V138A33.700 34.500 0 0 0 136.500 138V127H163V138A60.500 60 0 0 1 42 138ZM632 128A68 68 0 0 1 768 128C768 146 762 158 755 172L712 256Q700 273 688 256L645 172C638 158 632 146 632 128ZM666 129A34 34 0 1 0 734 129A34 34 0 1 0 666 129Z', NAME = 'M227 131A65 69 0 1 1 357 131A65 69 0 1 1 227 131ZM257 131A35.500 42.500 0 1 0 328 131A35.500 42.500 0 1 0 257 131ZM372 66H399.500V86C407 70 425 62.500 454.500 63V93C420 93 401 106 401 139V196H372ZM469 21H499V51H469ZM469 66H499V196H469ZM516 66H624V91L554 172H628V196H512V171L583 90H516ZM778 66H806V85C815 69 833 62 851 62C882 62 900 82 900 114V196H871.500V117C871.500 98 862 88 845 88C822 88 808 103 808 128V196H778Z';
const SHARE = 0.16; // of the width of the photo
const logo = (w: number, bright: boolean) => { const c = bright ? '#0b2e23' : '#ffffff'; return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 273" width="${w}" height="${Math.round((w * 273) / 900)}"><g fill="${c}" fill-opacity="${bright ? 0.7 : 0.82}" fill-rule="evenodd"><path d="${MARK}"/><path d="${NAME}"/></g></svg>`); };

/** `data` must be upright already. */
export async function withLogo(sharp: (input: Buffer) => Sharp, data: Buffer): Promise<Sharp> {
  const { width, height } = await sharp(data).metadata();
  if (!width || !height || width < 120) return sharp(data);
  const w = Math.round(Math.min(width * SHARE, height * 0.3)), h = Math.round((w * 273) / 900), gapX = Math.round(width * 0.06), gapY = Math.round(height * 0.07);
  const spots = [[width - w - gapX, height - h - gapY], [gapX, height - h - gapY], [width - w - gapX, gapY], [gapX, gapY]].filter(([x, y]) => x >= 0 && y >= 0);
  if (!spots.length) return sharp(data);
  const look = await Promise.all(spots.map(async ([left, top]) => { const g = (await sharp(await sharp(data).extract({ left, top, width: w, height: h }).greyscale().png().toBuffer()).stats()).channels[0]; return { left, top, mean: g.mean, busy: g.stdev }; }));
  // The first spot, bottom right, stays unless another one is clearly calmer
  const best = look.reduce((a, b) => (b.busy < a.busy - 8 ? b : a));
  return sharp(data).composite([{ input: logo(w, best.mean > 165), left: best.left, top: best.top }]);
}
