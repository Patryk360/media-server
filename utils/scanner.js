const fs = require('fs/promises');
const path = require('path');
const { getExtension, isServableMediaFile } = require('./paths');

const nameCollator = new Intl.Collator('pl', { numeric: true, sensitivity: 'base' });

const sortNames = (names) => [...names].sort((leftName, rightName) => nameCollator.compare(leftName, rightName));

const getAlbums = async (mediaDir, type) => {
  const dirPath = path.join(mediaDir, type);
  let entries;
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }
  const albumEntries = entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .sort((leftEntry, rightEntry) => nameCollator.compare(leftEntry.name, rightEntry.name));
  const albums = await Promise.all(albumEntries.map(async (entry) => {
    const albumPath = path.join(dirPath, entry.name);
    let files = [];
    try {
      const albumFiles = await fs.readdir(albumPath, { withFileTypes: true });
      files = albumFiles
        .filter((fileEntry) => fileEntry.isFile())
        .map((fileEntry) => fileEntry.name)
        .filter((filename) => isServableMediaFile(type, filename));
    } catch {
      files = [];
    }
    const mediaFiles = sortNames(files.filter((filename) => getExtension(filename) !== '.vtt'));
    const subFiles = sortNames(files.filter((filename) => getExtension(filename) === '.vtt'));
    return {
      name: entry.name,
      cover: mediaFiles.length > 0 ? mediaFiles[0] : null,
      count: mediaFiles.length,
      items: mediaFiles,
      subs: subFiles
    };
  }));
  return albums;
};

module.exports = getAlbums;
module.exports.sortNames = sortNames;
