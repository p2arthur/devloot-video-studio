/** Fixed portrait frame; the source camera moves beneath this overlay. */
export const videoFrame = { width: 1080, height: 1920, x: 36, y: 64, contentWidth: 1008, contentHeight: 1792, radius: 28 };
export const videoFrameSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">
  <defs>
    <linearGradient id="copper" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#71452e"/><stop offset=".42" stop-color="#35251f"/><stop offset="1" stop-color="#865334"/>
    </linearGradient>
    <mask id="window"><rect width="1080" height="1920" fill="white"/><rect x="${videoFrame.x}" y="${videoFrame.y}" width="${videoFrame.contentWidth}" height="${videoFrame.contentHeight}" rx="${videoFrame.radius}" fill="black"/></mask>
  </defs>
  <rect width="1080" height="1920" fill="url(#copper)" mask="url(#window)"/>
  <rect x="${videoFrame.x}" y="${videoFrame.y}" width="${videoFrame.contentWidth}" height="${videoFrame.contentHeight}" rx="${videoFrame.radius}" fill="none" stroke="#e7a06a" stroke-opacity=".3" stroke-width="2"/>
</svg>`;
export const videoFrameDataUrl = `data:image/svg+xml,${encodeURIComponent(videoFrameSvg)}`;
