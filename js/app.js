document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const body = document.body;
  const settingsBtn = document.getElementById('openSettingsBtn');
  const closeSettingsBtn = document.getElementById('closeSettingsBtn');
  const settingsPanel = document.getElementById('settingsPanel');
  const settingsOverlay = document.getElementById('settingsOverlay');
  
  const themeBtns = document.querySelectorAll('.theme-btn');
  const zoomSlider = document.getElementById('zoomSlider');
  const toggleSeparators = document.getElementById('toggleSeparators');
  
  const importFile = document.getElementById('importFile');
  
  const dictBody = document.getElementById('dictBody');
  const itemCount = document.getElementById('itemCount');
  const searchInput = document.getElementById('searchInput');
  const sortSelect = document.getElementById('sortSelect');

  // State
  let dictionaryData = [];
  let showSeparators = true;

  // Settings Panel Logic
  const openSettings = () => {
    settingsPanel.classList.add('visible');
    settingsOverlay.classList.add('visible');
  };

  const closeSettings = () => {
    settingsPanel.classList.remove('visible');
    settingsOverlay.classList.remove('visible');
  };

  settingsBtn.addEventListener('click', openSettings);
  closeSettingsBtn.addEventListener('click', closeSettings);
  settingsOverlay.addEventListener('click', closeSettings);

  // Theme Logic
  const applyTheme = (themeName) => {
    body.setAttribute('data-theme', themeName);
    themeBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.themeVal === themeName);
    });
    localStorage.setItem('lexa_reader_theme', themeName);
  };

  themeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      applyTheme(btn.dataset.themeVal);
    });
  });

  // Zoom Logic
  zoomSlider.addEventListener('input', (e) => {
    const val = e.target.value;
    document.documentElement.style.setProperty('--zoom-level', `${val * 16}px`);
    localStorage.setItem('lexa_reader_zoom', val);
  });

  // Initial Load from LocalStorage
  const savedTheme = localStorage.getItem('lexa_reader_theme') || 'light';
  const savedZoom = localStorage.getItem('lexa_reader_zoom') || '1.0';
  
  applyTheme(savedTheme);
  zoomSlider.value = savedZoom;
  document.documentElement.style.setProperty('--zoom-level', `${savedZoom * 16}px`);

  // Separator logic
  toggleSeparators.addEventListener('change', (e) => {
    showSeparators = e.target.checked;
    renderDictionary();
  });

  // Import JSON Logic
  importFile.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target.result);
        if (Array.isArray(json)) {
          dictionaryData = json;
          searchInput.value = '';
          sortSelect.value = 'original';
          renderDictionary();
          closeSettings();
        } else {
          alert('Invalid file format. Must be a JSON array.');
        }
      } catch (err) {
        alert('Error parsing JSON file.');
      }
    };
    reader.readAsText(file);
  });

  // Search & Sort Logic
  searchInput.addEventListener('input', renderDictionary);
  sortSelect.addEventListener('change', renderDictionary);

  // Data Normalization helper
  function normalizeData(json) {
    if (Array.isArray(json)) {
      return json;
    }
    if (json && typeof json === 'object') {
      if (Array.isArray(json.dictionary)) {
        return json.dictionary;
      }
      // Legacy format: { "word": "translation" }
      return Object.entries(json).map(([k, v]) => ({
        type: 'word',
        word: k,
        translation: v
      }));
    }
    return null;
  }

  // Auto-load dictionary from lexa-translateed
  const autoLoadDictionary = async () => {
    try {
      const response = await fetch('../lexa-translateed/dictionary.json');
      if (response.ok) {
        const json = await response.json();
        const normalized = normalizeData(json);
        if (normalized) {
          dictionaryData = normalized;
          renderDictionary();
        }
      }
    } catch (err) {
      console.log('Could not auto-load dictionary.json, please import manually.', err);
    }
  };

  // Initial fetch
  autoLoadDictionary();

  // Rendering
  function renderDictionary() {
    const query = searchInput.value.toLowerCase();
    const sortBy = sortSelect.value; // 'original', 'az', 'za'

    let displayData = dictionaryData.filter(item => {
      if (item.type === 'separator' && !showSeparators) return false;
      
      if (query && item.type === 'word') {
        const wordMatch = item.word && item.word.toLowerCase().includes(query);
        const transMatch = item.translation && item.translation.toLowerCase().includes(query);
        return wordMatch || transMatch;
      }
      
      if (query && item.type === 'separator') {
        const tagValue = item.tag && item.tag.value ? item.tag.value.toLowerCase() : '';
        return tagValue.includes(query);
      }

      return true;
    });

    if (sortBy === 'az') {
      displayData = [...displayData].sort((a, b) => {
        if (a.type === 'separator' || b.type === 'separator') return 0;
        return (a.word || '').localeCompare(b.word || '');
      });
    } else if (sortBy === 'za') {
      displayData = [...displayData].sort((a, b) => {
        if (a.type === 'separator' || b.type === 'separator') return 0;
        return (b.word || '').localeCompare(a.word || '');
      });
    }

    if (displayData.length === 0) {
       dictBody.innerHTML = `
        <div class="empty-state">
          <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <p>No items found.</p>
        </div>
      `;
       itemCount.textContent = '0 items';
       return;
    }

    let wordsCount = displayData.filter(i => i.type === 'word' || (!i.type && i.word)).length;
    itemCount.textContent = `${wordsCount} word${wordsCount !== 1 ? 's' : ''}`;

    let html = '';
    
    displayData.forEach(item => {
      if (item.type === 'separator') {
        const colorClass = item.color ? `separator-${item.color}` : 'separator-default';
        const styleClass = item.style === 'bold' ? 'separator-bold' : '';
        const tagVal = item.tag && item.tag.value ? item.tag.value : 'Section';

        html += `
          <div class="dict-separator">
            <span class="separator-content ${colorClass} ${styleClass}">${escapeHtml(tagVal)}</span>
          </div>
        `;
      } else if (item.type === 'word' || (!item.type && item.word)) {
        html += `
          <div class="dict-item">
            <div class="dict-word">${escapeHtml(item.word || '')}</div>
            <div class="dict-translation">${escapeHtml(item.translation || '')}</div>
          </div>
        `;
      }
    });

    dictBody.innerHTML = html;
  }

  // Import JSON Logic
  importFile.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target.result);
        const normalized = normalizeData(json);
        if (normalized) {
          dictionaryData = normalized;
          searchInput.value = '';
          sortSelect.value = 'original';
          renderDictionary();
          closeSettings();
        } else {
          alert('Invalid file format. The file does not appear to contain dictionary data.');
        }
      } catch (err) {
        alert('Error parsing JSON file. Make sure it is valid JSON.');
      }
      // Reset input so the same file can be selected again
      e.target.value = '';
    };
    reader.readAsText(file);
  });

  // Util
  function escapeHtml(unsafe) {
    if (!unsafe) return '';
    if (typeof unsafe !== 'string') return String(unsafe);
    return unsafe
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
  }
});
