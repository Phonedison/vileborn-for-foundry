import { getItemDefaultImage } from "../config/system.ts";

type ItemArtworkData = Parameters<typeof foundry.documents.Item.getDefaultArtwork>[0];
type ItemArtworkResult = ReturnType<typeof foundry.documents.Item.getDefaultArtwork>;

export class VilebornItem extends foundry.documents.Item {
  static override getDefaultArtwork(itemData: ItemArtworkData): ItemArtworkResult {
    if (itemData.img) return { img: itemData.img };
    const img = getItemDefaultImage(itemData.type);
    return img ? { img } : super.getDefaultArtwork(itemData);
  }
}
