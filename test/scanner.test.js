const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const getAlbums = require('../utils/scanner');

test('scanner sorts naturally and recognizes uppercase subtitles', async () => {
  const mediaDir = await fs.mkdtemp(path.join(os.tmpdir(), 'media-server-scanner-'));
  try {
    await fs.mkdir(path.join(mediaDir, 'videos', 'Album 10'), { recursive: true });
    await fs.mkdir(path.join(mediaDir, 'videos', 'Album 2'), { recursive: true });
    await fs.writeFile(path.join(mediaDir, 'videos', 'Album 2', 'film10.mp4'), 'x');
    await fs.writeFile(path.join(mediaDir, 'videos', 'Album 2', 'film2.mp4'), 'x');
    await fs.writeFile(path.join(mediaDir, 'videos', 'Album 2', 'film2.PL.VTT'), 'WEBVTT');
    await fs.writeFile(path.join(mediaDir, 'videos', 'Album 2', 'notatka.txt'), 'x');
    const albums = await getAlbums(mediaDir, 'videos', 'video/');
    assert.deepEqual(albums.map((album) => album.name), ['Album 2', 'Album 10']);
    assert.deepEqual(albums[0].items, ['film2.mp4', 'film10.mp4']);
    assert.deepEqual(albums[0].subs, ['film2.PL.VTT']);
    assert.equal(albums[0].count, 2);
  } finally {
    await fs.rm(mediaDir, { recursive: true, force: true });
  }
});

test('scanner returns empty list for missing type directory', async () => {
  const mediaDir = await fs.mkdtemp(path.join(os.tmpdir(), 'media-server-scanner-'));
  try {
    assert.deepEqual(await getAlbums(mediaDir, 'music', 'audio/'), []);
  } finally {
    await fs.rm(mediaDir, { recursive: true, force: true });
  }
});
