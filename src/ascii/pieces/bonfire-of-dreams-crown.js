/* bonfire-of-dreams-crown: the band for the top of the page. Its grid is the crown band
 * (a dark canopy hanging from the top-left corner, night sky and stars elsewhere, thinning
 * downward) laid over the picture, and it's shown cropped to the band's EXT rows. The
 * picture is still drawn (and hidden by the crop) because the dots renderer sets its
 * brightness from every cell it draws; the band alone would come out brighter than the
 * footer. See crownBand() in bonfire-of-dreams.js. */
import { crown, EXT } from "./bonfire-of-dreams.js";

export { EXT };
export const meta = crown.meta;
export default crown.default;
