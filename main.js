const { BasesView, Plugin } = require('obsidian');

const VIEW_TYPE = 'dream-bookcase';
const PALETTE = [
  ['#5e2d33', '#f5efe4'], ['#24483f', '#f5efe4'], ['#2b4566', '#f5efe4'],
  ['#a87538', '#1d1713'], ['#cfc6b0', '#1d1713'], ['#5f4570', '#f5efe4'],
  ['#636a3a', '#f5efe4'], ['#2f6c74', '#f5efe4'], ['#97493b', '#f5efe4']
];

function spineTitle(title) {
  if (title.length <= 34) return title;
  const first = title.split(/\s[:—–-]\s|:/)[0].trim();
  if (first.length >= 8 && first.length <= 34) return first;
  return `${title.slice(0, 32).trimEnd()}…`;
}

function plain(value) {
  if (value == null) return '';
  return String(value).replace(/^\[\[|\]\]$/g, '').trim();
}

function valueOf(entry, property) {
  const value = entry.getValue(property);
  return value && value.isTruthy() ? plain(value.toString()) : '';
}

function coverUrl(app, entry) {
  const raw = valueOf(entry, 'note.cover image');
  if (!raw) return '';
  const target = raw.match(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/)?.[1] || raw;
  const file = app.metadataCache.getFirstLinkpathDest(target, entry.file.path);
  return file ? app.vault.getResourcePath(file) : '';
}

function widthForPages(raw) {
  const pages = Number(raw);
  return Number.isFinite(pages) && pages > 0
    ? Math.max(28, Math.min(82, Math.round(24 + pages * 0.09)))
    : 48;
}

function hashString(str) {
  return [...str].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) | 0, 0);
}

// Small deterministic PRNG so every book keeps the same look across re-renders.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Linen book cloth, per binding. Every spine gets the same fine weave (jackets and leather
// included) at a different weight: `weave` = share of the regular over/under thread pattern vs.
// irregular thread noise, `slub` = strength of the occasional thick horizontal weft slub,
// `contrast` = final tonal spread around mid grey. Blended with `overlay`, so it stays subtle.
const BINDINGS = {
  cloth: { strength: .3, spec: .08, weave: .48, slub: .06, contrast: .95 },
  leather: { strength: .22, spec: .12, weave: .3, slub: .03, contrast: .85 },
  paper: { strength: .22, spec: .1, weave: .38, slub: .04, contrast: .9 }
};
const TEXTURES = new Map();

// One tile = a 2px-thread plain weave (warp over weft, then weft over warp, each thread with a
// soft rounded highlight), roughened by two stretched noise fields that read as individual warp
// and weft threads of uneven thickness, plus sparse horizontal slubs and a broad mottle. No
// raised cells: the regular part is low-contrast and mostly carried by the thread noise.
function textureFor(kind, seed) {
  const key = `${kind}:${seed}`;
  if (TEXTURES.has(key)) return TEXTURES.get(key);
  const { weave, slub, contrast } = BINDINGS[kind];
  const [w, h] = [96, 160];
  // Field mean before the tone curve (pattern ≈ .57, noise ≈ .5, slubs add a little), so the
  // tile is recentred on overlay's neutral grey and does not shift the cloth colour.
  const mean = .57 * weave + .5 * (1 - weave) + .03 * slub;
  const intercept = (.5 - contrast * mean).toFixed(3);
  const gray = "values='1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1'";
  const curve = `type='linear' slope='${contrast}' intercept='${intercept}'`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'><defs>`
    + "<pattern id='w' width='4' height='4' patternUnits='userSpaceOnUse'>"
    + "<rect width='4' height='4' fill='#7e7e7e'/>"
    + "<rect width='2' height='2' fill='#8e8e8e'/><rect x='2' y='2' width='2' height='2' fill='#8e8e8e'/>"
    + "<rect x='.5' width='1' height='2' fill='#9b9b9b'/><rect x='2.5' y='2' width='1' height='2' fill='#9b9b9b'/>"
    + "<rect x='2' width='2' height='2' fill='#8a8a8a'/><rect y='2' width='2' height='2' fill='#8a8a8a'/>"
    + "<rect x='2' y='.5' width='2' height='1' fill='#969696'/><rect y='2.5' width='2' height='1' fill='#969696'/>"
    + "</pattern>"
    + "<filter id='f' x='0' y='0' width='1' height='1' color-interpolation-filters='sRGB'>"
    + `<feTurbulence type='fractalNoise' baseFrequency='.62 .028' numOctaves='2' seed='${seed}' stitchTiles='stitch'/>`
    + `<feColorMatrix ${gray} result='warp'/>`
    + `<feTurbulence type='fractalNoise' baseFrequency='.03 .58' numOctaves='2' seed='${seed + 5}' stitchTiles='stitch'/>`
    + `<feColorMatrix ${gray} result='weft'/>`
    + `<feTurbulence type='fractalNoise' baseFrequency='.014 .22' numOctaves='2' seed='${seed + 11}' stitchTiles='stitch'/>`
    + "<feColorMatrix values='4.5 0 0 0 -2.6 4.5 0 0 0 -2.6 4.5 0 0 0 -2.6 0 0 0 0 1' result='slub'/>"
    + `<feTurbulence type='fractalNoise' baseFrequency='.025 .018' numOctaves='2' seed='${seed + 17}' stitchTiles='stitch'/>`
    + `<feColorMatrix ${gray} result='mottle'/>`
    + "<feComposite in='warp' in2='weft' operator='arithmetic' k2='.5' k3='.5' result='threads'/>"
    + `<feComposite in='SourceGraphic' in2='threads' operator='arithmetic' k2='${weave}' k3='${(1 - weave).toFixed(2)}' result='cloth'/>`
    + `<feComposite in='cloth' in2='slub' operator='arithmetic' k2='1' k3='${slub}' result='slubbed'/>`
    + "<feComposite in='slubbed' in2='mottle' operator='arithmetic' k2='.97' k3='.03' result='m'/>"
    + `<feComponentTransfer in='m'><feFuncR ${curve}/><feFuncG ${curve}/><feFuncB ${curve}/></feComponentTransfer>`
    + `</filter></defs><rect width='${w}' height='${h}' fill='url(#w)' filter='url(#f)'/></svg>`;
  const value = { url: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, w, h };
  TEXTURES.set(key, value);
  return value;
}

// Hover pull geometry, shared by CSS (as vars on the root) and the per-book occlusion maths.
// z = how far the book slides out (px), yaw = swivel (deg), pivot = depth of the swivel axis
// behind the spine face (px), lift = clearance off the shelf (px).
const PULL = { z: 34, yaw: 17, pivot: 26, lift: 2 };

// Rounded shoulder between spine face and front board: two facets of this width, at 30° and 60°,
// so the turn from spine (0°) to board (90°) is rolled rather than a hard right angle.
function shoulderFor(width) {
  return Math.round(Math.min(4.5, Math.max(2.5, width * .06)) * 2) / 2;
}

// How much of the front cover (measured back from the hinge) clears the right-hand neighbour's
// spine plane once pulled and yawed; anything deeper is hidden behind that neighbour. The board
// hinges at the end of the shoulder, offset (s·1.366) right of and behind the spine face.
function coverReveal(width) {
  const a = PULL.yaw * Math.PI / 180;
  const off = shoulderFor(width) * 1.366;
  const front = (width + off) * Math.sin(a) + (PULL.pivot - off) * Math.cos(a) - PULL.pivot + PULL.z;
  return Math.max(8, Math.round(front / Math.cos(a)));
}

function bookLook(key, width, hasCover) {
  const rand = seeded(hashString(key));
  const roll = rand();
  // Cover-art spines read as printed jackets; plain spines are mostly cloth or leather.
  const binding = hasCover
    ? (roll < .7 ? 'paper' : 'cloth')
    : (roll < .5 ? 'cloth' : roll < .76 ? 'leather' : 'paper');
  const spec = BINDINGS[binding];
  const rules = !hasCover && binding === 'cloth' && rand() < .5;
  // Thicker books trend taller, with real-world scatter on top.
  const height = Math.round(184 + rand() * 26 + ((width - 28) / 54) * 10);
  const gap = rand() < .35 ? 2 : rand() < .5 ? 1 : 0;
  const tex = textureFor(binding, 1 + Math.floor(rand() * 6));
  return {
    binding,
    rules,
    vars: {
      '--db-height': `${height}px`,
      '--db-gap': `${gap}px`,
      '--db-depth': `${Math.round(height * .68)}px`,
      '--db-occlude': `${coverReveal(width)}px`,
      '--db-shoulder': `${shoulderFor(width)}px`,
      '--db-tex': tex.url,
      '--db-tex-size': `${tex.w}px ${tex.h}px`,
      '--db-tex-pos': `${-Math.round(rand() * tex.w)}px ${-Math.round(rand() * tex.h)}px`,
      '--db-tex-strength': (spec.strength + (rand() - .5) * .14).toFixed(2),
      '--db-spec': (spec.spec + rand() * .05).toFixed(3),
      '--db-sheen': `${Math.round(26 + rand() * 14)}%`,
      '--db-wear': (.15 + rand() * .55).toFixed(2),
      '--db-fade': (binding === 'cloth' ? rand() * .09 : 0).toFixed(3)
    }
  };
}

// Walnut, generated once as inline SVG (no external requests). A stretched fractal field gives
// the grain lines, a low-frequency field adds broad figure, a table maps luminance onto walnut
// tones, and a needle-thin noise layer adds open pores. `h` runs along x, `v` along y.
function walnut(orientation, seed) {
  const horizontal = orientation === 'h';
  const [w, h] = horizontal ? [1200, 220] : [220, 1200];
  const freq = horizontal ? '.0035 .13' : '.13 .0035';
  const figure = horizontal ? '.0012 .018' : '.018 .0012';
  const pores = horizontal ? '.025 .85' : '.85 .025';
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>`
    + "<filter id='w' x='0' y='0' width='1' height='1' color-interpolation-filters='sRGB'>"
    + `<feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='5' seed='${seed}' stitchTiles='stitch' result='g'/>`
    + `<feTurbulence type='fractalNoise' baseFrequency='${figure}' numOctaves='2' seed='${seed + 7}' stitchTiles='stitch' result='f'/>`
    + "<feComposite in='g' in2='f' operator='arithmetic' k2='.78' k3='.5' k4='-.135' result='m'/>"
    + "<feColorMatrix in='m' values='1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1' result='l'/>"
    + "<feComponentTransfer in='l' result='wood'>"
    + "<feFuncR type='table' tableValues='.12 .19 .27 .35 .42 .34 .24'/>"
    + "<feFuncG type='table' tableValues='.075 .115 .17 .225 .275 .215 .145'/>"
    + "<feFuncB type='table' tableValues='.05 .07 .1 .14 .17 .13 .09'/>"
    + "</feComponentTransfer>"
    + `<feTurbulence type='fractalNoise' baseFrequency='${pores}' numOctaves='1' seed='${seed + 3}' stitchTiles='stitch' result='p'/>`
    + "<feColorMatrix in='p' values='0 0 0 0 .04 0 0 0 0 .025 0 0 0 0 .015 -2.4 0 0 0 1.12' result='pa'/>"
    + "<feComposite in='pa' in2='wood' operator='over'/>"
    + `</filter><rect width='${w}' height='${h}' filter='url(#w)'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const WOOD_VARS = {
  '--db-walnut-h': walnut('h', 4),
  '--db-walnut-h-alt': walnut('h', 19),
  '--db-walnut-v': walnut('v', 5),
  '--db-walnut-back': walnut('v', 31)
};

function yearFor(entry) {
  const date = valueOf(entry, 'note.date finished');
  return /^\d{4}/.test(date) ? date.slice(0, 4) : 'Undated';
}

class DreamBookcaseView extends BasesView {
  constructor(controller, parentEl) {
    super(controller);
    this.type = VIEW_TYPE;
    this.root = parentEl.createDiv({ cls: 'dream-bookcase' });
    for (const [name, value] of Object.entries(WOOD_VARS)) this.root.style.setProperty(name, value);
    this.root.style.setProperty('--db-pull-z', `${PULL.z}px`);
    this.root.style.setProperty('--db-yaw', `${PULL.yaw}deg`);
    this.root.style.setProperty('--db-pivot', `${PULL.pivot}px`);
    this.root.style.setProperty('--db-lift', `${PULL.lift}px`);
    this.overlay = null;
    this.returnFocus = null;
    this.coverPalette = new Map();
    this.parentEl = parentEl;
    this.lastWidth = 0;
    this.resizeObserver = new ResizeObserver(() => {
      const width = this.parentEl.clientWidth;
      if (Math.abs(width - this.lastWidth) > 24 && this.data) {
        this.lastWidth = width;
        this.onDataUpdated();
      }
    });
    this.resizeObserver.observe(parentEl);
  }

  onDataUpdated() {
    if (this.overlay) this.closePreview();
    this.root.empty();
    const room = this.root.createDiv({ cls: 'db-room' });
    const header = room.createDiv({ cls: 'db-header' });
    header.createDiv({ cls: 'db-eyebrow', text: 'PERSONAL LIBRARY' });
    header.createEl('h2', { text: 'Bookcase' });
    header.createDiv({ cls: 'db-subtitle', text: `${this.data?.groupedData?.reduce((n, group) => n + group.entries.length, 0) || 0} volumes` });

    // Carcass: full-height stiles (case background), a capped top over a frieze
    // rail, fixed shelves between uprights, and a base rail between the stiles.
    const caseEl = room.createDiv({ cls: 'db-case' });
    const top = caseEl.createDiv({ cls: 'db-top', attr: { 'aria-hidden': 'true' } });
    top.createDiv({ cls: 'db-top-cap' });
    top.createDiv({ cls: 'db-top-bed' });
    top.createDiv({ cls: 'db-top-rail' });
    const interior = caseEl.createDiv({ cls: 'db-interior' });
    caseEl.createDiv({ cls: 'db-base', attr: { 'aria-hidden': 'true' } });

    const groups = this.data?.groupedData || [];
    const hasGrouping = groups.length > 1 || (groups.length === 1 && plain(groups[0].key) !== '');
    const shelves = hasGrouping
      ? groups.map(group => ({ label: plain(group.key) || 'Uncategorized', entries: group.entries }))
      : this.groupByYear(groups.flatMap(group => group.entries));

    if (!shelves.length) {
      interior.createDiv({ cls: 'db-empty', text: 'No books match this view. Check the Base filters.' });
      return;
    }

    // Usable run = interior width minus section padding (2×14) and row padding (2×3), with slack.
    const capacity = Math.max(240, interior.clientWidth - 42);
    for (const shelf of shelves) {
      const rows = this.splitRows(shelf.entries, capacity);
      rows.forEach((entries, index) => {
        const section = interior.createDiv({ cls: 'db-shelf-section' });
        section.createDiv({ cls: 'db-shelf-label', text: shelf.label });
        const books = section.createDiv({ cls: 'db-books' });
        for (const entry of entries) this.renderBook(books, entry);
        const board = section.createDiv({ cls: 'db-shelf-board', attr: { 'aria-hidden': 'true' } });
        // Each board is cut from a different part of the plank so the grain never repeats shelf to shelf.
        const grain = seeded(hashString(`${shelf.label}:${index}`));
        board.style.setProperty('--db-grain-x', `${-Math.round(grain() * 900)}px`);
        board.style.setProperty('--db-grain-y', `${-Math.round(grain() * 180)}px`);
      });
    }
  }

  splitRows(entries, capacity) {
    const rows = [[]];
    let used = 0;
    for (const entry of entries) {
      // Spine width plus the 1px base gap and up to 2px of random breathing room.
      const width = widthForPages(valueOf(entry, 'note.pages')) + 3;
      if (used + width > capacity && rows[rows.length - 1].length) {
        rows.push([]);
        used = 0;
      }
      rows[rows.length - 1].push(entry);
      used += width;
    }
    return rows.filter(row => row.length);
  }

  groupByYear(entries) {
    const groups = new Map();
    for (const entry of entries) {
      const year = yearFor(entry);
      if (!groups.has(year)) groups.set(year, []);
      groups.get(year).push(entry);
    }
    return [...groups].sort((a, b) => b[0].localeCompare(a[0])).map(([label, items]) => ({ label, entries: items }));
  }

  renderBook(parent, entry) {
    const title = valueOf(entry, 'note.title') || entry.file.basename;
    const author = valueOf(entry, 'note.author');
    const rating = valueOf(entry, 'note.rating');
    const width = widthForPages(valueOf(entry, 'note.pages'));
    const [color, accent] = PALETTE[Math.abs(hashString(title)) % PALETTE.length];
    const artwork = coverUrl(this.app, entry);
    const look = bookLook(`${entry.file.path}|${title}`, width, Boolean(artwork));
    const book = parent.createEl('button', {
      cls: `db-book ${width >= 40 ? 'db-book-wide' : 'db-book-narrow'}${artwork ? ' db-book-has-cover' : ''} db-bind-${look.binding}${look.rules ? ' db-has-rules' : ''}`,
      attr: { type: 'button' }
    });
    // A hidden text node gives the button its full accessible name without triggering either
    // the browser's title tooltip or Obsidian's aria-label hover tooltip.
    book.createSpan({ cls: 'db-book-accessible-name', text: `Open ${title}${author ? ` by ${author}` : ''}` });
    book.style.setProperty('--db-spine-width', `${width}px`);
    for (const [name, value] of Object.entries(look.vars)) book.style.setProperty(name, value);
    book.style.setProperty('--db-cloth', color);
    // Ink/scrim default: palette cloth for plain books, a dark wash for covers until sampled.
    book.dataset.ink = artwork ? 'light' : (accent === '#1d1713' ? 'dark' : 'light');
    book.style.setProperty('--db-scrim', artwork ? 'rgb(12 10 9 / .38)' : 'rgb(0 0 0 / 0)');
    // The button is the fixed slot (stable hit area + focus target); .db-book-body is the
    // physical book that slides out and swivels inside it. .db-book-slot darkens the vacated
    // slot and casts the pulled book's shadow onto its right-hand neighbour.
    book.createDiv({ cls: 'db-book-slot', attr: { 'aria-hidden': 'true' } });
    const body = book.createDiv({ cls: 'db-book-body', attr: { 'aria-hidden': 'true' } });
    const spine = body.createDiv({ cls: 'db-spine' });
    const artUrl = artwork ? `url("${artwork.replace(/"/g, '%22')}")` : '';
    if (artwork) {
      const art = spine.createDiv({ cls: 'db-spine-art' });
      art.style.backgroundImage = artUrl;
      this.colorFromCover(artwork, book);
    }
    spine.createDiv({ cls: 'db-spine-scrim' });
    if (look.binding === 'leather' || look.rules) spine.createDiv({ cls: 'db-spine-bands' });
    const titleWrap = spine.createDiv({ cls: 'db-spine-title' });
    titleWrap.createSpan({ text: spineTitle(title) });
    spine.createDiv({ cls: 'db-spine-glint' });
    spine.createDiv({ cls: 'db-spine-light' });
    // Rolled shoulder (30° and 60° facets) between spine face and front board.
    body.createDiv({ cls: 'db-spine-shoulder db-shoulder-inner' });
    body.createDiv({ cls: 'db-spine-shoulder db-shoulder-outer' });
    // Front board, hinged at the end of the shoulder and turned 90° back into the shelf. Only the
    // yaw on hover brings a sliver of it into view; it carries the real cover art when present.
    const side = body.createDiv({ cls: 'db-cover-side' });
    if (artwork) side.style.backgroundImage = artUrl;
    book.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.button === 1) {
        void this.app.workspace.openLinkText(entry.file.path, '', true);
        return;
      }
      const cloth = book.style.getPropertyValue('--db-cloth') || color;
      this.preview(entry, title, author, rating, cloth, book, artwork);
    });
  }

  colorFromCover(url, book) {
    const apply = colors => {
      if (!book.isConnected) return;
      book.style.setProperty('--db-cloth', colors.cloth);
      book.style.setProperty('--db-scrim', colors.scrim);
      book.dataset.ink = colors.ink;
    };
    if (this.coverPalette.has(url)) { apply(this.coverPalette.get(url)); return; }
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 24; canvas.height = 32;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0, 24, 32);
        const pixels = context.getImageData(0, 0, 24, 32).data;
        const buckets = new Map();
        let pale = 0; let sampled = 0;
        // The spine shows the cover's middle third (background-size: cover), so the
        // title's legibility depends on that band, not the whole cover.
        const band = [];
        for (let y = 0; y < 32; y++) {
          for (let x = 0; x < 24; x++) {
            const i = (y * 24 + x) * 4;
            if (pixels[i + 3] < 180) continue;
            const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
            const luminance = .2126 * r + .7152 * g + .0722 * b;
            if (x >= 8 && x < 16 && y >= 3 && y < 29) band.push(luminance);
            if ((x + y) % 2) continue;
            sampled++;
            if (luminance > 220 && Math.max(r, g, b) - Math.min(r, g, b) < 28) pale++;
            if (luminance < 18 || luminance > 242) continue;
            const key = [r, g, b].map(n => Math.min(255, Math.round(n / 32) * 32)).join(',');
            buckets.set(key, (buckets.get(key) || 0) + 1);
          }
        }
        if (!sampled || !band.length) return;
        const dominant = [...buckets].sort((a, b) => b[1] - a[1])[0]?.[0]?.split(',').map(Number) || [220, 214, 202];
        const channels = pale / sampled > .4 ? [226, 220, 207] : dominant.map(n => Math.round(n * .88 + 22 * .12));
        const mean = band.reduce((n, v) => n + v, 0) / band.length;
        const spread = Math.sqrt(band.reduce((n, v) => n + (v - mean) ** 2, 0) / band.length);
        const busy = spread > 48 ? .08 : spread > 30 ? .04 : 0;
        const dark = mean >= 158;
        const alpha = dark
          ? Math.min(.5, .16 + Math.max(0, 210 - mean) / 255 * .6 + busy)
          : Math.min(.62, .22 + mean / 255 * .42 + busy);
        const colors = {
          cloth: `rgb(${channels.join(' ')})`,
          ink: dark ? 'dark' : 'light',
          scrim: dark ? `rgb(246 241 231 / ${alpha.toFixed(2)})` : `rgb(12 10 9 / ${alpha.toFixed(2)})`
        };
        this.coverPalette.set(url, colors);
        apply(colors);
      } catch (_) { /* The original palette remains if a resource cannot be sampled. */ }
    };
    image.src = url;
  }

  preview(entry, title, author, rating, color, source, image) {
    this.closePreview();
    this.returnFocus = source;
    const rect = source.getBoundingClientRect();
    const overlay = this.root.createDiv({ cls: 'db-overlay' });
    this.overlay = overlay;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', title);
    overlay.addEventListener('click', event => { if (event.target === overlay) this.closePreview(); });
    overlay.addEventListener('keydown', event => { if (event.key === 'Escape') this.closePreview(); });
    const scene = overlay.createDiv({ cls: 'db-selection' });
    scene.style.setProperty('--db-cloth', color);
    const book = scene.createDiv({ cls: 'db-selected-book' });
    const cover = book.createDiv({ cls: 'db-selected-cover' });
    if (image) cover.style.backgroundImage = `linear-gradient(90deg, rgba(0,0,0,.28), transparent 14%), url("${image.replace(/"/g, '%22')}")`;
    else {
      cover.createDiv({ cls: 'db-cover-title', text: title });
      cover.createDiv({ cls: 'db-cover-author', text: author });
    }
    const meta = scene.createDiv({ cls: 'db-selection-meta' });
    meta.createDiv({ cls: 'db-selection-eyebrow', text: 'SELECTED VOLUME' });
    meta.createEl('h3', { text: title });
    if (author) meta.createEl('p', { text: author });
    if (rating && rating !== 'null') {
      const row = meta.createDiv({ cls: 'db-selection-rating' });
      row.createSpan({ text: 'YOUR RATING' });
      row.createEl('strong', { text: rating });
    }
    const actions = meta.createDiv({ cls: 'db-selection-actions' });
    const open = actions.createEl('button', { cls: 'db-open-note', text: 'Open book →', attr: { type: 'button' } });
    const back = actions.createEl('button', { cls: 'db-return-shelf', text: 'Return to shelf', attr: { type: 'button' } });
    back.addEventListener('click', () => this.closePreview());
    open.addEventListener('click', () => {
      this.closePreview();
      void this.app.workspace.openLinkText(entry.file.path, '', false);
    });
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) {
      const box = book.getBoundingClientRect();
      const dx = rect.left + rect.width / 2 - box.left - box.width / 2;
      const dy = rect.top + rect.height / 2 - box.top - box.height / 2;
      book.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${Math.max(.08, rect.width / box.width)}, ${Math.max(.1, rect.height / box.height)}) rotateY(-68deg)`, opacity: .55 },
        { transform: 'translate(0, 0) scale(1) rotateY(0)', opacity: 1 }
      ], { duration: 560, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    }
    open.focus();
  }

  closePreview() {
    this.overlay?.remove();
    this.overlay = null;
    if (this.returnFocus?.isConnected) this.returnFocus.focus();
    this.returnFocus = null;
  }

  onunload() { this.closePreview(); this.resizeObserver.disconnect(); }
}

module.exports = class DreamBookcasePlugin extends Plugin {
  async onload() {
    this.registerBasesView(VIEW_TYPE, {
      name: 'Dream Bookcase',
      icon: 'library-big',
      factory: (controller, containerEl) => new DreamBookcaseView(controller, containerEl)
    });
  }
};
