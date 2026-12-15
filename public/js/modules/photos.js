import { triggerRename, triggerMove } from './manage.js';

export const initPhotos = () => {
  const photoGallery = document.getElementById('photoGallery');
  const photoAlbumsView = document.getElementById('photoAlbumsView');
  const photosInsideAlbumView = document.getElementById('photosInsideAlbumView');
  const currentPhotoAlbumTitle = document.getElementById('currentPhotoAlbumTitle');
  const backToPhotoAlbumsBtn = document.getElementById('backToPhotoAlbumsBtn');
  const modalPreviewImg = document.getElementById('modalPreviewImg');
  const modalImageTitle = document.getElementById('modalImageTitle');
  const photoModalElement = document.getElementById('photoModal');
  const renameBtn = document.getElementById('renamePhotoAlbumBtn');
  const prevPhotoBtn = document.getElementById('prevPhotoBtn');
  const nextPhotoBtn = document.getElementById('nextPhotoBtn');
  let currentAlbum = null;
  let currentPhotoIndex = 0;
  let currentScale = 1;
  let isPanning = false;
  let startX = 0;
  let startY = 0;
  let translateX = 0;
  let translateY = 0;
  let pinchStartDistance = 0;
  let pinchStartScale = 1;

  if (renameBtn) {
    renameBtn.addEventListener('click', () => {
      triggerRename('photos', currentPhotoAlbumTitle.textContent);
    });
  }

  let photoModal;
  if (photoModalElement && window.bootstrap) {
    photoModal = new bootstrap.Modal(photoModalElement);
  }

  const updateImageTransform = () => {
    if (!modalPreviewImg) return;
    modalPreviewImg.style.transform = `translate(${translateX}px, ${translateY}px) scale(${currentScale})`;
  };

  const resetTransform = () => {
    currentScale = 1;
    translateX = 0;
    translateY = 0;
    isPanning = false;
    pinchStartDistance = 0;
    updateImageTransform();
  };

  const clampScale = () => {
    currentScale = Math.min(Math.max(1, currentScale), 5);
    if (currentScale === 1) {
      translateX = 0;
      translateY = 0;
    }
  };

  const showPhoto = (photoIndex) => {
    if (!currentAlbum || !currentAlbum.items.length || !modalPreviewImg) return;
    const itemCount = currentAlbum.items.length;
    currentPhotoIndex = ((photoIndex % itemCount) + itemCount) % itemCount;
    const filename = currentAlbum.items[currentPhotoIndex];
    resetTransform();
    modalPreviewImg.src = `/media/photos/${encodeURIComponent(currentAlbum.name)}/${encodeURIComponent(filename)}`;
    modalPreviewImg.alt = filename;
    modalImageTitle.textContent = `${currentAlbum.name} / ${filename} (${currentPhotoIndex + 1}/${itemCount})`;
  };

  if (prevPhotoBtn) prevPhotoBtn.addEventListener('click', () => showPhoto(currentPhotoIndex - 1));
  if (nextPhotoBtn) nextPhotoBtn.addEventListener('click', () => showPhoto(currentPhotoIndex + 1));

  document.addEventListener('keydown', (event) => {
    if (!photoModalElement?.classList.contains('show')) return;
    if (event.key === 'ArrowLeft') showPhoto(currentPhotoIndex - 1);
    if (event.key === 'ArrowRight') showPhoto(currentPhotoIndex + 1);
  });

  if (modalPreviewImg) {
    modalPreviewImg.style.transition = 'none';
    modalPreviewImg.style.cursor = 'grab';
    modalPreviewImg.style.maxHeight = '85vh';
    modalPreviewImg.style.objectFit = 'contain';
    const zoomContainer = modalPreviewImg.parentElement;
    zoomContainer.style.overflow = 'hidden';
    zoomContainer.style.display = 'flex';
    zoomContainer.style.alignItems = 'center';
    zoomContainer.style.justifyContent = 'center';
    zoomContainer.style.touchAction = 'none';

    zoomContainer.addEventListener('wheel', (event) => {
      event.preventDefault();
      currentScale += event.deltaY < 0 ? 0.15 : -0.15;
      clampScale();
      updateImageTransform();
    }, { passive: false });

    zoomContainer.addEventListener('mousedown', (event) => {
      if (currentScale > 1) {
        event.preventDefault();
        isPanning = true;
        startX = event.clientX - translateX;
        startY = event.clientY - translateY;
        modalPreviewImg.style.cursor = 'grabbing';
      }
    });

    window.addEventListener('mousemove', (event) => {
      if (!isPanning) return;
      translateX = event.clientX - startX;
      translateY = event.clientY - startY;
      updateImageTransform();
    });

    window.addEventListener('mouseup', () => {
      isPanning = false;
      modalPreviewImg.style.cursor = 'grab';
    });

    const getTouchDistance = (touches) => {
      const deltaX = touches[0].clientX - touches[1].clientX;
      const deltaY = touches[0].clientY - touches[1].clientY;
      return Math.hypot(deltaX, deltaY);
    };

    zoomContainer.addEventListener('touchstart', (event) => {
      if (event.touches.length === 2) {
        event.preventDefault();
        pinchStartDistance = getTouchDistance(event.touches);
        pinchStartScale = currentScale;
        isPanning = false;
      } else if (currentScale > 1 && event.touches.length === 1) {
        isPanning = true;
        startX = event.touches[0].clientX - translateX;
        startY = event.touches[0].clientY - translateY;
      }
    }, { passive: false });

    zoomContainer.addEventListener('touchmove', (event) => {
      if (event.touches.length === 2 && pinchStartDistance > 0) {
        event.preventDefault();
        currentScale = pinchStartScale * (getTouchDistance(event.touches) / pinchStartDistance);
        clampScale();
        updateImageTransform();
        return;
      }
      if (!isPanning || event.touches.length !== 1) return;
      event.preventDefault();
      translateX = event.touches[0].clientX - startX;
      translateY = event.touches[0].clientY - startY;
      updateImageTransform();
    }, { passive: false });

    zoomContainer.addEventListener('touchend', (event) => {
      if (event.touches.length < 2) pinchStartDistance = 0;
      if (event.touches.length === 0) isPanning = false;
    });
  }

  if (photoModalElement) {
    photoModalElement.addEventListener('hidden.bs.modal', resetTransform);
  }

  if (backToPhotoAlbumsBtn) {
    backToPhotoAlbumsBtn.addEventListener('click', () => {
      photosInsideAlbumView.classList.add('d-none');
      photoAlbumsView.classList.remove('d-none');
    });
  }

  return (album) => {
    currentAlbum = album;
    photoAlbumsView.classList.add('d-none');
    photosInsideAlbumView.classList.remove('d-none');
    currentPhotoAlbumTitle.textContent = album.name;
    photoGallery.replaceChildren();

    album.items.forEach((filename, photoIndex) => {
      const col = document.createElement('div');
      col.className = 'col-6 col-md-4 col-lg-3';
      const card = document.createElement('div');
      card.className = 'card bg-dark border-0 gallery-card media-card h-100 shadow-sm';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', `Otwórz zdjęcie ${filename}`);
      const thumbUrl = `/api/thumb/${encodeURIComponent(album.name)}/${encodeURIComponent(filename)}`;
      const img = document.createElement('img');
      img.className = 'gallery-img card-img-top';
      img.src = thumbUrl;
      img.alt = filename;
      img.loading = 'lazy';
      const footer = document.createElement('div');
      footer.className = 'card-footer p-2 d-flex justify-content-between align-items-center border-0 bg-transparent';
      const titleSpan = document.createElement('span');
      titleSpan.className = 'text-truncate small text-secondary flex-grow-1';
      titleSpan.textContent = filename;
      const moveBtn = document.createElement('button');
      moveBtn.type = 'button';
      moveBtn.className = 'btn btn-sm btn-outline-secondary border-0 p-1 ms-1';
      moveBtn.setAttribute('aria-label', `Przenieś plik ${filename}`);
      moveBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path fill-rule="evenodd" d="M1.5 1.5A.5.5 0 0 0 1 2v4.8a2.5 2.5 0 0 0 2.5 2.5h9.793l-3.347 3.346a.5.5 0 0 0 .708.708l4.2-4.2a.5.5 0 0 0 0-.708l-4-4a.5.5 0 0 0-.708.708L13.293 8.3H3.5A1.5 1.5 0 0 1 2 6.8V2a.5.5 0 0 0-.5-.5z"/></svg>';
      footer.append(titleSpan, moveBtn);
      card.append(img, footer);
      col.appendChild(card);
      moveBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        triggerMove('photos', album.name, filename);
      });
      const openPhoto = () => {
        if (!photoModal) return;
        currentAlbum = album;
        showPhoto(photoIndex);
        photoModal.show();
      };
      card.addEventListener('click', openPhoto);
      card.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openPhoto();
        }
      });
      photoGallery.appendChild(col);
    });
  };
};
