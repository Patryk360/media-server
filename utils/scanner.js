const fs = require('fs/promises');
const path = require('path');
const mime = require('mime-types');
const { ALLOWED_EXTENSIONS, getExtension } = require('./paths');

const nameCollator = new Intl.Collator('pl', { numeric: true, sensitivity: 'base' });

const sortNames = (names) => [...names].sort((leftName, rightName) => nameCollator.compare(leftName, rightName));

const isMediaFile = (type, filename, mimePrefix) => {
  if (filename.startsWith('.')) return false;
  const extension = getExtension(filename);
  if (type === 'videos' && extension === '.vtt') return true;
  if (ALLOWED_EXTENSIONS[type]?.includes(extension)) return true;
  const mimeType = mime.lookup(filename);
  return Boolean(mimeType && mimeType.startsWith(mimePrefix) && extension !== '.svg');
};

const getAlbums = async (mediaDir, type, mimePrefix) => {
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
        .filter((filename) => isMediaFile(type, filename, mimePrefix));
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
