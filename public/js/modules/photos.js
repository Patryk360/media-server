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
  
  if (renameBtn) {
    renameBtn.addEventListener('click', () => {
      triggerRename('photos', currentPhotoAlbumTitle.textContent);
    });
  }

  let photoModal;
  if (photoModalElement && window.bootstrap) {
    photoModal = new bootstrap.Modal(photoModalElement);
  }

  let currentScale = 1;
  let isPanning = false;
  let startX = 0;
  let startY = 0;
  let translateX = 0;
  let translateY = 0;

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

    const updateImageTransform = () => {
      modalPreviewImg.style.transform = `translate(${translateX}px, ${translateY}px) scale(${currentScale})`;
    };

    zoomContainer.addEventListener('wheel', (e) => {
      e.preventDefault();
      const zoomStep = 0.15;
      
      if (e.deltaY < 0) {
        currentScale += zoomStep;
      } else {
        currentScale -= zoomStep;
      }
      
      currentScale = Math.min(Math.max(1, currentScale), 5);
      
      if (currentScale === 1) {
        translateX = 0;
        translateY = 0;
      }
      
      updateImageTransform();
    }, { passive: false });

    zoomContainer.addEventListener('mousedown', (e) => {
      if (currentScale > 1) {
        e.preventDefault();
        isPanning = true;
        startX = e.clientX - translateX;
        startY = e.clientY - translateY;
        modalPreviewImg.style.cursor = 'grabbing';
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!isPanning) return;
      translateX = e.clientX - startX;
      translateY = e.clientY - startY;
      updateImageTransform();
    });

    window.addEventListener('mouseup', () => {
      isPanning = false;
      modalPreviewImg.style.cursor = 'grab';
    });

    zoomContainer.addEventListener('touchstart', (e) => {
      if (currentScale > 1 && e.touches.length === 1) {
        isPanning = true;
        startX = e.touches[0].clientX - translateX;
        startY = e.touches[0].clientY - translateY;
      }
    }, { passive: false });

    zoomContainer.addEventListener('touchmove', (e) => {
      if (!isPanning) return;
      e.preventDefault();
      translateX = e.touches[0].clientX - startX;
      translateY = e.touches[0].clientY - startY;
      updateImageTransform();
    }, { passive: false });

    zoomContainer.addEventListener('touchend', () => {
      isPanning = false;
    });
  }

  if (photoModalElement) {
    photoModalElement.addEventListener('hidden.bs.modal', () => {
      currentScale = 1;
      translateX = 0;
      translateY = 0;
      if (modalPreviewImg) {
        modalPreviewImg.style.transform = 'translate(0px, 0px) scale(1)';
      }
    });
  }

  if (backToPhotoAlbumsBtn) {
    backToPhotoAlbumsBtn.addEventListener('click', () => {
      photosInsideAlbumView.classList.add('d-none');
      photoAlbumsView.classList.remove('d-none');
    });
  }

  return (album) => {
    photoAlbumsView.classList.add('d-none');
    photosInsideAlbumView.classList.remove('d-none');
    currentPhotoAlbumTitle.textContent = album.name;
    photoGallery.innerHTML = '';

    album.items.forEach((filename) => {
      const col = document.createElement('div');
      col.className = 'col-6 col-md-4 col-lg-3';

      const card = document.createElement('div');
      card.className = 'card bg-dark border-0 gallery-card media-card h-100 shadow-sm';

      const thumbUrl = `/api/thumb/${encodeURIComponent(album.name)}/${encodeURIComponent(filename)}`;
      const fullUrl = `/media/photos/${encodeURIComponent(album.name)}/${encodeURIComponent(filename)}`;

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
      moveBtn.className = 'btn btn-sm btn-outline-secondary border-0 p-1 ms-1';
      moveBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path fill-rule="evenodd" d="M1.5 1.5A.5.5 0 0 0 1 2v4.8a2.5 2.5 0 0 0 2.5 2.5h9.793l-3.347 3.346a.5.5 0 0 0 .708.708l4.2-4.2a.5.5 0 0 0 0-.708l-4-4a.5.5 0 0 0-.708.708L13.293 8.3H3.5A1.5 1.5 0 0 1 2 6.8V2a.5.5 0 0 0-.5-.5z"/></svg>';

      footer.appendChild(titleSpan);
      footer.appendChild(moveBtn);

      card.appendChild(img);
      card.appendChild(footer);
      col.appendChild(card);

      moveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerMove('photos', album.name, filename);
      });

      card.addEventListener('click', () => {
        if (photoModal) {
          modalPreviewImg.src = fullUrl;
          modalImageTitle.textContent = `${album.name} / ${filename}`;
          photoModal.show();
        }
      });

      photoGallery.appendChild(col);
    });
  };
};