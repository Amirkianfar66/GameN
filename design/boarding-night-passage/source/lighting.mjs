// Shared lighting of the painted cabin poses and the boot insert.
export function tintedLayer(canvasFor, image, color, opacity) {
  const layer = canvasFor(image.width, image.height);
  const g = layer.getContext('2d');
  g.drawImage(image, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = opacity;
  g.fillStyle = color;
  g.fillRect(0, 0, layer.width, layer.height);
  return layer;
}

export function cabinPose(canvasFor, standing) {
  const shade = tintedLayer(canvasFor, standing, '#142431', .81);
  const silhouette = tintedLayer(canvasFor, standing, '#11171d', 1);
  const g = silhouette.getContext('2d');
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'destination-in';
  const falloff = g.createLinearGradient(0, 0, 0, silhouette.height);
  falloff.addColorStop(0, 'rgba(0,0,0,.08)');
  falloff.addColorStop(.58, 'rgba(0,0,0,.44)');
  falloff.addColorStop(1, 'rgba(0,0,0,.86)');
  g.fillStyle = falloff;
  g.fillRect(0, 0, silhouette.width, silhouette.height);
  return {standing, shade, silhouette};
}
