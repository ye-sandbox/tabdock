(function () {
  var script = document.currentScript;
  var prefix = (script && script.getAttribute('data-prefix')) || 'tabdock';
  var root = document.documentElement;

  var VALID_SCHEMES = { system: true, dark: true, light: true };
  var VALID_PALETTES = {
    slate: true,
    zinc: true,
    stone: true,
    neutral: true,
    graphite: true,
    nord: true,
    catppuccin: true,
    tokyo: true,
    dracula: true,
    gruvbox: true,
    solarized: true,
    rosepine: true,
    everforest: true,
    kanagawa: true,
    paper: true,
    sand: true,
    contrast: true,
    colorblind: true,
  };
  var VALID_ACCENTS = {
    neutral: true,
    blue: true,
    emerald: true,
    violet: true,
    amber: true,
    rose: true,
    teal: true,
  };
  var LEGACY_ACCENT_MAP = {
    cobalt: 'blue',
    crimson: 'rose',
    indigo: 'violet',
  };
  var VALID_DENSITIES = { compact: true, comfortable: true };
  var VALID_FONTS = { sans: true, humanist: true, legible: true, mono: true };
  var VALID_TEXT_SCALES = { 100: true, 112: true, 125: true };
  var LEGACY_SCALE_MAP = { sm: '100', md: '100', lg: '112' };

  var DEFAULTS = {
    scheme: 'dark',
    palette: 'slate',
    accent: 'blue',
    density: 'comfortable',
    solid: false,
    font: 'sans',
    textScale: '100',
    underline: false,
  };

  var listeners = [];

  function readKey(key) {
    try {
      return localStorage.getItem(prefix + '-' + key);
    } catch (_) {
      return null;
    }
  }

  function writeKey(key, value) {
    try {
      localStorage.setItem(prefix + '-' + key, value);
    } catch (_) {
      // Ignore storage quota or restricted context errors
    }
  }

  function normalizeState(raw) {
    var scheme = raw && VALID_SCHEMES[raw.scheme] ? raw.scheme : DEFAULTS.scheme;
    var palette = raw && VALID_PALETTES[raw.palette] ? raw.palette : DEFAULTS.palette;

    var rawAccent = raw && raw.accent ? LEGACY_ACCENT_MAP[raw.accent] || raw.accent : '';
    var accent = VALID_ACCENTS[rawAccent] ? rawAccent : DEFAULTS.accent;

    var density = raw && VALID_DENSITIES[raw.density] ? raw.density : DEFAULTS.density;
    var font = raw && VALID_FONTS[raw.font] ? raw.font : DEFAULTS.font;

    var rawScale =
      raw && raw.textScale ? LEGACY_SCALE_MAP[String(raw.textScale)] || String(raw.textScale) : '';
    var textScale = VALID_TEXT_SCALES[rawScale] ? rawScale : DEFAULTS.textScale;

    return {
      scheme: scheme,
      palette: palette,
      accent: accent,
      density: density,
      solid: Boolean(raw && raw.solid),
      font: font,
      textScale: textScale,
      underline: Boolean(raw && raw.underline),
    };
  }

  function loadFromStorage() {
    return normalizeState({
      scheme: readKey('scheme'),
      palette: readKey('palette'),
      accent: readKey('accent'),
      density: readKey('density'),
      solid: readKey('solid') === 'true',
      font: readKey('font'),
      textScale: readKey('text-scale'),
      underline: readKey('underline') === 'true',
    });
  }

  function applyDom(state) {
    var prefersDark =
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var resolvedScheme =
      state.scheme === 'system' ? (prefersDark ? 'dark' : 'light') : state.scheme;

    root.setAttribute('data-scheme-pref', state.scheme);
    root.setAttribute('data-scheme', resolvedScheme);
    root.setAttribute('data-palette', state.palette);
    root.setAttribute('data-accent', state.accent);
    root.setAttribute('data-density', state.density);
    root.setAttribute('data-font', state.font);
    root.setAttribute('data-text-scale', state.textScale);

    if (state.solid) {
      root.setAttribute('data-solid', 'true');
    } else {
      root.removeAttribute('data-solid');
    }

    if (state.palette === 'contrast') {
      root.setAttribute('data-contrast', 'true');
    } else {
      root.removeAttribute('data-contrast');
    }

    if (state.underline) {
      root.setAttribute('data-underline', 'true');
    } else {
      root.removeAttribute('data-underline');
    }

    if (resolvedScheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }

  function persistState(state) {
    writeKey('scheme', state.scheme);
    writeKey('palette', state.palette);
    writeKey('accent', state.accent);
    writeKey('density', state.density);
    writeKey('solid', String(state.solid));
    writeKey('font', state.font);
    writeKey('text-scale', state.textScale);
    writeKey('underline', String(state.underline));
  }

  var currentState = loadFromStorage();
  applyDom(currentState);

  function cloneState(state) {
    return {
      scheme: state.scheme,
      palette: state.palette,
      accent: state.accent,
      density: state.density,
      solid: state.solid,
      font: state.font,
      textScale: state.textScale,
      underline: state.underline,
    };
  }

  function notify() {
    var snapshot = cloneState(currentState);
    for (var i = 0; i < listeners.length; i += 1) {
      try {
        listeners[i](snapshot);
      } catch (_) {
        // Ignore subscriber error
      }
    }
  }

  var api = {
    prefix: prefix,
    get: function () {
      return cloneState(currentState);
    },
    set: function (partial) {
      var merged = cloneState(currentState);
      if (partial && typeof partial === 'object') {
        for (var k in partial) {
          if (Object.prototype.hasOwnProperty.call(partial, k) && partial[k] !== undefined) {
            merged[k] = partial[k];
          }
        }
      }
      currentState = normalizeState(merged);
      applyDom(currentState);
      persistState(currentState);
      notify();
      return cloneState(currentState);
    },
    reset: function () {
      currentState = normalizeState(DEFAULTS);
      applyDom(currentState);
      persistState(currentState);
      notify();
      return cloneState(currentState);
    },
    subscribe: function (listener) {
      if (typeof listener !== 'function') {
        return function () {};
      }
      listeners.push(listener);
      return function () {
        listeners = listeners.filter(function (fn) {
          return fn !== listener;
        });
      };
    },
  };

  window.TablynTheme = api;

  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var onSchemeChange = function () {
      if (currentState.scheme === 'system') {
        applyDom(currentState);
        notify();
      }
    };
    if (mq.addEventListener) {
      mq.addEventListener('change', onSchemeChange);
    } else if (mq.addListener) {
      mq.addListener(onSchemeChange);
    }
  }

  window.addEventListener('storage', function (event) {
    if (!event.key || event.key.indexOf(prefix + '-') !== 0) return;
    currentState = loadFromStorage();
    applyDom(currentState);
    notify();
  });
})();
