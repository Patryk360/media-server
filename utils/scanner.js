const fs = require('fs');
const path = require('path');
const mime = require('mime-types');

const getAlbums = (mediaDir, type, mimePrefix) => {
  const dirPath = path.join(mediaDir, type);
  if (!fs.existsSync(dirPath)) return [];

  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const albums = [];

  entries.forEach((entry) => {
    if (entry.isDirectory() && !entry.name.startsWith('.')) {
      const albumPath = path.join(dirPath, entry.name);
      const files = fs.readdirSync(albumPath).filter((file) => {
        if (file.startsWith('.')) return false;
        if (type === 'videos' && file.endsWith('.vtt')) return true;
        const mimeType = mime.lookup(file);
        return mimeType && mimeType.startsWith(mimePrefix);
      });

      const mediaFiles = files.filter(f => !f.endsWith('.vtt'));
      const subFiles = files.filter(f => f.endsWith('.vtt'));
      
      albums.push({
        name: entry.name,
        cover: mediaFiles.length > 0 ? mediaFiles[0] : null,
        count: mediaFiles.length,
        items: mediaFiles,
        subs: subFiles
      });
    }
  });

  return albums;
};

module.exports = getAlbums;