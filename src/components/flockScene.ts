export interface Photo {
  left: number;
  top: number;
  width: number;
  height: number;
  naturalWidth: number;
  naturalHeight: number;
  portrait: boolean;
}

// The route and canopy are registered to the original image, not the viewport.
export function photoCover(photo: Photo) {
  const scale = Math.max(photo.width / photo.naturalWidth, photo.height / photo.naturalHeight);
  const width = photo.naturalWidth * scale;
  const height = photo.naturalHeight * scale;
  return {
    left: photo.left + (photo.width - width) / 2,
    top: photo.top + (photo.height - height) / 2,
    width,
    height,
  };
}
