import { renderAlbums } from './modules/ui.js';
import { initVideo } from './modules/video.js';
import { initMusic } from './modules/music.js';
import { initPhotos } from './modules/photos.js';
import { initSystem, updateUploadDropdown } from './modules/system.js';
import { initManage } from './modules/manage.js';

document.addEventListener('DOMContentLoaded', () => {
  const videoAlbumsView = document.getElementById('videoAlbumsView');
  const musicAlbumsView = document.getElementById('musicAlbumsView');
  const photoAlbumsView = document.getElementById('photoAlbumsView');
  const mediaError = document.getElementById('mediaError');
  const openVideoAlbum = initVideo();
  const openMusicAlbum = initMusic();
  const openPhotoAlbum = initPhotos();

  const loadMedia = async () => {
    try {
      const response = await fetch('/api/media');
      if (response.status === 401) {
        window.location.href = '/login';
        return;
      }
      if (!response.ok) throw new Error('Nie udało się pobrać listy mediów.');
      const data = await response.json();
      if (mediaError) mediaError.classList.add('d-none');
      renderAlbums(data.videos || [], videoAlbumsView, 'videos', openVideoAlbum);
      renderAlbums(data.music || [], musicAlbumsView, 'music', openMusicAlbum);
      renderAlbums(data.photos || [], photoAlbumsView, 'photos', openPhotoAlbum);
      updateUploadDropdown(data);
    } catch (err) {
      console.error(err);
      if (mediaError) {
        mediaError.textContent = 'Nie udało się pobrać listy mediów. Sprawdź połączenie z serwerem i odśwież stronę.';
        mediaError.classList.remove('d-none');
      }
    }
  };

  initSystem(loadMedia);
  initManage(loadMedia);
  loadMedia();
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.error(err);
    });
  });
}
