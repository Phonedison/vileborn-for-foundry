type ItemArtworkData = Parameters<typeof foundry.documents.Item.getDefaultArtwork>[0];
type ItemArtworkResult = ReturnType<typeof foundry.documents.Item.getDefaultArtwork>;

export class VilebornItem extends foundry.documents.Item {
  static override getDefaultArtwork(itemData: ItemArtworkData): ItemArtworkResult {
    if (itemData.img) return { img: itemData.img };
    return super.getDefaultArtwork(itemData);
  }
}
