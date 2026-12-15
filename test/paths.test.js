const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const {
  isValidSegment,
  isValidType,
  resolveMediaPath,
  sanitizeFilename,
  isAllowedUpload,
  isServableMediaFile
} = require('../utils/paths');

test('isValidSegment rejects traversal and separators', () => {
  assert.equal(isValidSegment('Album 1'), true);
  assert.equal(isValidSegment('..'), false);
  assert.equal(isValidSegment('.'), false);
  assert.equal(isValidSegment('../Album'), false);
  assert.equal(isValidSegment('Album/Sub'), false);
  assert.equal(isValidSegment('Album\\Sub'), false);
  assert.equal(isValidSegment(''), false);
  assert.equal(isValidSegment(' Album'), false);
  assert.equal(isValidSegment(null), false);
});

test('resolveMediaPath stays inside media directory', () => {
  const mediaDir = path.join('/tmp', 'media-server-test-media');
  assert.equal(
    resolveMediaPath(mediaDir, 'videos', 'Album', 'film.mp4'),
    path.join(mediaDir, 'videos', 'Album', 'film.mp4')
  );
  assert.equal(resolveMediaPath(mediaDir, 'videos', '..', 'server.js'), null);
  assert.equal(resolveMediaPath(mediaDir, '..', 'server.js'), null);
  assert.equal(resolveMediaPath(mediaDir, 'videos', 'Album', '../../server.js'), null);
});

test('sanitizeFilename keeps only basename', () => {
  assert.equal(sanitizeFilename('../../film.mp4'), 'film.mp4');
  assert.equal(sanitizeFilename('..\\..\\film.mp4'), 'film.mp4');
  assert.equal(sanitizeFilename('..'), null);
  assert.equal(sanitizeFilename(''), null);
});

test('upload allowlist is per media type', () => {
  assert.equal(isValidType('videos'), true);
  assert.equal(isValidType('documents'), false);
  assert.equal(isAllowedUpload('videos', 'film.MP4'), true);
  assert.equal(isAllowedUpload('videos', 'napisy.vtt'), true);
  assert.equal(isAllowedUpload('videos', 'strona.html'), false);
  assert.equal(isAllowedUpload('photos', 'zdjecie.jpg'), true);
  assert.equal(isAllowedUpload('photos', 'grafika.svg'), false);
  assert.equal(isAllowedUpload('music', 'utwor.flac'), true);
  assert.equal(isAllowedUpload('music', 'film.mp4'), false);
});

test('existing media outside the upload allowlist stays playable', () => {
  assert.equal(isAllowedUpload('music', 'audiobook.m4b'), false);
  assert.equal(isServableMediaFile('music', 'audiobook.m4b'), true);
  assert.equal(isServableMediaFile('music', 'utwor.flac'), true);
  assert.equal(isServableMediaFile('videos', 'napisy.vtt'), true);
  assert.equal(isServableMediaFile('photos', 'grafika.svg'), false);
  assert.equal(isServableMediaFile('music', 'strona.html'), false);
  assert.equal(isServableMediaFile('music', 'film.mp4'), false);
  assert.equal(isServableMediaFile('documents', 'plik.mp3'), false);
});
