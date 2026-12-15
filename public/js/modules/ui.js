export const setActiveItem = (listElement, activeBtn) => {
  const currentActive = listElement.querySelector('.active');
  if (currentActive) currentActive.classList.remove('active');
  activeBtn.classList.add('active');
};

export const getIcon = (type) => {
  if (type === 'videos') {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" fill="currentColor" viewBox="0 0 16 16"><path d="M0 12V4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2zm6.79-6.907A.5.5 0 0 0 6 5.5v5a.5.5 0 0 0 .79.407l3.5-2.5a.5.5 0 0 0 0-.814z"/></svg>';
  }
  if (type === 'photos') {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" fill="currentColor" viewBox="0 0 16 16"><path d="M.002 3a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2zm1 9v1a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5l-3.777-1.947a.5.5 0 0 0-.577.093l-3.71 3.71-2.66-1.772a.5.5 0 0 0-.63.062zm5-6.5a1.5 1.5 0 1 0-3 0 1.5 1.5 0 0 0 3 0"/></svg>';
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" fill="currentColor" viewBox="0 0 16 16"><path d="M9 13c0 1.105-1.12 2-2.5 2S4 14.105 4 13s1.12-2 2.5-2 2.5.895 2.5 2z"/><path fill-rule="evenodd" d="M9 3v10H8V3h1z"/><path d="M8 2.82a1 1 0 0 1 .804-.98l3-.6A1 1 0 0 1 13 2.22V4L8 5V2.82z"/></svg>';
};

export const getFileWord = (count) => {
  if (count === 1) return 'plik';
  if (count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 10 || count % 100 >= 20)) return 'pliki';
  return 'plików';
};

const makeKeyboardActivatable = (element, label, onActivate) => {
  element.setAttribute('role', 'button');
  element.setAttribute('tabindex', '0');
  element.setAttribute('aria-label', label);
  element.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onActivate();
    }
  });
};

export const renderAlbums = (albums, viewElement, type, onAlbumClick) => {
  viewElement.replaceChildren();
  const addCol = document.createElement('div');
  addCol.className = 'col-6 col-md-4 col-lg-3';
  const addCard = document.createElement('div');
  addCard.className = 'card border-0 gallery-card media-card h-100 shadow-sm d-flex flex-column justify-content-center align-items-center text-secondary p-3';
  addCard.style.minHeight = '270px';
  addCard.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" fill="currentColor" class="mb-3 text-primary" viewBox="0 0 16 16" style="transition: transform 0.2s;">
      <path d="M8 4a.5.5 0 0 1 .5.5v3h3a.5.5 0 0 1 0 1h-3v3a.5.5 0 0 1-1 0v-3h-3a.5.5 0 0 1 0-1h3v-3A.5.5 0 0 1 8 4z"/>
      <path d="M.54 3.87.5 3a2 2 0 0 1 2-2h3.672a2 2 0 0 1 1.414.586l.828.828A2 2 0 0 0 9.828 3h3.982a2 2 0 0 1 1.992 2.181l-.637 7A2 2 0 0 1 13.174 14H2.826a2 2 0 0 1-1.991-1.819l-.637-7a1.99 1.99 0 0 1 .342-1.31zM2.19 4a1 1 0 0 0-.996 1.09l.637 7a1 1 0 0 0 .995.91h10.348a1 1 0 0 0 .995-.91l.637-7A1 1 0 0 0 13.81 4H2.19zm4.69-1.707A1 1 0 0 0 6.172 2H2.5a1 1 0 0 0-1 .981l.006.139C1.72 3.042 1.95 3 2.19 3h5.396l-.707-.707z"/>
    </svg>
    <span class="fw-bold text-white mt-1">Nowy folder</span>
  `;
  addCard.addEventListener('mouseenter', () => {
    addCard.querySelector('svg').style.transform = 'scale(1.2)';
  });
  addCard.addEventListener('mouseleave', () => {
    addCard.querySelector('svg').style.transform = 'scale(1)';
  });
  const openCreateFolder = () => {
    document.getElementById('createFolderType').value = type;
    document.getElementById('createFolderName').value = '';
    new bootstrap.Modal(document.getElementById('createFolderModal')).show();
  };
  addCard.addEventListener('click', openCreateFolder);
  makeKeyboardActivatable(addCard, 'Utwórz nowy folder', openCreateFolder);
  addCol.appendChild(addCard);
  viewElement.appendChild(addCol);

  albums.forEach((album) => {
    const col = document.createElement('div');
    col.className = 'col-6 col-md-4 col-lg-3';
    const card = document.createElement('div');
    card.className = 'card border-0 gallery-card media-card h-100 shadow-sm';
    if (type === 'photos' && album.cover) {
      const coverImage = document.createElement('img');
      coverImage.src = `/api/thumb/${encodeURIComponent(album.name)}/${encodeURIComponent(album.cover)}`;
      coverImage.className = 'gallery-img card-img-top';
      coverImage.alt = album.name;
      coverImage.loading = 'lazy';
      card.appendChild(coverImage);
    } else {
      const iconWrapper = document.createElement('div');
      iconWrapper.className = 'album-icon-wrapper card-img-top';
      iconWrapper.innerHTML = getIcon(type);
      card.appendChild(iconWrapper);
    }
    const cardBody = document.createElement('div');
    cardBody.className = 'card-body p-3';
    const cardTitle = document.createElement('h6');
    cardTitle.className = 'card-title text-truncate fw-bold mb-1 text-white';
    cardTitle.textContent = album.name;
    const cardMeta = document.createElement('small');
    cardMeta.className = 'text-secondary';
    cardMeta.textContent = `${album.count} ${getFileWord(album.count)}`;
    cardBody.append(cardTitle, cardMeta);
    card.appendChild(cardBody);
    card.addEventListener('click', () => onAlbumClick(album));
    makeKeyboardActivatable(card, `Otwórz folder ${album.name}`, () => onAlbumClick(album));
    col.appendChild(card);
    viewElement.appendChild(col);
  });
};
