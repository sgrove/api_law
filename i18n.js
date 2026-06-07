// i18n language switcher for API Law Office
(function() {
  var translations = null;
  var currentLang = localStorage.getItem('apilaw-lang') || 'en';

  function loadTranslations(callback) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', '/translations.json', true);
    xhr.onreadystatechange = function() {
      if (xhr.readyState === 4 && xhr.status === 200) {
        translations = {};
        var data = JSON.parse(xhr.responseText);
        data.phrases.forEach(function(p) {
          translations[p.id] = p;
        });
        callback();
      }
    };
    xhr.send();
  }

  function applyLanguage(lang) {
    if (!translations) return;
    currentLang = lang;
    localStorage.setItem('apilaw-lang', lang);

    // Update all elements with data-i18n attribute
    var elements = document.querySelectorAll('[data-i18n]');
    elements.forEach(function(el) {
      var key = el.getAttribute('data-i18n');
      var t = translations[key];
      if (!t) return;
      var text = t[lang] || t.en;

      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
        el.placeholder = text;
      } else {
        // Preserve child elements (like <br>, <strong>, etc.)
        el.textContent = text;
      }
    });

    // Update data-i18n-html elements (ones that need innerHTML)
    var htmlElements = document.querySelectorAll('[data-i18n-html]');
    htmlElements.forEach(function(el) {
      var key = el.getAttribute('data-i18n-html');
      var t = translations[key];
      if (!t) return;
      el.innerHTML = t[lang] || t.en;
    });

    // Update active state on language buttons
    document.querySelectorAll('.lang-btn').forEach(function(btn) {
      btn.classList.toggle('active', btn.getAttribute('data-lang') === lang);
    });
  }

  function createSwitcher() {
    var nav = document.querySelector('.navbar-collapse .navbar-nav');
    if (!nav) return;

    var li = document.createElement('li');
    li.className = 'nav-item lang-switcher';
    li.innerHTML =
      '<span class="lang-btn' + (currentLang === 'en' ? ' active' : '') + '" data-lang="en">EN</span>' +
      '<span class="lang-sep">|</span>' +
      '<span class="lang-btn' + (currentLang === 'ja' ? ' active' : '') + '" data-lang="ja">日本語</span>' +
      '<span class="lang-sep">|</span>' +
      '<span class="lang-btn' + (currentLang === 'zh' ? ' active' : '') + '" data-lang="zh">中文</span>';

    nav.appendChild(li);

    li.querySelectorAll('.lang-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        applyLanguage(this.getAttribute('data-lang'));
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function() {
    loadTranslations(function() {
      createSwitcher();
      if (currentLang !== 'en') {
        applyLanguage(currentLang);
      }
    });
  });
})();
