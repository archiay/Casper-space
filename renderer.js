const api = window.casperAPI;
let currentDateKey = new Date().toISOString().slice(0, 10);
let currentPageData = null;

document.addEventListener('DOMContentLoaded', async () => {
  setupUI();
  setupDragAndDrop();
  setupLocalStickers();
  setupFontControls();

  try {
    const savedTheme = await api.getTheme();
    applyTheme(savedTheme || 'theme-default-blue');
  } catch (err) {
    console.error("Theme load failed:", err);
    applyTheme('theme-default-blue');
  }
  
  try {
    await loadPage(currentDateKey);
    await refreshDraftsList();
  } catch (err) {
    console.error("Data load failed:", err);
  }
});

function applyTheme(themeName) {
  document.body.className = themeName;
  document.querySelectorAll('.theme-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.theme === themeName);
  });
}

function setupUI() {
  const dateInput = document.getElementById('date-input');
  const calendarBtn = document.getElementById('btn-calendar');

  // UPDATED: Force calendar to open on simple click
  if (calendarBtn && dateInput) {
    calendarBtn.addEventListener('click', () => {
      try {
        dateInput.showPicker(); // This forces the native calendar to open
      } catch (e) {
        console.log('Browser does not support showPicker, falling back to focus');
        dateInput.focus();
        dateInput.click();
      }
    });

    dateInput.addEventListener('change', (e) => {
      if (e.target.value) loadPage(e.target.value);
    });
  }

  const saveTrigger = () => saveCurrentPage();
  const canvas = document.getElementById('canvas');
  if (canvas) canvas.addEventListener('input', saveTrigger);
  
  const catSelect = document.getElementById('category-select');
  if (catSelect) catSelect.addEventListener('change', saveTrigger);

  const keepBtn = document.getElementById('keep-me');
  if (keepBtn) {
    keepBtn.addEventListener('click', async () => {
      if (!currentPageData) currentPageData = defaultPage(currentDateKey);
      currentPageData.kept = !currentPageData.kept;
      await saveCurrentPage();
      renderPage(currentPageData);
      refreshDraftsList();
    });
  }

  const trashBtn = document.getElementById('btn-trash');
  if (trashBtn) {
    trashBtn.addEventListener('click', async () => {
      if (confirm(`Clear entry for ${currentDateKey}?`)) {
        await api.deletePage(currentDateKey);
        currentPageData = defaultPage(currentDateKey);
        renderPage(currentPageData);
        refreshDraftsList();
      }
    });
  }

  const closeAllOverlays = () => {
    document.querySelectorAll('.overlay').forEach(el => el.classList.add('hidden'));
  };

  const stickerTool = document.getElementById('tool-stickers');
  if (stickerTool) {
    stickerTool.addEventListener('click', function() { 
      closeAllOverlays(); 
      toggleOverlay('sticker-tray', this); 
    });
  }
  const closeStickerBtn = document.getElementById('close-sticker-tray');
  if (closeStickerBtn) {
    closeStickerBtn.addEventListener('click', () => {
      document.getElementById('sticker-tray').classList.add('hidden');
    });
  }

  const styleTool = document.getElementById('tool-style');
  if (styleTool) {
    styleTool.addEventListener('click', function() { 
      closeAllOverlays(); 
      toggleOverlay('style-panel', this); 
    });
  }
  const closeStyleBtn = document.getElementById('close-style-panel');
  if (closeStyleBtn) {
    closeStyleBtn.addEventListener('click', () => {
      document.getElementById('style-panel').classList.add('hidden');
    });
  }

  document.querySelectorAll('.theme-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const theme = btn.dataset.theme;
      applyTheme(theme);
      api.saveTheme(theme);
    });
  });

  const folderTool = document.getElementById('tool-folders');
  if (folderTool) {
    folderTool.addEventListener('click', function() {
      closeAllOverlays(); 
      toggleOverlay('folders-panel', this);
    });
  }
  const closeFolderBtn = document.getElementById('close-folders-panel');
  if (closeFolderBtn) {
    closeFolderBtn.addEventListener('click', () => {
      document.getElementById('folders-panel').classList.add('hidden');
      document.querySelector('.folder-grid').classList.remove('hidden');
      document.getElementById('folder-contents-list').classList.add('hidden');
    });
  }

  document.querySelectorAll('.folder-card').forEach(card => {
    card.addEventListener('click', async () => {
      const category = card.dataset.cat;
      showFolderContents(category);
    });
  });

  const backBtn = document.querySelector('.back-btn');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      document.querySelector('.folder-grid').classList.remove('hidden');
      document.getElementById('folder-contents-list').classList.add('hidden');
    });
  }

  const collectionBtn = document.getElementById('btn-collection');
  if (collectionBtn) {
    collectionBtn.addEventListener('click', async () => {
      const overlay = document.getElementById('collection-overlay');
      const grid = document.getElementById('collection-grid');
      grid.innerHTML = '';
      
      const list = await api.listSavedPages();
      const keptPages = list.filter(p => p.kept);

      keptPages.forEach((page, index) => {
        const card = document.createElement('div');
        card.className = 'collection-card';
        card.style.animationDelay = `${index * 0.05}s`; 
        
        const stickerImg = page.sticker ? `<img src="${page.sticker}">` : '<span style="font-size:40px">📝</span>';
        
        card.innerHTML = `
          <div class="c-preview">${stickerImg}</div>
          <div class="c-date">${page.date}</div>
          <div class="c-mood">${getMoodIcon(page.category)}</div>
        `;
        card.addEventListener('click', () => {
          loadPage(page.date);
          overlay.classList.add('hidden');
        });
        grid.appendChild(card);
      });

      overlay.classList.remove('hidden');
    });
  }

  const closeCollBtn = document.getElementById('close-collection');
  if (closeCollBtn) {
    closeCollBtn.addEventListener('click', () => {
      document.getElementById('collection-overlay').classList.add('hidden');
    });
  }

  const fileInput = document.getElementById('file-input');
  const uploadTool = document.getElementById('tool-upload');
  
  if (uploadTool && fileInput) {
    uploadTool.addEventListener('click', () => fileInput.click());
    
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file && file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (event) => {
          placeSticker({ src: event.target.result, left: '50px', top: '50px' });
          saveCurrentPage();
        };
        reader.readAsDataURL(file);
      }
      e.target.value = '';
    });
  }
}

function setupFontControls() {
  const fontSelect = document.getElementById('font-family-select');
  const canvas = document.getElementById('canvas');
  
  if (fontSelect && canvas) {
    fontSelect.addEventListener('change', (e) => {
      canvas.style.fontFamily = e.target.value;
    });
  }

  document.getElementById('fmt-bold').addEventListener('click', () => {
    document.execCommand('bold', false, null);
    canvas.focus();
  });
  
  document.getElementById('fmt-italic').addEventListener('click', () => {
    document.execCommand('italic', false, null);
    canvas.focus();
  });
  
  document.getElementById('fmt-underline').addEventListener('click', () => {
    document.execCommand('underline', false, null);
    canvas.focus();
  });
}

function getMoodIcon(cat) {
  if(cat === 'core-memories') return '🌟';
  if(cat === 'lazy-days') return '☁️';
  if(cat === 'gloomy-ones') return '🌧️';
  if(cat === 'infuriating-days') return '😤';
  return '';
}

async function showFolderContents(category) {
  document.querySelector('.folder-grid').classList.add('hidden');
  const listContainer = document.querySelector('.list-items');
  const listView = document.getElementById('folder-contents-list');
  listView.classList.remove('hidden');
  listContainer.innerHTML = 'Loading...';

  const list = await api.listSavedPages();
  const matchResults = await Promise.all(list.map(async (p) => {
    if (!p.kept) return false; 
    const cat = await getPageCategory(p.date);
    return cat === category;
  }));
  const filtered = list.filter((_, index) => matchResults[index]);
  
  listContainer.innerHTML = '';
  if (filtered.length === 0) {
    listContainer.innerHTML = '<div style="padding:20px; text-align:center; opacity:0.6;">No entries yet</div>';
    return;
  }

  filtered.forEach(page => {
    const row = document.createElement('div');
    row.className = 'folder-row';
    row.innerHTML = `<span>${page.date}</span>`;
    row.onclick = () => {
      loadPage(page.date);
      document.getElementById('folders-panel').classList.add('hidden');
      document.querySelector('.folder-grid').classList.remove('hidden');
      document.getElementById('folder-contents-list').classList.add('hidden');
    };
    listContainer.appendChild(row);
  });
}

async function getPageCategory(date) {
  const data = await api.getPage(date);
  return data ? data.category : 'uncategorized';
}

function defaultPage(date) {
  return { date, html: '', stickers: [], kept: false, category: 'uncategorized' };
}

async function loadPage(date) {
  currentDateKey = date;
  currentPageData = await api.getPage(date);
  if (!currentPageData) currentPageData = defaultPage(date);
  renderPage(currentPageData);
}

function renderPage(data) {
  const canvas = document.getElementById('canvas');
  const keepBtn = document.getElementById('keep-me');
  const catSelect = document.getElementById('category-select');

  if (canvas) canvas.innerHTML = data.html || '';
  if (catSelect) catSelect.value = data.category || 'uncategorized';
  
  document.querySelectorAll('.sticker-wrapper').forEach(el => el.remove());
  if (data.stickers) data.stickers.forEach(s => placeSticker(s));

  if (keepBtn) {
    if (data.kept) {
      keepBtn.classList.add('kept');
      keepBtn.innerText = "Kept ✓";
    } else {
      keepBtn.classList.remove('kept');
      keepBtn.innerText = "Keep me";
    }
  }
}

async function saveCurrentPage() {
  const canvas = document.getElementById('canvas');
  const catSelect = document.getElementById('category-select');
  
  if (!currentPageData) currentPageData = defaultPage(currentDateKey);
  if (canvas) currentPageData.html = canvas.innerHTML;
  if (catSelect) currentPageData.category = catSelect.value;
  
  const stickers = [];
  document.querySelectorAll('.sticker-wrapper').forEach(wrapper => {
    const img = wrapper.querySelector('img');
    stickers.push({ 
      src: img.src, 
      left: wrapper.style.left, 
      top: wrapper.style.top,
      width: wrapper.style.width
    });
  });
  currentPageData.stickers = stickers;
  
  await api.savePage(currentDateKey, currentPageData);
}

async function refreshDraftsList() {
  const list = await api.listSavedPages();
  const container = document.getElementById('drafts-list');
  if (!container) return;
  
  container.innerHTML = '';
  list.forEach(page => {
    if (page.kept) {
      const card = document.createElement('div');
      card.className = 'draft-card';
      const stickerImg = page.sticker ? `<img src="${page.sticker}">` : '📝';
      card.innerHTML = `<div class="date-bar">${page.date}</div><div class="preview">${stickerImg}</div>`;
      card.addEventListener('click', () => loadPage(page.date));
      container.appendChild(card);
    }
  });
}

function setupLocalStickers() {
  const stickers = document.querySelectorAll('#stickers img');
  stickers.forEach(img => {
    img.draggable = true;
    img.ondragstart = (e) => {
      e.dataTransfer.effectAllowed = 'copy'; 
      e.dataTransfer.setData('text/plain', img.src);
      e.dataTransfer.setData('application/casper-sticker', 'true');
    };
    img.onclick = () => {
      placeSticker({ src: img.src, left: '50px', top: '50px' });
      saveCurrentPage();
    };
  });
}

function setupDragAndDrop() {
  window.addEventListener('dragover', (e) => {
    e.preventDefault(); 
    e.dataTransfer.dropEffect = 'copy';
  }, true); 

  window.addEventListener('drop', (e) => {
    const isSticker = e.dataTransfer.getData('application/casper-sticker');
    if (isSticker !== 'true') return;

    e.preventDefault();
    const dropZone = document.querySelector('.window-body');
    
    if (dropZone && dropZone.contains(e.target)) {
      const src = e.dataTransfer.getData('text/plain');
      const rect = dropZone.getBoundingClientRect();
      const x = e.clientX - rect.left - 35; 
      const y = e.clientY - rect.top - 35;
      placeSticker({ src, left: `${x}px`, top: `${y}px` });
      saveCurrentPage();
    }
  }, true);
}

function toggleOverlay(id, triggerElement) {
  const el = document.getElementById(id);
  if (!el) return;
  
  if (!el.classList.contains('hidden') && el.dataset.trigger === triggerElement.id) {
    el.classList.add('hidden');
    return;
  }
  el.classList.remove('hidden');
  el.dataset.trigger = triggerElement.id;

  const rect = triggerElement.getBoundingClientRect();
  let top = rect.top;
  let left = rect.right + 15;
  if (top + el.offsetHeight > window.innerHeight) {
    top = window.innerHeight - el.offsetHeight - 20;
  }
  el.style.top = `${top}px`;
  el.style.left = `${left}px`;
}

function placeSticker(data) {
  const wrapper = document.createElement('div');
  wrapper.className = 'sticker-wrapper';
  wrapper.style.position = 'absolute'; 
  wrapper.style.zIndex = '50';
  wrapper.style.display = 'inline-block';
  wrapper.style.left = data.left;
  wrapper.style.top = data.top;
  wrapper.style.width = data.width || '100px'; 
  wrapper.style.height = 'auto';

  const img = document.createElement('img');
  img.src = data.src;
  img.style.width = '100%';
  img.style.height = '100%';
  img.style.display = 'block';
  img.style.userSelect = 'none';
  img.draggable = false; 
  
  const deleteBtn = document.createElement('div');
  deleteBtn.className = 'sticker-delete-btn';
  deleteBtn.innerHTML = '✕';
  deleteBtn.onclick = (e) => {
    e.stopPropagation(); 
    if (confirm('Remove this sticker?')) {
      wrapper.remove();
      saveCurrentPage();
    }
  };

  const resizeHandle = document.createElement('div');
  resizeHandle.className = 'sticker-resize-handle';
  
  resizeHandle.onmousedown = function(e) {
    e.stopPropagation(); e.preventDefault();
    const startX = e.clientX;
    const startWidth = parseFloat(getComputedStyle(wrapper).width);
    function doResize(moveEvent) {
      const newWidth = startWidth + (moveEvent.clientX - startX);
      if (newWidth > 30) wrapper.style.width = newWidth + 'px';
    }
    function stopResize() {
      document.removeEventListener('mousemove', doResize);
      document.removeEventListener('mouseup', stopResize);
      saveCurrentPage();
    }
    document.addEventListener('mousemove', doResize);
    document.addEventListener('mouseup', stopResize);
  };

  wrapper.onmousedown = function(event) {
    if (event.target === deleteBtn || event.target === resizeHandle) return;
    let shiftX = event.clientX - wrapper.getBoundingClientRect().left;
    let shiftY = event.clientY - wrapper.getBoundingClientRect().top;
    const parentRect = document.querySelector('.window-body').getBoundingClientRect();
    function moveAt(pageX, pageY) {
      let newLeft = pageX - shiftX - parentRect.left;
      let newTop = pageY - shiftY - parentRect.top;
      wrapper.style.left = newLeft + 'px';
      wrapper.style.top = newTop + 'px';
    }
    function onMouseMove(event) { moveAt(event.pageX, event.pageY); }
    document.addEventListener('mousemove', onMouseMove);
    
    // Safety: Remove listeners if mouse leaves window or button is released
    function onMouseUp() {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('mouseleave', onMouseUp);
      saveCurrentPage();
    }
    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('mouseleave', onMouseUp);
  };

  wrapper.appendChild(img);
  wrapper.appendChild(deleteBtn);
  wrapper.appendChild(resizeHandle);
  document.querySelector('.window-body').appendChild(wrapper);
}