import { setActiveItem } from './ui.js';
import { triggerRename, triggerMove } from './manage.js';

export const initVideo = () => {
  const videoPlayer = document.getElementById('mainVideoPlayer');
  const videoTitle = document.getElementById('videoTitle');
  const videoList = document.getElementById('videoList');
  const videoAlbumsView = document.getElementById('videoAlbumsView');
  const videoInsideAlbumView = document.getElementById('videoInsideAlbumView');
  const currentVideoAlbumTitle = document.getElementById('currentVideoAlbumTitle');
  const backToVideoAlbumsBtn = document.getElementById('backToVideoAlbumsBtn');
  const renameBtn = document.getElementById('renameVideoAlbumBtn');
  let currentAlbumName = '';
  let currentFilename = '';
  let lastSavedAt = 0;
  let pendingSeekTime = null;

  const getPositionKey = () => `vidTime_${encodeURIComponent(currentAlbumName)}_${encodeURIComponent(currentFilename)}`;

  const savePosition = () => {
    if (!currentFilename || !videoPlayer || videoPlayer.currentTime <= 0) return;
    if (Number.isFinite(videoPlayer.duration) && videoPlayer.duration - videoPlayer.currentTime < 5) {
      localStorage.removeItem(getPositionKey());
      return;
    }
    localStorage.setItem(getPositionKey(), String(videoPlayer.currentTime));
    lastSavedAt = Date.now();
  };

  if (renameBtn) {
    renameBtn.addEventListener('click', () => {
      triggerRename('videos', currentVideoAlbumTitle.textContent);
    });
  }

  if (videoPlayer) {
    videoPlayer.addEventListener('timeupdate', () => {
      if (Date.now() - lastSavedAt >= 5000) savePosition();
    });
    videoPlayer.addEventListener('pause', savePosition);
    videoPlayer.addEventListener('ended', () => {
      if (currentFilename) localStorage.removeItem(getPositionKey());
    });
    videoPlayer.addEventListener('loadedmetadata', () => {
      if (pendingSeekTime !== null && Number.isFinite(videoPlayer.duration)) {
        if (pendingSeekTime > 0 && pendingSeekTime < videoPlayer.duration - 5) {
          videoPlayer.currentTime = pendingSeekTime;
        }
        pendingSeekTime = null;
      }
    });
  }

  if (backToVideoAlbumsBtn) {
    backToVideoAlbumsBtn.addEventListener('click', () => {
      savePosition();
      videoInsideAlbumView.classList.add('d-none');
      videoAlbumsView.classList.remove('d-none');
      videoPlayer.pause();
    });
  }

  return (album) => {
    savePosition();
    currentAlbumName = album.name;
    currentFilename = '';
    pendingSeekTime = null;
    videoAlbumsView.classList.add('d-none');
    videoInsideAlbumView.classList.remove('d-none');
    currentVideoAlbumTitle.textContent = album.name;
    videoList.replaceChildren();
    videoPlayer.removeAttribute('src');
    videoPlayer.load();
    videoTitle.textContent = 'Wybierz film z listy';
    videoPlayer.querySelectorAll('track').forEach((track) => track.remove());

    album.items.forEach((filename) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'list-group-item list-group-item-action d-flex justify-content-between align-items-center p-0 border-secondary border-bottom';
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'btn text-truncate text-start text-white flex-grow-1 border-0 rounded-0 py-2 px-3 bg-transparent';
      item.textContent = filename;
      const moveBtn = document.createElement('button');
      moveBtn.type = 'button';
      moveBtn.className = 'btn btn-sm btn-outline-secondary border-0 me-2 px-2';
      moveBtn.setAttribute('aria-label', `Przenieś plik ${filename}`);
      moveBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path fill-rule="evenodd" d="M1.5 1.5A.5.5 0 0 0 1 2v4.8a2.5 2.5 0 0 0 2.5 2.5h9.793l-3.347 3.346a.5.5 0 0 0 .708.708l4.2-4.2a.5.5 0 0 0 0-.708l-4-4a.5.5 0 0 0-.708.708L13.293 8.3H3.5A1.5 1.5 0 0 1 2 6.8V2a.5.5 0 0 0-.5-.5z"/></svg>';
      wrapper.append(item, moveBtn);
      moveBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        triggerMove('videos', album.name, filename);
      });
      item.addEventListener('click', () => {
        savePosition();
        currentAlbumName = album.name;
        currentFilename = filename;
        lastSavedAt = Date.now();
        setActiveItem(videoList, wrapper);
        videoTitle.textContent = filename;
        videoPlayer.querySelectorAll('track').forEach((track) => track.remove());
        const baseName = filename.substring(0, filename.lastIndexOf('.')).toLowerCase();
        const subtitleFiles = album.subs || [];
        const subFile = subtitleFiles.find((subtitleName) => subtitleName.toLowerCase() === `${baseName}.vtt`)
          || subtitleFiles.find((subtitleName) => {
            const lowerSubtitleName = subtitleName.toLowerCase();
            return lowerSubtitleName.startsWith(`${baseName}.`) && lowerSubtitleName.endsWith('.vtt');
          });
        if (subFile) {
          const trackElem = document.createElement('track');
          trackElem.kind = 'subtitles';
          trackElem.label = 'Napisy';
          trackElem.srclang = 'pl';
          trackElem.src = `/media/videos/${encodeURIComponent(album.name)}/${encodeURIComponent(subFile)}`;
          trackElem.default = true;
          videoPlayer.appendChild(trackElem);
        }
        const savedTime = Number(localStorage.getItem(getPositionKey()));
        pendingSeekTime = Number.isFinite(savedTime) && savedTime > 0 ? savedTime : null;
        videoPlayer.src = `/stream/videos/${encodeURIComponent(album.name)}/${encodeURIComponent(filename)}`;
        videoPlayer.play().catch((error) => console.error(error));
      });
      videoList.appendChild(wrapper);
    });
  };
};
