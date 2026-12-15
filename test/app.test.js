const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { createApp } = require('../app');

const startTestServer = async (options = {}) => {
  const mediaDir = await fs.mkdtemp(path.join(os.tmpdir(), 'media-server-app-'));
  await fs.mkdir(path.join(mediaDir, 'videos', 'Album'), { recursive: true });
  await fs.mkdir(path.join(mediaDir, 'videos', 'Inny'), { recursive: true });
  await fs.mkdir(path.join(mediaDir, 'music', 'Album'), { recursive: true });
  await fs.mkdir(path.join(mediaDir, 'photos', 'Album'), { recursive: true });
  await fs.writeFile(path.join(mediaDir, 'videos', 'Album', 'film.mp4'), '0123456789');
  await fs.writeFile(path.join(mediaDir, 'videos', 'Inny', 'film.mp4'), 'abcdefghij');
  await fs.writeFile(path.join(mediaDir, 'music', 'Album', 'utwor.mp3'), 'not-a-real-mp3');
  const iconPath = path.join(__dirname, '..', 'public', 'icons', 'icon-192x192.png');
  await fs.copyFile(iconPath, path.join(mediaDir, 'photos', 'Album', 'zdjecie.png'));
  const app = createApp({
    authUser: 'tester',
    authPass: 'test-only-value',
    mediaDir,
    ...options
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const close = async () => {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(mediaDir, { recursive: true, force: true });
  };
  return { baseUrl, mediaDir, close };
};

const login = async (baseUrl, password = 'test-only-value') => {
  const response = await fetch(`${baseUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ username: 'tester', password }),
    redirect: 'manual'
  });
  const setCookie = response.headers.get('set-cookie') || '';
  const cookie = setCookie.split(';')[0];
  return { response, setCookie, cookie };
};

test('unauthenticated requests get 401 for API and redirect for pages', async () => {
  const testServer = await startTestServer();
  try {
    const healthResponse = await fetch(`${testServer.baseUrl}/health`);
    assert.equal(healthResponse.status, 200);
    const apiResponse = await fetch(`${testServer.baseUrl}/api/media`);
    assert.equal(apiResponse.status, 401);
    const streamResponse = await fetch(`${testServer.baseUrl}/stream/videos/Album/film.mp4`);
    assert.equal(streamResponse.status, 401);
    const pageResponse = await fetch(`${testServer.baseUrl}/`, { redirect: 'manual' });
    assert.equal(pageResponse.status, 302);
    assert.equal(pageResponse.headers.get('location'), '/login');
    const loginPageResponse = await fetch(`${testServer.baseUrl}/login`);
    assert.equal(loginPageResponse.status, 200);
    assert.match(await loginPageResponse.text(), /Zaloguj się/);
  } finally {
    await testServer.close();
  }
});

test('login sets random session cookie without password and logout invalidates it', async () => {
  const testServer = await startTestServer();
  try {
    const failedLogin = await login(testServer.baseUrl, 'wrong-value');
    assert.equal(failedLogin.response.status, 401);
    const { response, setCookie, cookie } = await login(testServer.baseUrl);
    assert.equal(response.status, 302);
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Lax/);
    assert.equal(setCookie.includes('test-only-value'), false);
    assert.equal(setCookie.includes(Buffer.from('tester:test-only-value').toString('base64')), false);
    const mediaResponse = await fetch(`${testServer.baseUrl}/api/media`, { headers: { Cookie: cookie } });
    assert.equal(mediaResponse.status, 200);
    const mediaData = await mediaResponse.json();
    assert.equal(mediaData.videos[0].name, 'Album');
    const logoutResponse = await fetch(`${testServer.baseUrl}/logout`, {
      method: 'POST',
      headers: { Cookie: cookie },
      redirect: 'manual'
    });
    assert.equal(logoutResponse.status, 302);
    const afterLogoutResponse = await fetch(`${testServer.baseUrl}/api/media`, { headers: { Cookie: cookie } });
    assert.equal(afterLogoutResponse.status, 401);
  } finally {
    await testServer.close();
  }
});

test('login attempts are rate limited per client', async () => {
  const testServer = await startTestServer({ loginMaxAttempts: 2, loginBlockMs: 60000 });
  try {
    assert.equal((await login(testServer.baseUrl, 'wrong-1')).response.status, 401);
    assert.equal((await login(testServer.baseUrl, 'wrong-2')).response.status, 429);
    assert.equal((await login(testServer.baseUrl)).response.status, 429);
  } finally {
    await testServer.close();
  }
});

test('path traversal and cross-origin posts are rejected', async () => {
  const testServer = await startTestServer();
  try {
    const { cookie } = await login(testServer.baseUrl);
    const traversalResponse = await fetch(
      `${testServer.baseUrl}/stream/videos/Album/..%2f..%2fapp.js`,
      { headers: { Cookie: cookie } }
    );
    assert.equal(traversalResponse.status, 400);
    const createTraversalResponse = await fetch(`${testServer.baseUrl}/api/create-folder`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'videos', folderName: '../evil' })
    });
    assert.equal(createTraversalResponse.status, 400);
    const crossOriginResponse = await fetch(`${testServer.baseUrl}/api/create-folder`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json', Origin: 'https://evil.example' },
      body: JSON.stringify({ type: 'videos', folderName: 'Nowy' })
    });
    assert.equal(crossOriginResponse.status, 403);
  } finally {
    await testServer.close();
  }
});

test('upload rejects html and does not overwrite existing files', async () => {
  const testServer = await startTestServer();
  try {
    const { cookie } = await login(testServer.baseUrl);
    const htmlForm = new FormData();
    htmlForm.append('mediaType', 'videos');
    htmlForm.append('albumName', 'Album');
    htmlForm.append('files', new Blob(['<script>alert(1)</script>'], { type: 'text/html' }), 'evil.html');
    const htmlResponse = await fetch(`${testServer.baseUrl}/api/upload`, {
      method: 'POST',
      headers: { Cookie: cookie },
      body: htmlForm
    });
    assert.equal(htmlResponse.status, 400);
    await assert.rejects(fs.stat(path.join(testServer.mediaDir, 'videos', 'Album', 'evil.html')));

    const uploadFilm = async () => {
      const formData = new FormData();
      formData.append('mediaType', 'videos');
      formData.append('albumName', 'Album');
      formData.append('files', new Blob(['new-content'], { type: 'video/mp4' }), 'film.mp4');
      return fetch(`${testServer.baseUrl}/api/upload`, {
        method: 'POST',
        headers: { Cookie: cookie },
        body: formData
      });
    };
    const firstUpload = await uploadFilm();
    assert.equal(firstUpload.status, 200);
    assert.deepEqual((await firstUpload.json()).uploaded, ['film (1).mp4']);
    assert.equal(await fs.readFile(path.join(testServer.mediaDir, 'videos', 'Album', 'film.mp4'), 'utf8'), '0123456789');
  } finally {
    await testServer.close();
  }
});

test('stream supports suffix range and rejects invalid range', async () => {
  const testServer = await startTestServer();
  try {
    const { cookie } = await login(testServer.baseUrl);
    const suffixResponse = await fetch(`${testServer.baseUrl}/stream/videos/Album/film.mp4`, {
      headers: { Cookie: cookie, Range: 'bytes=-4' }
    });
    assert.equal(suffixResponse.status, 206);
    assert.equal(suffixResponse.headers.get('content-range'), 'bytes 6-9/10');
    assert.equal(await suffixResponse.text(), '6789');
    const invalidResponse = await fetch(`${testServer.baseUrl}/stream/videos/Album/film.mp4`, {
      headers: { Cookie: cookie, Range: 'bytes=99-' }
    });
    assert.equal(invalidResponse.status, 416);
    assert.equal(invalidResponse.headers.get('content-range'), 'bytes */10');
    const multiResponse = await fetch(`${testServer.baseUrl}/stream/videos/Album/film.mp4`, {
      headers: { Cookie: cookie, Range: 'bytes=0-1,4-5' }
    });
    assert.equal(multiResponse.status, 200);
    assert.equal(await multiResponse.text(), '0123456789');
  } finally {
    await testServer.close();
  }
});

test('folder and file collisions return 409', async () => {
  const testServer = await startTestServer();
  try {
    const { cookie } = await login(testServer.baseUrl);
    const postJson = (urlPath, payload) => fetch(`${testServer.baseUrl}${urlPath}`, {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    assert.equal((await postJson('/api/create-folder', { type: 'videos', folderName: 'Album' })).status, 409);
    assert.equal((await postJson('/api/rename-album', { type: 'videos', oldName: 'Album', newName: 'Inny' })).status, 409);
    assert.equal((await postJson('/api/move-file', {
      type: 'videos',
      oldAlbum: 'Album',
      newAlbum: 'Inny',
      filename: 'film.mp4'
    })).status, 409);
  } finally {
    await testServer.close();
  }
});

test('thumbnail and track info use cache headers', async () => {
  const testServer = await startTestServer();
  try {
    const { cookie } = await login(testServer.baseUrl);
    const thumbResponse = await fetch(`${testServer.baseUrl}/api/thumb/Album/zdjecie.png`, {
      headers: { Cookie: cookie }
    });
    assert.equal(thumbResponse.status, 200);
    assert.equal(thumbResponse.headers.get('content-type'), 'image/webp');
    const etag = thumbResponse.headers.get('etag');
    assert.ok(etag);
    await thumbResponse.arrayBuffer();
    const cachedThumbResponse = await fetch(`${testServer.baseUrl}/api/thumb/Album/zdjecie.png`, {
      headers: { Cookie: cookie, 'If-None-Match': etag }
    });
    assert.equal(cachedThumbResponse.status, 304);
    const trackInfoResponse = await fetch(`${testServer.baseUrl}/api/track-info/Album/utwor.mp3`, {
      headers: { Cookie: cookie }
    });
    assert.equal(trackInfoResponse.status, 200);
    assert.equal((await trackInfoResponse.json()).title, 'utwor.mp3');
    const coverResponse = await fetch(`${testServer.baseUrl}/api/track-cover/Album/utwor.mp3`, {
      headers: { Cookie: cookie }
    });
    assert.equal(coverResponse.status, 404);
  } finally {
    await testServer.close();
  }
});
