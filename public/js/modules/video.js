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

  if (renameBtn) {
    renameBtn.addEventListener('click', () => {
      triggerRename('videos', currentVideoAlbumTitle.textContent);
    });
  }

  if (videoPlayer) {
    let saveTimeTimeout;
    videoPlayer.addEventListener('timeupdate', () => {
      clearTimeout(saveTimeTimeout);
      saveTimeTimeout = setTimeout(() => {
        const currentSrcUrl = videoPlayer.currentSrc;
        if (currentSrcUrl && videoPlayer.currentTime > 0) {
          const decodedUrlString = decodeURIComponent(currentSrcUrl);
          const partsArray = decodedUrlString.split('/');
          const fName = partsArray[partsArray.length - 1];
          if (fName) {
            localStorage.setItem(`vidTime_${fName}`, videoPlayer.currentTime);
          }
        }
      }, 2000);
    });
  }

  if (backToVideoAlbumsBtn) {
    backToVideoAlbumsBtn.addEventListener('click', () => {
      videoInsideAlbumView.classList.add('d-none');
      videoAlbumsView.classList.remove('d-none');
      videoPlayer.pause();
    });
  }

  return (album) => {
    videoAlbumsView.classList.add('d-none');
    videoInsideAlbumView.classList.remove('d-none');
    currentVideoAlbumTitle.textContent = album.name;
    videoList.innerHTML = '';
    videoPlayer.src = '';
    videoTitle.textContent = 'Wybierz film z listy';

    const oldTracks = videoPlayer.querySelectorAll('track');
    oldTracks.forEach(track => track.remove());

    album.items.forEach((filename) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'list-group-item list-group-item-action d-flex justify-content-between align-items-center p-0 border-secondary border-bottom';
      
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'btn text-truncate text-start text-white flex-grow-1 border-0 rounded-0 py-2 px-3 bg-transparent';
      item.textContent = filename;

      const moveBtn = document.createElement('button');
      moveBtn.className = 'btn btn-sm btn-outline-secondary border-0 me-2 px-2';
      moveBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path fill-rule="evenodd" d="M1.5 1.5A.5.5 0 0 0 1 2v4.8a2.5 2.5 0 0 0 2.5 2.5h9.793l-3.347 3.346a.5.5 0 0 0 .708.708l4.2-4.2a.5.5 0 0 0 0-.708l-4-4a.5.5 0 0 0-.708.708L13.293 8.3H3.5A1.5 1.5 0 0 1 2 6.8V2a.5.5 0 0 0-.5-.5z"/></svg>';

      wrapper.appendChild(item);
      wrapper.appendChild(moveBtn);

      moveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerMove('videos', album.name, filename);
      });

      item.addEventListener('click', () => {
        setActiveItem(videoList, wrapper);
        videoTitle.textContent = filename;
        
        const existingTrack = videoPlayer.querySelector('track');
        if (existingTrack) {
          existingTrack.remove();
        }

        const baseNameMatch = filename.substring(0, filename.lastIndexOf('.'));
        const subFile = album.subs.find(s => s.startsWith(baseNameMatch) && s.endsWith('.vtt'));
        
        if (subFile) {
          const trackElem = document.createElement('track');
          trackElem.kind = 'subtitles';
          trackElem.label = 'Napisy';
          trackElem.srclang = 'pl';
          trackElem.src = `/media/videos/${encodeURIComponent(album.name)}/${encodeURIComponent(subFile)}`;
          trackElem.default = true;
          videoPlayer.appendChild(trackElem);
        }

        videoPlayer.src = `/stream/videos/${encodeURIComponent(album.name)}/${encodeURIComponent(filename)}`;
        
        const savedTime = localStorage.getItem(`vidTime_${filename}`);
        if (savedTime) {
          videoPlayer.currentTime = parseFloat(savedTime);
        }
        
        videoPlayer.play().catch(e => console.error(e));
      });

      videoList.appendChild(wrapper);
    });
  };
};