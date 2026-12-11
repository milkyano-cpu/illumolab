(() => {
  // on Shopify pages other than home, the home sections aren't on the page: their set-up runs on a stand-in and does nothing
  const HOME = !window.cx || (window.cx.template || 'index') === 'index';
  const $ = (s, r = document) => r.querySelector(s) || (HOME ? null : document.createElement('div'));
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Screen height, measured once. Mobile browsers resize the page while their toolbar slides away
  // mid-scroll; anything sized with vh/svh then resizes too (hero photo "zooms", everything below jumps).
  // Only re-measure when the width changes (rotation), never on toolbar-driven height changes.
  let vhW = 0;
  const setVh = () => { if (innerWidth === vhW) return; vhW = innerWidth; document.documentElement.style.setProperty('--screen-h', innerHeight + 'px'); };
  setVh(); addEventListener('resize', setVh);
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem('iilumo:' + k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('iilumo:' + k, JSON.stringify(v)); } catch {} }
  };
  // Every search box gets a small × once something is typed: one tap clears it (header, All parts, Brands, the finder lists, Vehicles)
  const SX_BOX = '.qs__box, .pv__search, .pg__find, .pick__find';
  const sxSync = inp => {
    const box = inp && inp.closest(SX_BOX); if (!box) return;
    let x = box.querySelector(':scope > .sx');
    if (!x) {
      x = Object.assign(document.createElement('button'), { type: 'button', className: 'sx', innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>' });
      x.setAttribute('aria-label', 'Clear search'); inp.after(x);
    }
    x.hidden = !inp.value;
  };
  document.addEventListener('input', e => { if (e.target.matches('input[type=search]')) sxSync(e.target); });
  document.addEventListener('focusin', e => { if (e.target.matches('input[type=search]')) sxSync(e.target); });
  document.addEventListener('click', e => {
    const x = e.target.closest('.sx'); if (!x) return;
    e.preventDefault();
    const inp = x.parentElement.querySelector('input[type=search]');
    inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.focus();
  });
  // One scroll motion for every in-page jump: eased glide, length scales with distance
  let glideRaf = 0;
  const glide = (el, done) => {
    if (typeof el === 'string') el = document.querySelector(el);
    if (!el) return;
    const offset = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bar-h')) || 0) + 76;
    const from = scrollY, to = Math.max(0, el.getBoundingClientRect().top + scrollY - offset), dist = to - from;
    cancelAnimationFrame(glideRaf);
    if (reduce || Math.abs(dist) < 2) { scrollTo(0, to); done && done(); return; }
    const dur = Math.min(1100, Math.max(550, Math.abs(dist) * .35)), t0 = performance.now();
    const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const stop = () => { cancelAnimationFrame(glideRaf); clearTimeout(glide._t); };
    addEventListener('wheel', stop, { once: true, passive: true }); addEventListener('touchstart', stop, { once: true, passive: true });
    const step = now => {
      const k = Math.min(1, (now - t0) / dur);
      scrollTo(0, from + dist * ease(k));
      if (k < 1) glideRaf = requestAnimationFrame(step); else { clearTimeout(glide._t); done && done(); }
    };
    glideRaf = requestAnimationFrame(step);
    // safety net: if the browser throttles frames (background tab), still land on the target
    clearTimeout(glide._t);
    glide._t = setTimeout(() => { if (Math.abs(scrollY - to) > 2) { cancelAnimationFrame(glideRaf); scrollTo(0, to); done && done(); } }, dur + 150);
  };
  function escH(t) { return String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  // Shopify: the design's files live in the theme as cx-<folder>-<name>; store photos are full CDN links
  // a theme photo is asked for at the width it's shown (Shopify resizes it and serves WebP); w = 0 keeps the full file
  const src = (x, w = 640) => {
    if (/^(https?:)?\/\//.test(x)) return x;
    const u = window.cx.assets + 'cx-' + x.replace(/^assets\//, '').replace(/\//g, '-');
    return w && /\.(jpe?g|png|webp)$/i.test(u) ? u + '?width=' + w : u;
  };
  const ROOT = window.cx.root || '/', PAGE_T = window.cx.template || 'index';
  // the page title Shopify gave this page (the store's SEO title); other views get their own as you move around
  // the cart and 404 pages are theme sections (cx-cart, cx-404) printed where the home page would be: there, that section is the "home" view
  const SECTION_PAGE = PAGE_T === 'cart' || PAGE_T === '404';
  const PAGE_TITLE = document.title, HOME_TITLE = PAGE_T === 'index' || SECTION_PAGE ? PAGE_TITLE : 'iilumolab | Custom Automotive Upgrades, Melbourne';
  const money = n => n == null ? 'Quote' : '$' + n.toLocaleString('en-AU', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });

  /* ---------- Data ---------- */
  // id: [make, model, firstYear, lastYear, image]
  // VEHICLES start: every car in the live iilumolab.com.au Vehicles menu (tools/build_vehicles.py + tools/vehicles_js.py)
  // [make, model, first year, last year, photo]; years 0, 0 = the menu lists no years ("All years")
  const VEHICLES = {
    "aston-martin-levante-m161": ["Aston Martin", "Levante M161", 0, 0, null],
    "aston-martin-db9": ["Aston Martin", "DB9", 0, 0, null],
    "aston-martin-vanquish": ["Aston Martin", "Vanquish", 0, 0, null],
    "audi-a1-8x": ["Audi", "A1 (8X)", 2010, 2015, null],
    "audi-a3-8y": ["Audi", "A3 (8Y)", 2022, 2023, null],
    "audi-a3-8p": ["Audi", "A3 (8P)", 2004, 2013, null],
    "audi-a4-b9": ["Audi", "A4 (B9)", 2017, 2023, null],
    "audi-a5-b9": ["Audi", "A5 (B9)", 2017, 2023, null],
    "audi-a6-c8": ["Audi", "A6 (C8)", 2019, 2023, null],
    "audi-a7-4g": ["Audi", "A7 (4G)", 2010, 2018, null],
    s3: ["Audi", "S3 (8Y)", 2021, 2026, null],
    "audi-s3-8v": ["Audi", "S3 (8V)", 2014, 2021, null],
    "audi-s3-8p": ["Audi", "S3 (8P)", 2005, 2013, null],
    "audi-s4-b9": ["Audi", "S4 (B9)", 2017, 2024, null],
    "audi-s4-b8": ["Audi", "S4 (B8)", 2009, 2015, null],
    "audi-s5-b9": ["Audi", "S5 (B9)", 2018, 2024, null],
    "audi-s5-8t": ["Audi", "S5 (8T)", 2009, 2015, null],
    "audi-s6-c8": ["Audi", "S6 (C8)", 2019, 2023, null],
    "audi-s6-c7": ["Audi", "S6 (C7)", 2012, 2018, null],
    "audi-s7-4g": ["Audi", "S7 (4G)", 2012, 2018, null],
    "audi-sq5-fy": ["Audi", "SQ5 (FY)", 2021, 2023, null],
    "audi-sq7-4m": ["Audi", "SQ7 (4M)", 2016, 2023, null],
    "audi-rs3-8v": ["Audi", "RS3 (8V)", 2014, 2021, null],
    rs3: ["Audi", "RS3 (8Y)", 2022, 2026, null],
    "audi-rs4-b9": ["Audi", "RS4 (B9)", 2017, 2024, null],
    "audi-rs4-b8": ["Audi", "RS4 (B8)", 2010, 2016, null],
    "audi-rs5-b9": ["Audi", "RS5 (B9)", 2018, 2024, null],
    "audi-rs5-b8": ["Audi", "RS5 (B8)", 2010, 2016, null],
    "audi-rs6-c8": ["Audi", "RS6 (C8)", 2019, 2023, null],
    "audi-rs6-c7": ["Audi", "RS6 (C7)", 2012, 2018, null],
    "audi-rs7-4k": ["Audi", "RS7 (4K)", 2019, 2023, null],
    "audi-rs7-4g": ["Audi", "RS7 (4G)", 2012, 2018, null],
    "audi-rsq3-f3": ["Audi", "RSQ3 (F3)", 2019, 2023, null],
    "audi-rsq8-f1": ["Audi", "RSQ8 (F1)", 2019, 2026, null],
    "audi-r8-mk2-4s": ["Audi", "R8 (MK2 4S)", 2016, 2021, null],
    "audi-r8-mk1": ["Audi", "R8 (MK1)", 2007, 2015, null],
    "audi-tt-fv-8s": ["Audi", "TT (FV/8S)", 2015, 2023, null],
    "audi-tts-fv-8s": ["Audi", "TTS (FV/8S)", 2015, 2023, null],
    "audi-ttrs-fv-8s": ["Audi", "TTRS (FV/8S)", 2015, 2023, null],
    "bmw-1m": ["BMW", "1M", 0, 0, null],
    m2g87: ["BMW", "M2 (G87)", 2023, 2026, "p-adro-m2.jpg"],
    m2f87: ["BMW", "M2 (F87)", 2016, 2022, null],
    m3g80: ["BMW", "M3 (G80)", 2021, 2026, null],
    "bmw-m3-f80": ["BMW", "M3 (F80)", 2014, 2019, null],
    "bmw-m3-e90-e92": ["BMW", "M3 (E90 / E92)", 2007, 2013, null],
    "bmw-m3-e46": ["BMW", "M3 (E46)", 2001, 2006, null],
    m4g82: ["BMW", "M4 (G82)", 2021, 2026, null],
    "bmw-m4-f82-f83": ["BMW", "M4 (F82/F83)", 2014, 2020, null],
    "bmw-m5-g90": ["BMW", "M5 (G90)", 2025, 2026, null],
    "bmw-m5-f90": ["BMW", "M5 (F90)", 2017, 2020, null],
    "bmw-m5-f10": ["BMW", "M5 (F10)", 2011, 2017, null],
    "bmw-m5-e60": ["BMW", "M5 (E60)", 2005, 2010, null],
    "bmw-m6-f06-f12-f13": ["BMW", "M6 (F06/F12/F13)", 2011, 2018, null],
    "bmw-m6-e63-e64": ["BMW", "M6 (E63/E64)", 2005, 2010, null],
    "bmw-m8-f91-f92-f93": ["BMW", "M8 (F91/F92/F93)", 2020, 2026, null],
    "bmw-1-series-f40": ["BMW", "1 Series (F40)", 2019, 2026, null],
    "bmw-1-series-f20-f21": ["BMW", "1 Series (F20/F21)", 2011, 2019, null],
    "bmw-1-series-e87-e88": ["BMW", "1 Series (E87/E88)", 2004, 2011, null],
    "bmw-2-series-g42-g43": ["BMW", "2 Series (G42/G43)", 2022, 2026, null],
    "bmw-2-series-f44": ["BMW", "2 Series (F44)", 2019, 2024, null],
    "bmw-2-series-f22-f23": ["BMW", "2 Series (F22/F23)", 2014, 2021, null],
    "bmw-3-series-g20-g21": ["BMW", "3 Series (G20/G21)", 2019, 2026, null],
    "bmw-3-series-f30-f31": ["BMW", "3 Series (F30/F31)", 2011, 2018, null],
    "bmw-4-series-g22-g23-g26": ["BMW", "4 Series (G22/G23/G26)", 2021, 2026, null],
    "bmw-4-series-f32-f33-f36": ["BMW", "4 Series (F32/F33/F36)", 2013, 2020, null],
    "bmw-5-series-g60": ["BMW", "5 Series (G60)", 2025, 2026, null],
    "bmw-5-series-g30": ["BMW", "5 Series (G30)", 2017, 2026, null],
    "bmw-5-series-f10-f11": ["BMW", "5 Series (F10/F11)", 2010, 2016, null],
    "bmw-6-series-f06-f12-f13": ["BMW", "6 Series (F06/F12/F13)", 2011, 2018, null],
    "bmw-8-series-g14-g15-g16": ["BMW", "8 Series (G14/G15/G16)", 2020, 2023, null],
    "bmw-i4-series-g26": ["BMW", "i4 Series (G26)", 2021, 2024, null],
    "bmw-ix3-g08": ["BMW", "iX3 (G08)", 2019, 2026, null],
    "bmw-x1-u11": ["BMW", "X1 (U11)", 2022, 2024, null],
    "bmw-x2-f39": ["BMW", "X2 (F39)", 2018, 2026, null],
    "bmw-x3-g01": ["BMW", "X3 (G01)", 2017, 2026, null],
    "bmw-x4-g02": ["BMW", "X4 (G02)", 2018, 2026, null],
    "bmw-x5-g05": ["BMW", "X5 (G05)", 2018, 2026, null],
    "bmw-x6-g06": ["BMW", "X6 (G06)", 2019, 2026, null],
    "bmw-x7-g07": ["BMW", "X7 (G07)", 2019, 2026, null],
    "bmw-x3m-f97": ["BMW", "X3M (F97)", 2019, 2026, null],
    "bmw-x4m-f98": ["BMW", "X4M (F98)", 2019, 2026, null],
    "bmw-x5m-f95": ["BMW", "X5M (F95)", 2020, 2026, null],
    "bmw-x5m-f85": ["BMW", "X5M (F85)", 2015, 2018, null],
    "bmw-x5m-e70": ["BMW", "X5M (E70)", 2009, 2014, null],
    "bmw-x6m-f96": ["BMW", "X6M (F96)", 2020, 2023, null],
    "bmw-x6m-f86": ["BMW", "X6M (F86)", 2015, 2019, null],
    "bmw-x6m-e71": ["BMW", "X6M (E71)", 2009, 2014, null],
    "bmw-z4-g29": ["BMW", "Z4 (G29)", 2018, 2026, null],
    "bmw-z4-e89": ["BMW", "Z4 (E89)", 2009, 2016, null],
    "cupra-ateca-kh": ["Cupra", "Ateca (KH)", 2022, 2026, null],
    "cupra-formentor-km": ["Cupra", "Formentor (KM)", 2022, 2026, null],
    "cupra-leon-kl": ["Cupra", "Leon (KL)", 2022, 2026, null],
    "ferrari-458": ["Ferrari", "458", 0, 0, null],
    "ferrari-488": ["Ferrari", "488", 0, 0, null],
    "ferrari-599": ["Ferrari", "599", 0, 0, null],
    "ferrari-812": ["Ferrari", "812", 0, 0, null],
    "ferrari-california": ["Ferrari", "California", 0, 0, null],
    "ferrari-f8": ["Ferrari", "F8", 0, 0, null],
    "ferrari-f12": ["Ferrari", "F12", 0, 0, null],
    "ferrari-f430": ["Ferrari", "F430", 0, 0, null],
    "ferrari-ff": ["Ferrari", "FF", 0, 0, null],
    "ferrari-gtc4lusso": ["Ferrari", "GTC4Lusso", 0, 0, null],
    "ferrari-sf90": ["Ferrari", "SF90", 0, 0, null],
    "ford-mustang-fn": ["Ford", "Mustang (FN)", 2018, 2026, null],
    "ford-mustang-fm": ["Ford", "Mustang (FM)", 2015, 2017, null],
    "ford-focus-mk4": ["Ford", "Focus (MK4)", 2018, 2022, null],
    focusrs: ["Ford", "Focus (Mk3)", 2011, 2018, null],
    "ford-focus-mk2": ["Ford", "Focus (MK2)", 2007, 2011, null],
    "chevrolet-corvette-c8": ["Chevrolet", "Corvette (C8)", 2021, 2026, null],
    "chevrolet-silverado-t1": ["Chevrolet", "Silverado (T1)", 2019, 2026, null],
    "genesis-g70-ik": ["Genesis", "G70 (IK)", 2019, 2021, null],
    "genesis-g70-ik-v2": ["Genesis", "G70 (IK.V2)", 2022, 2026, null],
    "genesis-g80-rg3-v2": ["Genesis", "G80 (RG3.V2)", 2021, 2026, null],
    "genesis-gv70-jk-v1": ["Genesis", "GV70 (JK.V1)", 2022, 2026, null],
    "genesis-gv80-jx-v3": ["Genesis", "GV80 (JX.V3)", 2021, 2026, null],
    "holden-commodore-vf": ["Holden", "Commodore (VF)", 2013, 2017, null],
    "holden-commodore-ve": ["Holden", "Commodore (VE)", 2006, 2013, null],
    "honda-civic-ek": ["Honda", "Civic (EK)", 1996, 2000, null],
    "honda-civic-ep3": ["Honda", "Civic (EP3)", 2001, 2004, null],
    "honda-civic-fd2": ["Honda", "Civic (FD2)", 2007, 2010, null],
    "honda-civic-fn2": ["Honda", "Civic (FN2)", 2006, 2011, null],
    "honda-civic-fc-fk": ["Honda", "Civic (FC/FK)", 2015, 2021, null],
    "honda-civic-fk8": ["Honda", "Civic (FK8)", 2017, 2021, null],
    ctr: ["Honda", "Civic Type R (FL5)", 2023, 2026, null],
    "honda-accord-euro-cl9": ["Honda", "Accord Euro (CL9)", 2002, 2008, null],
    "honda-accord-euro-cu2": ["Honda", "Accord Euro (CU2)", 2008, 2015, null],
    "honda-nsx-na1-2": ["Honda", "NSX (NA1/2)", 1990, 2006, null],
    "honda-nsx-nc1-2": ["Honda", "NSX (NC1/2)", 2017, 2021, null],
    "honda-s2000-ap1-ap2": ["Honda", "S2000 (AP1 / AP2)", 1999, 2009, null],
    "honda-integra-dc2": ["Honda", "Integra (DC2)", 1995, 2001, null],
    "honda-integra-dc5": ["Honda", "Integra (DC5)", 2002, 2006, null],
    "hyundai-i30-pd-hatchback": ["Hyundai", "i30 (PD Hatchback)", 2017, 2023, null],
    "hyundai-i30-pd-fastback": ["Hyundai", "i30 (PD Fastback)", 2017, 2020, null],
    "hyundai-i30-cn7-sedan": ["Hyundai", "i30 (CN7 Sedan)", 2020, 2026, null],
    "hyundai-i20-bc3": ["Hyundai", "i20 (BC3)", 2021, 2024, null],
    "hyundai-kona-sx2": ["Hyundai", "Kona (SX2)", 2024, 2026, null],
    "hyundai-kona-os": ["Hyundai", "Kona (OS)", 2017, 2023, null],
    "hyundai-veloster-fs": ["Hyundai", "Veloster (FS)", 2012, 2017, null],
    "jeep-grand-cherokee-wk": ["Jeep", "Grand Cherokee (WK)", 2011, 2021, null],
    "kia-cerato-bd": ["Kia", "Cerato (BD)", 2018, 2023, null],
    ev6: ["Kia", "EV6 (CV)", 2022, 2026, "p-adro-ev6.jpg"],
    stinger: ["Kia", "Stinger (CK)", 2018, 2023, null],
    "land-rover-range-rover-l405": ["Land Rover", "Range Rover (L405)", 2017, 2022, null],
    "land-rover-range-rover-evoque-l538": ["Land Rover", "Range Rover Evoque (L538)", 2011, 2018, null],
    "land-rover-range-rover-sport-l494": ["Land Rover", "Range Rover Sport (L494)", 2015, 2018, null],
    "land-rover-range-rover-velar-l560": ["Land Rover", "Range Rover Velar (L560)", 2017, 2026, null],
    "lamborghini-aventador": ["Lamborghini", "Aventador", 0, 0, null],
    "lamborghini-gallardo": ["Lamborghini", "Gallardo", 0, 0, null],
    "lamborghini-huracan": ["Lamborghini", "Huracan", 0, 0, null],
    "lamborghini-murcielago": ["Lamborghini", "Murcielago", 0, 0, null],
    "lamborghini-urus": ["Lamborghini", "Urus", 0, 0, null],
    "lexus-is-xe30": ["Lexus", "IS (XE30)", 2013, 2023, null],
    "lexus-is-xe20": ["Lexus", "IS (XE20)", 2005, 2013, null],
    "lexus-is-xe10": ["Lexus", "IS (XE10)", 1999, 2005, null],
    "lexus-rc-xc10": ["Lexus", "RC (XC10)", 2015, 2019, null],
    "maserati-ghibli-m157": ["Maserati", "Ghibli M157", 0, 0, null],
    "maserati-gran-turismo-m145": ["Maserati", "Gran Turismo M145", 0, 0, null],
    "maserati-quattroporte-m156": ["Maserati", "Quattroporte M156", 0, 0, null],
    "mazda-mazda-3-bp": ["Mazda", "Mazda 3 (BP)", 0, 0, null],
    "mazda-mazda-3-bm-bn": ["Mazda", "Mazda 3 (BM / BN)", 2013, 2018, null],
    "mazda-mazda-3-bl": ["Mazda", "Mazda 3 (BL)", 2008, 2012, null],
    "mclaren-540c-570s-570gt": ["McLaren", "540C / 570S / 570GT", 0, 0, null],
    "mclaren-600lt": ["McLaren", "600LT", 0, 0, null],
    "mclaren-650s": ["McLaren", "650S", 0, 0, null],
    "mclaren-720s": ["McLaren", "720S", 0, 0, null],
    "mclaren-mp4-12c": ["McLaren", "MP4-12C", 0, 0, null],
    "mclaren-gt": ["McLaren", "GT", 0, 0, null],
    a45: ["Mercedes-Benz", "A Class (W177)", 2019, 2026, null],
    "mercedes-benz-a-class-w176": ["Mercedes-Benz", "A Class (W176)", 2013, 2018, null],
    "mercedes-benz-c-class-w205": ["Mercedes-Benz", "C Class (W205)", 2014, 2021, null],
    "mercedes-benz-c-class-w204": ["Mercedes-Benz", "C Class (W204)", 2007, 2013, null],
    "mercedes-benz-c-class-c205": ["Mercedes-Benz", "C Class (C205)", 2015, 2023, null],
    "mercedes-benz-e-class-c238": ["Mercedes-Benz", "E Class (C238)", 2017, 2018, null],
    "mercedes-benz-e-class-w213": ["Mercedes-Benz", "E Class (W213)", 2016, 2019, null],
    "mercedes-benz-e-class-w212": ["Mercedes-Benz", "E Class (W212)", 2011, 2016, null],
    "mercedes-benz-g-class-w463": ["Mercedes-Benz", "G Class (W463)", 1990, 2026, null],
    "mercedes-benz-sl-class-r231": ["Mercedes-Benz", "SL Class (R231)", 2012, 2021, null],
    "mercedes-benz-s-class-c217": ["Mercedes-Benz", "S Class (C217)", 2013, 2017, null],
    "mercedes-benz-s-class-w222": ["Mercedes-Benz", "S Class (W222)", 2013, 2017, null],
    "mercedes-benz-cla-c118-x118": ["Mercedes-Benz", "CLA (C118 / X118)", 2019, 2026, null],
    "mercedes-benz-cla-c117-x117": ["Mercedes-Benz", "CLA (C117 / X117)", 2013, 2019, null],
    "mercedes-benz-cls-c257": ["Mercedes-Benz", "CLS (C257)", 2019, 2026, null],
    "mercedes-benz-cls-c218-x218": ["Mercedes-Benz", "CLS (C218 / X218)", 2011, 2017, null],
    "mercedes-benz-gla-x156": ["Mercedes-Benz", "GLA (X156)", 2014, 2019, null],
    "mercedes-benz-glb-x247": ["Mercedes-Benz", "GLB (X247)", 2019, 2026, null],
    "mercedes-benz-glc-c253-x253": ["Mercedes-Benz", "GLC (C253 / X253)", 2015, 2023, null],
    "mercedes-benz-gle-w167-c167": ["Mercedes-Benz", "GLE (W167 / C167)", 2019, 2026, null],
    "mercedes-benz-gle-w166-c292": ["Mercedes-Benz", "GLE (W166 / C292)", 2017, 2019, null],
    "mercedes-benz-gt-c190-r190": ["Mercedes-Benz", "GT (C190 / R190)", 2015, 2021, null],
    "mercedes-benz-gt-x290": ["Mercedes-Benz", "GT (X290)", 2019, 2026, null],
    "mercedes-benz-sls-c197-r197": ["Mercedes-Benz", "SLS (C197 / R197)", 2010, 2014, null],
    "mini-cooper-f55-f56-f57": ["Mini", "Cooper (F55/F56/F57)", 2013, 2026, null],
    "mini-countryman-r60": ["Mini", "Countryman (R60)", 2011, 2026, null],
    "mini-clubman-f54": ["Mini", "Clubman (F54)", 2015, 2026, null],
    "mini-paceman-r61": ["Mini", "Paceman (R61)", 2013, 2015, null],
    "mitsubishi-evolution-cz4a": ["Mitsubishi", "Evolution (CZ4A)", 2008, 2015, null],
    "mitsubishi-evolution-ct9a": ["Mitsubishi", "Evolution (CT9A)", 2000, 2007, null],
    z370: ["Nissan", "370Z (Z34)", 2009, 2021, null],
    gtr: ["Nissan", "GT-R (R35)", 2009, 2024, null],
    "nissan-z-z34": ["Nissan", "Z (Z34)", 2022, 2023, null],
    "porsche-911": ["Porsche", "911", 0, 0, null],
    "porsche-boxster": ["Porsche", "Boxster", 0, 0, null],
    "porsche-cayenne": ["Porsche", "Cayenne", 0, 0, null],
    "porsche-cayman": ["Porsche", "Cayman", 0, 0, null],
    "porsche-macan": ["Porsche", "Macan", 0, 0, null],
    "skoda-octavia": ["Skoda", "Octavia", 0, 0, null],
    "skoda-superb": ["Skoda", "Superb", 0, 0, null],
    brz: ["Subaru", "BRZ (ZD8)", 2022, 2026, null],
    "subaru-brz-zc6": ["Subaru", "BRZ (ZC6)", 2011, 2021, null],
    "subaru-levorg-vm": ["Subaru", "Levorg (VM)", 2016, 2018, null],
    wrxvb: ["Subaru", "Impreza WRX / STI (VB)", 2022, 2026, null],
    "subaru-impreza-wrx-sti-vn": ["Subaru", "Impreza WRX / STI (VN)", 2022, 2026, null],
    "subaru-impreza-wrx-sti-va": ["Subaru", "Impreza WRX / STI (VA)", 2014, 2021, null],
    "subaru-impreza-wrx-sti-ge-gh": ["Subaru", "Impreza WRX / STI (GE/GH)", 2008, 2011, null],
    "suzuki-swift": ["Suzuki", "Swift", 0, 0, null],
    "tesla-model-3-highland": ["Tesla", "Model 3 (Highland)", 2024, 2026, null],
    model3: ["Tesla", "Model 3 (2019–2023)", 2019, 2023, "p-tesla3.jpg"],
    modely: ["Tesla", "Model Y (2020–2024)", 2020, 2024, "p-adro-tesla.jpg"],
    gr86: ["Toyota", "GR86 (ZN8)", 2022, 2026, "p-adro-gr86.jpg"],
    zn6: ["Toyota", "86 (ZN6)", 2012, 2021, null],
    supra: ["Toyota", "GR Supra (A90)", 2019, 2026, "p-adro-supra.jpg"],
    "toyota-corolla-gr": ["Toyota", "Corolla (GR)", 2022, 2023, null],
    "toyota-yaris-gr": ["Toyota", "Yaris (GR)", 2021, 2026, null],
    gti8: ["Volkswagen", "Golf (Mk8)", 2021, 2026, null],
    golfr7: ["Volkswagen", "Golf (Mk7 / 7.5)", 2013, 2020, null],
    "volkswagen-golf-mk6": ["Volkswagen", "Golf (MK6)", 2008, 2013, null],
    "volkswagen-golf-mk5": ["Volkswagen", "Golf (MK5)", 2003, 2007, null],
    "volkswagen-polo-aw": ["Volkswagen", "Polo (AW)", 2017, 2021, null],
    "volkswagen-polo-6r": ["Volkswagen", "Polo (6R)", 2010, 2017, null],
    "volkswagen-scirocco-r": ["Volkswagen", "Scirocco (R)", 2011, 2016, null],
    "volkswagen-tiguan-mk2": ["Volkswagen", "Tiguan (MK2)", 2021, 2024, null],
    "volkswagen-t-roc-mk1": ["Volkswagen", "T-Roc (MK1)", 2020, 2026, null]
  };
  // VEHICLES end
  const G8X = ['m2g87', 'm3g80', 'm4g82'];

  // The featured parts keep the design's short names and studio photos. Each is a real store product (handle below);
  // its price, sale price, stock and the cars it fits always come from the store.
  const FEATURED = {"p0":"adro-v2-dry-carbon-fibre-full-kit-bundle-for-bmw-g87-m2-2023","p1":"adro-front-bumper-v1-for-bmw-g80-g81-m3-g82-g83-m4-2020","p2":"adro-widebody-kit-v2-for-toyota-gr86-subaru-brz-2022","p3":"adro-front-bumper-for-toyota-gr-supra-a90-2019","p4":"adro-v1-dry-carbon-fibre-full-body-kit-for-tesla-model-y-2022-2024","p5":"adro-carbon-fibre-v2-full-kit-for-tesla-model-3-2019-2023","p6":"adro-carbon-fibre-full-kit-for-kia-ev6-air-2023","p7":"adro-carbon-fibre-front-lip-v2-for-kia-stinger-2018-2023","p8":"maxton-design-aero-front-splitter-for-ford-focus-3-rs","p9":"maxton-design-central-rear-splitter-for-audi-rs3-8y-sedan","p10":"eventuri-carbon-intake-system-for-g8x-m2-m3-m4","p11":"iilumolab-bmw-m2-g87-3-5-high-flow-single-midpipe","p12":"fi-exhaust-valvetronic-exhaust-system-for-bmw-m2-g87-s58-23","p13":"invidia-r400-valved-cat-back-exhaust-with-round-tips-for-volkswagen-golf-r-mk7-5","p14":"xforce-vw-golf-r-mk7-mk7-5-varex-valved-cat-back-exhaust-system","p15":"invidia-r400-70mm-catback-for-toyota-86-zn6-gr86-zn8-subaru-brz-zc6-zd8-2012","p16":"invidia-r400s-cat-back-exhaust-with-ti-straight-cut-tips-for-subaru-wrx-sti-2011-2021","p17":"kw-suspensions-height-adjustable-spring-kit-has-for-bmw-m2-g87-m3-g80-m4-g82","p18":"h-r-sport-springs-for-subaru-wrx-vb-sedan-2022","p19":"skid-plate-oil-cooler-guard-for-bmw-g8x-m2-m3-m4","p20":"magnetix-magnetic-paddle-shifters-for-bmw-mini-toyota","p21":"dixcel-front-brake-pads-for-bmw-m2-g87-m3-g80-m4-g82","p22":"dixcel-front-brake-pads-for-subaru-wrx-gr-gv-brz-zc6-zd8-toyota-86-zn6-gr86-zn8","p23":"dixcel-front-brake-rotors-for-toyota-gr-supra-a90-bmw-z4-g29-348x36mm","p24":"dixcel-front-brake-rotors-for-honda-civic-type-r-fk8-fl5-350x32mm","p25":"dixcel-rear-brake-pads-for-nissan-gt-r-r35","p26":"dixcel-front-brake-pads-for-mercedes-amg-a45s-w177","p27":"dixcel-front-brake-pads-for-vw-golf-gti-mk7-mk8-golf-r-mk7-t-roc-r-a1-audi-s3-8v","p28":"dixcel-rear-brake-pads-for-vw-golf-gti-r-mk8-audi-s3-8y","p29":"dixcel-front-brake-pads-for-subaru-wrx-sti-2018-6-piston-vab","p30":"ambience-rgb-flow-ambient-lighting-kit","p31":"t10-extreme-output-360-led-bulb"};
  // [brand, title, price, image, category, fits ('*' = universal), tag]
  const PARTS = [
    ['ADRO', 'V2 Dry Carbon Full Kit Bundle', 17404, 'p-adro-m2.jpg', 'Body kits', ['m2g87'], 'Hero build'],
    ['ADRO', 'Front Bumper V1', 4480, 'p-adro-m4.jpg', 'Body kits', ['m3g80', 'm4g82']],
    ['ADRO', 'Widebody Kit V2', 8800, 'p-adro-gr86.jpg', 'Body kits', ['gr86', 'brz'], 'New'],
    ['ADRO', 'Front Bumper', 3500, 'p-adro-supra.jpg', 'Body kits', ['supra']],
    ['ADRO', 'V1 Dry Carbon Full Body Kit', 6422, 'p-adro-tesla.jpg', 'Body kits', ['modely']],
    ['ADRO', 'Carbon Fibre V2 Full Kit', 5035, 'p-tesla3.jpg', 'Body kits', ['model3']],
    ['ADRO', 'Carbon Fibre Full Kit', 6100, 'p-adro-ev6.jpg', 'Body kits', ['ev6']],
    ['ADRO', 'Carbon Fibre Front Lip V2', 2080, 'p-stinger.jpg', 'Body kits', ['stinger']],
    ['Maxton Design', "'Aero' Front Splitter", 369, 'p-maxton.jpg', 'Body kits', ['focusrs']],
    ['Maxton Design', 'Central Rear Splitter', 399, 'p-maxton-rs3.png', 'Body kits', ['rs3']],
    ['Eventuri', 'Carbon Intake System', 5989, 'p-eventuri.jpg', 'Performance', G8X],
    ['iilumolab', '3.5" High Flow Single Midpipe', 1649, 'p-midpipe.jpg', 'Exhaust', ['m2g87'], 'Made here'],
    ['Fi Exhaust', 'Valvetronic Exhaust System', 8699, 'p-fi.jpg', 'Exhaust', ['m2g87']],
    ['Invidia', 'R400 Valved Cat Back', 2499, 'p-invidia.jpg', 'Exhaust', ['golfr7']],
    ['XForce', 'Varex Valved Cat Back', 1919.2, 'p-xforce.png', 'Exhaust', ['golfr7', 'gtr']],
    ['Invidia', 'R400 70mm Cat Back', 1599, 'p-invidia86.jpg', 'Exhaust', ['gr86', 'brz', 'zn6']],
    ['Invidia', 'R400S Cat Back, Ti Tips', 1799, 'p-invidiawrx.jpg', 'Exhaust', ['wrxvb']],
    ['KW Suspensions', 'Height Adjustable Spring Kit', 1989, 'p-kw.jpg', 'Suspension', G8X],
    ['H&R', 'Sport Springs', 650, 'p-hr.jpg', 'Suspension', ['wrxvb', 'rs3', 'golfr7']],
    ['iilumolab', 'Skid Plate Oil Cooler Guard', 1299, 'p-skid.jpg', 'Performance', G8X],
    ['MAGNETIX', 'Magnetic Paddle Shifters', 399, 'p-magnetix.jpg', 'Interior', [...G8X, 'm2f87', 'supra']],
    ['DIXCEL', 'Front Brake Pads', 365, 'p-pads.jpg', 'Brakes', G8X],
    ['DIXCEL', 'Front Brake Pads', 115, 'p-pads.jpg', 'Brakes', ['gr86', 'brz', 'zn6', 'z370']],
    ['DIXCEL', 'Front Brake Rotors 348x36mm', 745, 'p-rotor.jpg', 'Brakes', ['supra']],
    ['DIXCEL', 'Front Brake Rotors 350x32mm', 520, 'p-rotor.jpg', 'Brakes', ['ctr']],
    ['DIXCEL', 'Rear Brake Pads', 305, 'p-pads.jpg', 'Brakes', ['gtr']],
    ['DIXCEL', 'Front Brake Pads', 275, 'p-pads.jpg', 'Brakes', ['a45']],
    ['DIXCEL', 'Front Brake Pads', 175, 'p-pads.jpg', 'Brakes', ['golfr7', 'gti8']],
    ['DIXCEL', 'Rear Brake Pads', 130, 'p-pads.jpg', 'Brakes', ['gti8', 's3']],
    ['DIXCEL', 'Front Brake Pads', 290, 'p-pads.jpg', 'Brakes', ['wrxvb', 'model3', 'modely', 'ev6', 'stinger', 'rs3', 'focusrs', 'm2f87']],
    ['iilumo', 'Ambience+ RGB Flow Ambient Kit', 279.2, 'p-ambience.jpg', 'Lighting', '*', 'Best seller'],
    ['iilumo', 'T10 Extreme Output 360° LED', 14.4, 'p-t10.jpg', 'Lighting', []]
  ].map(([brand, title, price, img, cat, fits, tag], i) => ({ id: 'p' + i, h: FEATURED['p' + i] || null, brand, title, price, img, cat, fits: fits === '*' ? '*' : [], tag }));
  // ^ fitment is never hand-written: each part's cars come from the store catalogue when it loads (see loadCatalog)

  // starting prices from iilumolab.com.au's own service pages; null = no price listed there, shown as "Quote"
  const INSTALLS = [
    ['Ambient lighting install', 'Lighting', 'Multi-zone RGB, app controlled', 's-ambient.jpg', 1050],
    ['Starlight roof', 'Lighting', 'Fibre optic headliner, shooting stars', 's-starlight.jpg', 1799],
    ['Ghost immobiliser', 'Electronics', 'Autowatch Ghost Immobiliser, PIN-code anti-theft', 's-ghost.jpg', null],
    ['Dash cam install', 'Electronics', 'Front & rear, hardwired', 's-dashcam.jpg', null],
    ['Body kit fitment', 'Body kits', 'Test fit, paint match, install', 's-bodykit.jpg', null],
    ['Exhaust install', 'Exhaust', 'Cat back, midpipe, valve control', 's-exhaust.jpg', 200],
    ['Suspension install', 'Suspension', 'Springs, coilovers, air + alignment', 's-suspension.jpg', null],
    ['Caliper respray', 'Brakes', 'Any colour, decals optional', 's-caliper-2.jpg', null]
  ].map(([title, cat, sub, img, from], i) => ({ id: 'i' + i, brand: 'iilumolab install', title, cat, sub, img, price: from, from: from != null, fits: '*' }));

  // Services: custom work the lab does that isn't a part (body kit / exhaust / suspension installs are just fitting, which the lab does for every part)
  const SERVICES = INSTALLS.filter(p => !['Body kits', 'Exhaust', 'Suspension'].includes(p.cat));

  const ALL = Object.fromEntries([...PARTS, ...INSTALLS].map(p => [p.id, p]));
  const CAT_HOOKS = []; // things to refresh once the store catalogue has arrived

  // Shopify-ready settings per product.
  // Stock uses Shopify's own variant fields, so the theme can read the same thing and switch buttons by itself:
  //   QTY[id]    = variant.inventory_quantity
  //   POLICY[id] = variant.inventory_policy: 'continue' (default) keeps selling at 0, so a sold-out part flips to
  //                Pre-order on its own; 'deny' shows Sold out instead
  //   SPECIAL    = made-to-order parts (custom.lead_time metafield)
  // Liquid: if variant.inventory_quantity > 0 → In stock / Add to build;
  //         elsif variant.inventory_policy == 'continue' → Pre-order; else → Sold out (button disabled)
  // manual: PDF url (live: custom.instructions_pdf metafield). No PDF = email request form.
  // Set by the client: special-order parts (2 to 4 weeks), parts always ordered in, and install guide PDFs.
  // Everything else comes from the store: the catalogue (setStock) and each product's live data (ensureDetail).
  const FIXED_QTY = { p14: 0 };
  const QTY = { ...FIXED_QTY }, POLICY = {}, SPECIAL = new Set(['p0', 'p4', 'p5', 'p6']);
  const MANUALS = { p10: '#', p17: '#' };
  // install videos not on YouTube: streamed from the theme in 10 s pieces (cx-<name>.m3u8 + cx-<name>-NNN.mp4 + cx-<name>-poster.jpg).
  // product handle -> name. It replaces the YouTube video in the product description. (11 Dec 2026)
  const INST_HLS = { 'auto-mirror-folding-module-isuzu-mu-x-tf': 'inst-muxf' };
  let hlsLib = null;
  const playHls = v => {
    const url = v.dataset.hls;
    if (v.canPlayType('application/vnd.apple.mpegurl')) { v.src = url; return; }   // Safari, iPhone
    hlsLib = hlsLib || new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = window.cx.assets + 'cx-hls.light.min.js'; sc.onload = () => ok(window.Hls); sc.onerror = no; document.head.appendChild(sc); });
    hlsLib.then(Hls => {
      if (!Hls || !Hls.isSupported()) { v.src = url; return; }
      const h = new Hls({ autoStartLoad: false, capLevelToPlayerSize: true }); h.loadSource(url); h.attachMedia(v);
      v.addEventListener('play', () => h.startLoad(), { once: true });
    }).catch(() => { v.src = url; });
  };
  // available = Shopify will sell it; q = units on the shelf when Shopify tracks stock (null = not tracked)
  const setStock = (id, available, q) => {
    if (id in FIXED_QTY) return;
    delete QTY[id]; delete POLICY[id];
    if (!available) { QTY[id] = 0; POLICY[id] = 'deny'; }                       // Sold out
    else if (q != null && q <= 0) { QTY[id] = 0; POLICY[id] = 'continue'; }     // none on the shelf, still orderable: Pre-order
    else if (q != null) QTY[id] = q;                                            // In stock
  };
  // reviews: filled from the store's review source (Shopify review app / Google reviews), per product:
  // REVIEWS.p0 = [{ name, rating, date, text, source: 'Google' }]. Empty = "Be the first to write a review".
  const REVIEWS = {};
  // iilumo mascot (3D render) for the special-order banner. Not supplied yet, so the banner shows without it.
  const MASCOT = null;
  const stockOf = id => SPECIAL.has(id) ? 'special' : (QTY[id] ?? 5) > 0 ? 'in' : (POLICY[id] || 'continue') === 'continue' ? 'preorder' : 'out';
  const STOCK_TXT = { in: 'In stock', preorder: 'Ships from supplier', out: 'Sold out', special: 'Special order' };
  const addLabel = id => stockOf(id) === 'out' ? 'Sold out' : 'Add to build';
  const stockBadge = (id, cls = '') => { const st = stockOf(id); return `<span class="stock stock--${st} ${cls}" title="${st === 'special' ? 'Made for you, ships in 2 to 4 weeks' : st === 'preorder' ? 'Ordered in from the supplier for you' : STOCK_TXT[st]}"><i aria-hidden="true"><b></b><b></b><b></b></i>${STOCK_TXT[st]}${st === 'special' ? '<small> · 2 to 4 weeks</small>' : ''}</span>`; };
  // under the label on a card, when they'd get it: on the shelf now, or made to order (2 to 4 weeks)
  const stockWhen = id => { const st = stockOf(id); return st === 'in' ? '<p class="card__when">Available now</p>' : st === 'special' ? '<p class="card__when card__when--wait">Ships in 2 to 4 weeks</p>' : ''; };
  const vName = (id, y) => id && VEHICLES[id] ? `${+y ? y + ' ' : ''}${VEHICLES[id][0]} ${VEHICLES[id][1]}` : '';
  // Always name the exact model and chassis (M2 F87 and M2 G87 are different cars)
  const modelName = id => `${VEHICLES[id][0]} ${VEHICLES[id][1]}`;
  const fitsList = ids => {
    const byMake = {};
    ids.forEach(id => (byMake[VEHICLES[id][0]] = byMake[VEHICLES[id][0]] || []).push(VEHICLES[id][1]));
    return Object.entries(byMake).map(([make, models]) => `${make} ${models.join(', ')}`).join(' · ');
  };
  const fitsLabel = p => p.fits === '*' ? 'Fits all vehicles' : !p.fits.length ? p.cat : 'Fits ' + (p.fits.length > 5 ? fitsList(p.fits.slice(0, 5)) + ` +${p.fits.length - 5} more` : fitsList(p.fits));

  Object.entries(store.get('buildMeta') || {}).forEach(([id, p]) => { if (!ALL[id]) ALL[id] = p; });
  let build = (store.get('build') || []).filter(id => ALL[id]);
  let buildOpt = store.get('buildOpt') || {};
  let deals = store.get('deals') || {}; // one-time offer prices, by item id

  /* ---------- Promo bar + countdown ---------- */
  const promo = $('#promo');
  // touch devices: freeze looping decorative animations while the page is moving, resume when it settles
  if (matchMedia('(hover:none)').matches) {
    let st, on = false;
    addEventListener('scroll', () => { if (!on) { on = true; document.documentElement.classList.add('is-scrolling'); } clearTimeout(st); st = setTimeout(() => { on = false; document.documentElement.classList.remove('is-scrolling'); }, 180); }, { passive: true });
  }
  // only write when it changes: iOS fires resize constantly while the toolbar collapses mid-scroll
  let barH = '';
  const setBar = () => { const v = document.body.classList.contains('no-promo') ? '0px' : promo.offsetHeight + 'px'; if (v !== barH) document.documentElement.style.setProperty('--bar-h', barH = v); };
  // mirror body.locked onto <html> (cheaper than an html:has() rule, which restyles the page on every class change)
  new MutationObserver(() => document.documentElement.classList.toggle('locked', document.body.classList.contains('locked'))).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  if (store.get('promoClosed')) document.body.classList.add('no-promo');
  $('#promoClose').addEventListener('click', () => { document.body.classList.add('no-promo'); store.set('promoClosed', true); setBar(); });
  setBar(); addEventListener('resize', setBar);
  const sunday = () => { const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7)); d.setHours(23, 59, 59, 0); return d; };
  const tickCount = () => {
    let s = Math.max(0, Math.floor((sunday() - new Date()) / 1000));
    const d = Math.floor(s / 86400); s %= 86400;
    const h = Math.floor(s / 3600); s %= 3600;
    const m = Math.floor(s / 60); s %= 60;
    $('#countdown').textContent = `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  };
  tickCount(); setInterval(tickCount, 1000);

  /* ---------- Top bar ---------- */
  const top = $('#top');
  const onScroll = () => top.classList.toggle('is-solid', scrollY > 40 || document.body.classList.contains('on-view'));
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- Menu ---------- */
  const menu = $('#menu'), burger = $('#burger');
  const setMenu = open => {
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', !open);
    burger.setAttribute('aria-expanded', open);
    document.body.classList.toggle('locked', open);
    document.body.classList.toggle('menu-open', open);
  };
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
  $$('.menu__nav a').forEach(a => a.addEventListener('click', e => {
    const href = a.getAttribute('href');
    if (!href.startsWith('#')) return; // real Shopify pages
    e.preventDefault();
    setMenu(false); // unlock scroll first, then jump
    if (href.startsWith('#/')) { location.hash = href; return; }
    if (typeof current !== 'undefined' && current !== 'home') { history.pushState(null, '', '#/'); showView('home'); scrollTo(0, 0); }
    requestAnimationFrame(() => href === '#finder' ? goFinder() : glide(href));
  }));
  const sectionIds = $$('.menu__nav a').map(a => a.getAttribute('href').slice(1)).filter(id => !id.startsWith('/'));
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) $$('.menu__nav a').forEach(a => a.classList.toggle('is-current', a.getAttribute('href') === '#' + en.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  sectionIds.forEach(id => $('#' + id) && io.observe($('#' + id)));

  /* ---------- Hero slideshow (photos hold 6s; a video slide plays through once, then moves on) ---------- */
  const slides = $$('.hero__slide');
  const labels = slides.map(s => [s.dataset.eyebrow || '', s.dataset.label || '']); // set per slide in the theme editor
  const dots = $('#heroDots');
  const heroEl = $('#hero'), phoneVid = matchMedia('(max-width:760px)');
  let cur = 0, timer, heroSeen = true;
  slides.forEach((_, i) => { const b = document.createElement('button'); b.setAttribute('aria-label', labels[i][1]); b.onclick = () => go(i); dots.append(b); });
  const vidOf = i => slides[i] && slides[i].querySelector('video');
  const loadVid = v => { const src = phoneVid.matches ? v.dataset.srcS : v.dataset.src; if (v.dataset.on !== src) { v.dataset.on = src; v.src = src; } };
  const next = () => go((cur + 1) % slides.length);
  const hold = ms => { clearTimeout(timer); if (!reduce && slides.length > 1) timer = setTimeout(next, ms); };
  const playCur = () => {
    const v = vidOf(cur); if (!v || reduce || !heroSeen) return;
    const p = v.play(); if (p && p.catch) p.catch(() => { slides[cur].classList.remove('is-playing'); hold(6000); }); // no autoplay (e.g. low power mode): the still holds like a photo
  };
  slides.forEach((s, i) => {
    const v = vidOf(i); if (!v) return;
    v.addEventListener('playing', () => {
      s.classList.add('is-playing');
      if (i === cur && isFinite(v.duration)) { clearTimeout(timer); dots.children[i].style.setProperty('--fill', Math.max(1, v.duration - v.currentTime) + 's'); }
    });
    v.addEventListener('ended', () => { if (i === cur) slides.length > 1 ? next() : (v.currentTime = 0, v.play()); });
  });
  const go = i => {
    const prev = cur, pv = vidOf(prev);
    slides[cur].classList.remove('is-on'); dots.children[cur].classList.remove('is-on');
    cur = i;
    slides[cur].classList.add('is-on');
    const d = dots.children[cur]; d.style.removeProperty('--fill'); d.classList.remove('is-on'); void d.offsetWidth; d.classList.add('is-on');
    $('#heroEyebrow').textContent = labels[cur][0];
    $('#heroLabel').textContent = labels[cur][1];
    if (pv && prev !== cur) setTimeout(() => { if (cur !== prev) { pv.pause(); slides[prev].classList.remove('is-playing'); } }, 1300); // after the crossfade
    const v = vidOf(cur);
    if (v && !reduce) {
      clearTimeout(timer); loadVid(v); v.currentTime = 0;
      d.style.setProperty('--fill', '26s'); hold(30000); // safety net until the real length is known
      playCur();
    } else hold(6000);
  };
  // the video only runs while the hero is on screen
  if (heroEl && 'IntersectionObserver' in window) new IntersectionObserver(([en]) => {
    heroSeen = en.isIntersecting; heroEl.classList.toggle('is-held', !heroSeen); const v = vidOf(cur); if (!v || reduce) return;
    if (heroSeen) { if (v.src && v.paused && !v.ended) playCur(); } else v.pause();
  }, { threshold: 0.15 }).observe(heroEl);
  if (slides.length) go(0);

  /* ---------- Christmas: light snowfall over the hero (only while the header's Christmas look is on) ---------- */
  if ($('#top[data-xmas]') && heroEl && !reduce) {
    const cv = document.createElement('canvas'); cv.className = 'hero__snow'; cv.setAttribute('aria-hidden', 'true');
    heroEl.insertBefore(cv, $('.hero__body', heroEl));
    const ctx = cv.getContext('2d'); let W = 0, H = 0, dpr = 1, flakes = [], raf = 0, last = 0;
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 2); W = heroEl.clientWidth; H = heroEl.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = W < 760 ? 40 : 90;
      while (flakes.length < n) flakes.push(mk(true)); flakes.length = n;
    };
    const mk = any => ({ x: Math.random() * W, y: any ? Math.random() * H : -10, r: .8 + Math.random() * 2.2, v: 18 + Math.random() * 32, s: Math.random() * 6.28, a: .35 + Math.random() * .5 });
    const tick = t => {
      const dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
      ctx.clearRect(0, 0, W, H);
      for (const f of flakes) {
        f.y += f.v * dt * (f.r / 2); f.s += dt * .8; const x = f.x + Math.sin(f.s) * 12;
        if (f.y > H + 6) Object.assign(f, mk(false));
        ctx.globalAlpha = f.a; ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, 6.283); ctx.fillStyle = '#fff'; ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    size(); addEventListener('resize', size, { passive: true });
    new IntersectionObserver(([en]) => { cancelAnimationFrame(raf); last = 0; if (en.isIntersecting && !document.hidden) raf = requestAnimationFrame(tick); }).observe(heroEl);
    document.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); last = 0; if (!document.hidden) raf = requestAnimationFrame(tick); });
  }

  /* ---------- Finder: Make, then Model (one "M2", not one per chassis), then Generation (G87, F87 ...) ---------- */
  const selMake = $('#selMake'), selModel = $('#selModel'), selYear = $('#selYear'); // selYear holds the generation (a car id)
  const opt = (v, t) => Object.assign(document.createElement('option'), { value: v, textContent: t });
  // "M2 (G87)" -> model M2, generation G87; "Ghibli M157" -> Ghibli, M157; "911" -> 911 with no generation
  const carSplit = id => {
    const n = VEHICLES[id][1], m = n.match(/^(.*?)\s*\((.+)\)\s*$/) || n.match(/^(.+?)\s+([A-Z]\d{3})$/);
    return m ? [m[1].trim(), m[2].trim()] : [n, ''];
  };
  const genNote = id => { const [, , a, b] = VEHICLES[id]; return a ? (a === b ? `${a}` : `${a}–${b}`) : ''; };
  [...new Set(Object.values(VEHICLES).map(v => v[0]))].sort().forEach(m => selMake.append(opt(m, m)));
  const fillModels = make => {
    selModel.replaceChildren(opt('', selModel.dataset.empty || 'Select model'));
    [...new Set(Object.keys(VEHICLES).filter(id => VEHICLES[id][0] === make).map(id => carSplit(id)[0]))]
      .sort((x, y) => x.localeCompare(y, 'en', { numeric: true })).forEach(m => selModel.append(opt(m, m)));
    selModel.disabled = !make;
    fillGens('');
  };
  const fillGens = model => {
    selYear.replaceChildren(opt('', selYear.dataset.empty || 'Select generation'));
    if (model) Object.keys(VEHICLES).filter(id => VEHICLES[id][0] === selMake.value && carSplit(id)[0] === model).forEach(id => {
      const g = carSplit(id)[1] || 'All generations', note = genNote(id), o = opt(id, note ? `${g} · ${note}` : g);
      o.dataset.short = g; if (note) o.dataset.note = note; selYear.append(o);
    });
    selYear.disabled = !model;
  };

  // Each list opens as a panel under its field, with a search box at the top when the list is long.
  // Picking one opens the next list by itself: Make, then Model, then Generation, then the Search button.
  const escF = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); // the shared esc() is defined further down
  const pickers = [];
  const picker = (sel, label) => {
    const field = sel.closest('.search__field, .pv__pick');
    label = label || field.querySelector('.search__label').textContent;
    sel.classList.add('pick__native'); sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
    const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'pick__btn' });
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', label);
    const pop = Object.assign(document.createElement('div'), { className: 'pick__pop' });
    pop.innerHTML = `<label class="pick__find"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg><input type="search" placeholder="Search" aria-label="Search ${escF(label.toLowerCase())}" enterkeyhint="go"></label><div class="pick__list" role="listbox"></div>`;
    field.append(btn, pop);
    const find = $('input', pop), list = $('.pick__list', pop);
    let act = -1;
    const opts = () => [...sel.options].filter(o => o.value !== '');
    const sync = () => {
      const o = sel.selectedOptions[0], on = o && o.value !== '';
      btn.innerHTML = `<span>${escF(on ? o.dataset.short || o.textContent : (sel.options[0] || {}).textContent || '')}</span>`;
      btn.classList.toggle('is-empty', !on); btn.disabled = sel.disabled; field.classList.toggle('is-off', sel.disabled);
    };
    const draw = () => {
      const q = find.value.trim().toLowerCase(), shown = opts().filter(o => !q || o.textContent.toLowerCase().includes(q));
      list.innerHTML = shown.length ? shown.map(o => `<button type="button" role="option" class="pick__opt${o.value === sel.value ? ' is-on' : ''}" data-v="${escF(o.value)}" aria-selected="${o.value === sel.value}"><span>${escF(o.dataset.short || o.textContent)}</span>${o.dataset.note ? `<small>${escF(o.dataset.note)}</small>` : ''}</button>`).join('') : '<p class="pick__none">No match</p>';
      act = -1;
    };
    const mark = i => { const its = $$('.pick__opt', list); if (!its.length) return; act = (i + its.length) % its.length; its.forEach((x, j) => x.classList.toggle('is-act', j === act)); its[act].scrollIntoView({ block: 'nearest' }); };
    const api = {
      sel, sync, field,
      open() {
        if (sel.disabled) return; pickers.forEach(p => p !== api && p.close());
        find.value = ''; sxSync(find); pop.classList.toggle('has-find', opts().length > 8); draw();
        field.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true');
        const on = $('.pick__opt.is-on', list); if (on) on.scrollIntoView({ block: 'center' });
        if (fine && opts().length > 8) setTimeout(() => find.focus({ preventScroll: true }), 30);
        // a list that would open below the screen brings itself into view
        requestAnimationFrame(() => { const r = pop.getBoundingClientRect(); if (r.bottom > innerHeight - 16) scrollBy({ top: r.bottom - innerHeight + 24, behavior: reduce ? 'auto' : 'smooth' }); });
      },
      close() { if (!field.classList.contains('is-open')) return; field.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); },
      pick(v) { sel.value = v; api.close(); sel.dispatchEvent(new Event('change', { bubbles: true })); syncPickers(); }
    };
    btn.addEventListener('click', () => field.classList.contains('is-open') ? api.close() : api.open());
    find.addEventListener('input', () => { draw(); if (find.value.trim()) mark(0); });
    list.addEventListener('click', e => { const o = e.target.closest('.pick__opt'); if (o) api.pick(o.dataset.v); });
    pop.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); mark(act + (e.key === 'ArrowDown' ? 1 : -1)); }
      else if (e.key === 'Enter') { const o = $$('.pick__opt', list)[act < 0 ? 0 : act]; if (o) { e.preventDefault(); api.pick(o.dataset.v); } }
      else if (e.key === 'Escape') { api.close(); btn.focus(); }
    });
    btn.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); api.open(); mark(0); $$('.pick__opt', list)[0] && find.focus({ preventScroll: true }); }
      else if (e.key.length === 1 && /\S/.test(e.key)) { api.open(); find.value = e.key; find.focus({ preventScroll: true }); draw(); mark(0); e.preventDefault(); }
    });
    pickers.push(api); sync();
    return api;
  };
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const syncPickers = () => pickers.forEach(p => p.sync());
  const [pkMake, pkModel, pkGen] = [selMake, selModel, selYear].map(el => picker(el));
  document.addEventListener('click', e => { pickers.forEach(p => { if (!p.field.contains(e.target)) p.close(); }); });
  const toSearch = () => { const go = $('.search__go'); go.focus({ preventScroll: true }); go.classList.remove('is-ready'); void go.offsetWidth; go.classList.add('is-ready'); };
  selMake.addEventListener('change', () => { fillModels(selMake.value); syncPickers(); if (selMake.value) setTimeout(() => pkModel.open(), 160); });
  selModel.addEventListener('change', () => {
    fillGens(selModel.value);
    const gens = [...selYear.options].filter(o => o.value);
    if (gens.length === 1) selYear.value = gens[0].value; // one generation only: picked for them
    syncPickers(); syncClear();
    if (!selModel.value) return;
    if (gens.length === 1) toSearch(); else setTimeout(() => pkGen.open(), 160);
  });
  selYear.addEventListener('change', () => { if (selYear.value) toSearch(); });

  let mode = 'parts', filter = 'All';
  const toggle = $('.toggle');
  $$('button', toggle).forEach(b => b.addEventListener('click', () => {
    mode = b.dataset.mode; toggle.dataset.mode = mode; filter = 'All';
    if (typeof closePanel === 'function') closePanel(true);
    // the hint over the car says what a dot shows now: parts or services
    const hint = $('#viewerHint'), txt = hint && [...hint.childNodes].reverse().find(n => n.nodeType === 3 && n.textContent.trim());
    if (txt) { hint.dataset.text = hint.dataset.text || txt.textContent; txt.textContent = mode === 'services' ? hint.dataset.text.replace(/\bparts\b/i, 'services') : hint.dataset.text; }
    $$('button', toggle).forEach(x => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-selected', x === b); });
    if (vehicle) renderResults();
  }));

  let vehicle = store.get('vehicle'); // {id, year}
  if (vehicle && !VEHICLES[vehicle.id]) vehicle = null;
  // My garage: every car they've searched, newest first
  let garage = (store.get('garage') || []).filter(g => VEHICLES[g.id]);
  if (vehicle && !garage.some(g => g.id === vehicle.id && g.year === vehicle.year)) garage.unshift(vehicle);
  const saveGarage = () => { garage = garage.slice(0, 8); store.set('garage', garage); };

  $('#searchForm').addEventListener('submit', e => {
    e.preventDefault();
    if (!selMake.value || !selModel.value || !selYear.value) {
      const f = $('#searchForm'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
      (!selMake.value ? pkMake : !selModel.value ? pkModel : pkGen).open();
      return;
    }
    setVehicle(selYear.value, 0, true);
  });

  const setVehicle = (id, year, scroll) => {
    vehicle = { id, year }; store.set('vehicle', vehicle);
    garage = [vehicle, ...garage.filter(g => !(g.id === id && g.year === year))]; saveGarage();
    selMake.value = VEHICLES[id][0]; fillModels(selMake.value); selModel.value = carSplit(id)[0]; fillGens(selModel.value); selYear.value = id; syncPickers();
    filter = 'All';
    renderResults(); updateVehicleUI(); showViewer(id);
    if (scroll) glide('#results');
  };

  // Parts for the chosen car: the store catalogue, featured parts first. The first 12 show here, the rest on All parts.
  const RESULT_CAP = 12;
  const matches = () => mode === 'services' ? SERVICES : (CAT || []).filter(p => fitsCar(p, vehicle.id)).sort(SORTS.featured);

  const LP_OF = { i0: 'ambient-lighting', i1: 'starlight-roofing', i2: 'autowatch-ghost-ii-immobiliser', i3: 'dashcam-installs', i4: 'body-parts-installs', i5: 'exhaust-installs', i6: 'suspension' };
  const card = p => {
    const inBuild = build.includes(p.id);
    const photo = p.img.startsWith('s-');
    return `<article class="card" data-pdp="${p.id}" tabindex="0" aria-label="View ${p.brand} ${p.title}">
      ${p.compare > p.price && !p.from ? `<span class="tag tag--sale">Save ${money(Math.round((p.compare - p.price) * 100) / 100)}</span>` : p.tag ? `<span class="tag">${p.tag}</span>` : ''}
      <div class="card__img${photo ? ' card__img--photo' : ''}"><img src="${src(p.img)}" alt="${escH(p.brand + ' ' + p.title)}" loading="lazy"></div>
      <p class="card__brand">${p.brand}</p>
      <h4 class="card__title">${p.title}</h4>
      <p class="card__fit">${p.sub || fitsLabel(p)}</p>
      ${LP_OF[p.id] ? `<a class="card__more" href="#/pages/${LP_OF[p.id]}">Learn more <i>&rarr;</i></a>` : p.id[0] === 'i' ? '<span class="card__more" aria-hidden="true" style="visibility:hidden">Learn more <i>&rarr;</i></span>' : ''}
      ${p.id[0] === 'i' ? '' : stockBadge(p.id, 'card__stock') + stockWhen(p.id)}
      <div class="card__row">
        <span class="card__price">${p.from ? '<small>from</small>' : ''}${p.compare > p.price && !p.from ? `<s>${money(p.compare)}</s>` : ''}${money(p.price)}</span>
        <button class="add${inBuild ? ' is-in' : ''}" data-add="${p.id}"${!inBuild && stockOf(p.id) === 'out' ? ' disabled' : ''}>${inBuild ? 'Added ✓' : addLabel(p.id)}</button>
      </div>
    </article>`;
  };

  let resultsRun = 0;
  const renderResults = async () => {
    const run = ++resultsRun;
    $('#results').hidden = false;
    $('#resultsTitle').textContent = vName(vehicle.id, vehicle.year);
    if (mode === 'parts' && !CAT) { // the catalogue is still on its way
      $('#resultsKicker').textContent = 'Finding parts for your';
      $('#chips').innerHTML = ''; $('#resultsGrid').innerHTML = '<div class="empty">Loading the parts for your car&hellip;</div>';
      await loadCatalog();
      if (run !== resultsRun || !vehicle) return;
    }
    const list = matches(), n = list.length;
    const cats = ['All', ...new Set(list.map(p => p.cat))];
    if (!cats.includes(filter)) filter = 'All';
    $('#resultsKicker').textContent = mode === 'parts' ? `${n} ${n === 1 ? 'part fits' : 'parts fit'} your` : `${n} ${n === 1 ? 'service' : 'services'} for your`;
    $('#chips').innerHTML = cats.map(c => `<button class="chip${c === filter ? ' is-on' : ''}" data-cat="${c}">${c}<b>${c === 'All' ? n : list.filter(p => p.cat === c).length}</b></button>`).join('');
    const shown = list.filter(p => filter === 'All' || p.cat === filter), more = mode === 'parts' && shown.length > RESULT_CAP;
    $('#resultsGrid').innerHTML = shown.length
      ? shown.slice(0, more ? RESULT_CAP : shown.length).map(card).join('') + (more ? `<div class="results__more"><a class="btn btn--black" href="#/parts?car=${vehicle.id}${filter === 'All' ? '' : '&cat=' + encodeURIComponent(filter)}">See all ${shown.length} ${filter === 'All' ? '' : esc(filter.toLowerCase()) + ' '}parts for your ${esc(modelName(vehicle.id))} <i>&rarr;</i></a></div>` : '')
      : `<div class="empty">Nothing listed yet. Call <a href="tel:0483939304">our team</a> and we'll source it.</div>`;
    $('#resultsGrid').scrollLeft = 0;
  };
  // the chips stick under the header while scrolling the results; picking one keeps the row's swipe position
  // and, if the row is stuck, brings the top of the new results up under it
  $('#chips').addEventListener('click', e => {
    const c = e.target.closest('[data-cat]'); if (!c) return;
    const chips = $('#chips'), x = chips.scrollLeft, top = parseFloat(getComputedStyle(chips).top) || 0;
    const stuck = chips.getBoundingClientRect().top <= top + 1;
    filter = c.dataset.cat; renderResults(); chips.scrollLeft = x;
    if (stuck) scrollTo({ top: $('#resultsGrid').getBoundingClientRect().top + scrollY - top - chips.offsetHeight - 8, behavior: reduce ? 'auto' : 'smooth' });
  });
  const resetFinder = () => {
    $('#results').hidden = true; showViewer(null); vehicle = null; store.set('vehicle', null);
    selMake.value = ''; fillModels(''); syncPickers(); updateVehicleUI(); syncClear();
  };
  $('#resultsClear').addEventListener('click', () => {
    resetFinder();
    glide('#finder', () => pkMake.open());
  });
  // Clear only shows once something is picked
  const syncClear = () => { $('#searchClear').hidden = !selMake.value; };
  [selMake, selModel, selYear].forEach(sel => sel.addEventListener('change', syncClear));
  $('#searchClear').addEventListener('click', () => { resetFinder(); pkMake.open(); });

  const updateVehicleUI = () => {
    document.dispatchEvent(new Event('cx:car')); // pages that show parts for the car refresh themselves
    const btn = $('#myVehicleBtn');
    btn.classList.toggle('has-veh', !!vehicle);
    $('#myVehicleLabel').textContent = vehicle ? modelName(vehicle.id) : garage.length ? 'My garage' : 'Add my vehicle';
    const n = $('#garageCount'); n.hidden = garage.length < 2; n.textContent = garage.length;
    renderGarage(); if (typeof syncClear === 'function') syncClear();
    $('#buildVeh').textContent = vehicle ? 'For your ' + vName(vehicle.id, vehicle.year) : 'Your build';
    renderCartPage();
  };
  const garagePanel = $('#garagePanel'), garageBtn = $('#myVehicleBtn');
  const goFinder = () => glide('#finder', () => pkMake.open());
  const renderGarage = () => {
    $('#garageList').innerHTML = garage.map((g, i) => {
      const on = vehicle && vehicle.id === g.id && vehicle.year === g.year;
      return `<li class="garage__item${on ? ' is-on' : ''}">
        <button class="garage__pick" type="button" data-garage="${i}"><span class="garage__name">${vName(g.id, g.year)}</span>${on ? '<span class="garage__now">Current</span>' : ''}</button>
        <button class="garage__del" type="button" data-garage-del="${i}" aria-label="Remove ${vName(g.id, g.year)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg></button>
      </li>`;
    }).join('');
  };
  const setGarage = open => {
    garageBtn.setAttribute('aria-expanded', open);
    clearTimeout(garagePanel._t);
    if (open) {
      garagePanel.hidden = false; void garagePanel.offsetWidth;
      $$('.garage__item, .garage__add', garagePanel).forEach((el, i) => el.style.setProperty('--i', i));
      garagePanel.classList.add('is-open');
    } else {
      garagePanel.classList.remove('is-open');
      garagePanel._t = setTimeout(() => { garagePanel.hidden = true; }, reduce ? 0 : 260);
    }
  };
  garageBtn.addEventListener('click', e => {
    e.stopPropagation();
    if (!garage.length) return goFinder();
    renderGarage(); setGarage(garagePanel.hidden);
  });
  garagePanel.addEventListener('click', e => {
    e.stopPropagation();
    const del = e.target.closest('[data-garage-del]');
    if (del) {
      const g = garage[+del.dataset.garageDel];
      garage.splice(+del.dataset.garageDel, 1); saveGarage();
      if (vehicle && g.id === vehicle.id && g.year === vehicle.year) resetFinder(); else updateVehicleUI();
      if (!garage.length) setGarage(false);
      return;
    }
    const pick = e.target.closest('[data-garage]');
    if (pick) { const g = garage[+pick.dataset.garage]; setGarage(false); setVehicle(g.id, g.year, true); }
  });
  $('#garageAdd').addEventListener('click', () => { setGarage(false); resetFinder(); goFinder(); });
  document.addEventListener('click', () => { if (!garagePanel.hidden) setGarage(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !garagePanel.hidden) setGarage(false); });


  /* ---------- 360 viewer ---------- */
  // frame: [src, [W,H,x0,y0,x1,y1] car box in the photo, flip, spots [[part,u,v]] with u,v inside the car box]
  const M2 = {
    parts: {
      front: ['Front bumper & lip', 'Aero', ['p0']],
      hood: ['Vented carbon hood & intake', 'Aero + performance', ['p0', 'p10']],
      skirts: ['Side skirts', 'Aero', ['p0']],
      wheels: ['Brakes', 'Stopping power', ['p21']],
      susp: ['Suspension', 'Stance & handling', ['p17', 'p19']],
      cabin: ['Interior & lighting', 'Cabin', ['p20', 'p30', 'i0', 'i1']],
      wing: ['Rear spoiler', 'Aero', ['p0']],
      exhaust: ['Exhaust & diffuser', 'Sound', ['p12', 'p11', 'i5']]
    },
    frames: [
      ['360/m2/raw10.jpg', [1600, 1067, 318, 312, 1304, 1002], 0, [['front', .5, .84], ['hood', .5, .4], ['wheels', .1, .88]]],
      ['360/m2/raw4.jpg', [1600, 1067, 210, 162, 1426, 926], 0, [['front', .18, .78], ['hood', .34, .36], ['wheels', .45, .8], ['skirts', .7, .84]]],
      ['360/m2/raw6.jpg', [1600, 1067, 88, 442, 1500, 932], 0, [['front', .04, .72], ['wheels', .22, .74], ['skirts', .52, .9], ['cabin', .5, .28], ['wing', .95, .2]]],
      ['360/m2/raw8.jpg', [1600, 1067, 138, 226, 1448, 1012], 0, [['wing', .5, .34], ['exhaust', .62, .8], ['susp', .08, .82]]],
      ['360/m2/raw18.jpg', [1600, 1067, 264, 186, 1350, 972], 0, [['wing', .5, .3], ['exhaust', .3, .84]]],
      ['360/m2/raw2.jpg', [1600, 1067, 96, 374, 1496, 924], 0, [['exhaust', .08, .7], ['wing', .14, .26], ['susp', .3, .76], ['skirts', .57, .9]]],
      ['360/m2/raw16.jpg', [1600, 1067, 136, 338, 1500, 782], 0, [['front', .96, .7], ['wheels', .79, .76], ['skirts', .5, .9], ['wing', .04, .3]]],
      ['360/m2/raw4.jpg', [1600, 1067, 210, 162, 1426, 926], 1, [['front', .18, .78], ['hood', .34, .36], ['wheels', .45, .8], ['skirts', .7, .84]]]
    ]
  };
  const GR86 = {
    parts: {
      front: ['Widebody front end', 'Aero', ['p2']],
      wing: ['Swan neck wing', 'Aero', ['p2']],
      wheels: ['Brakes', 'Stopping power', ['p22']],
      body: ['Widebody arches & skirts', 'Aero', ['p2']],
      exhaust: ['Cat back exhaust', 'Sound', ['p15', 'i5']],
      cabin: ['Interior & lighting', 'Cabin', ['p30', 'i0', 'i1']]
    },
    frames: [
      ['360/gr86/raw1.jpg', [1000, 667, 172, 76, 824, 604], 0, [['front', .5, .82], ['wing', .5, .05], ['cabin', .5, .38], ['wheels', .1, .85]]],
      ['360/gr86/raw3.jpg', [1168, 779, 132, 262, 1056, 666], 0, [['front', .18, .74], ['wheels', .4, .78], ['body', .62, .7], ['cabin', .55, .25], ['wing', .92, .08]]],
      ['360/gr86/raw4.jpg', [1168, 779, 52, 200, 1086, 680], 1, [['wing', .14, .1], ['exhaust', .1, .72], ['body', .5, .78], ['wheels', .82, .82], ['cabin', .5, .32]]],
      ['360/gr86/raw4.jpg', [1168, 779, 52, 200, 1086, 680], 0, [['wing', .14, .1], ['exhaust', .1, .72], ['body', .5, .78], ['wheels', .82, .82], ['cabin', .5, .32]]],
      ['360/gr86/raw5.jpg', [1168, 779, 54, 248, 1094, 590], 0, [['wing', .1, .12], ['body', .32, .74], ['wheels', .79, .8], ['front', .95, .72], ['cabin', .5, .35]]],
      ['360/gr86/raw3.jpg', [1168, 779, 132, 262, 1056, 666], 1, [['front', .18, .74], ['wheels', .4, .78], ['body', .62, .7], ['cabin', .55, .25], ['wing', .92, .08]]]
    ]
  };

  // TURNTABLE M2_TURN start
  // smooth 48-frame studio turntable, every frame centred on the same floor line; the hand-placed dots sit on the main angles
  const M2_TURN = (() => {
    const B = [[546,328,2115,1285],[574,330,2091,1293],[617,332,2050,1302],[667,333,2010,1308],[743,333,1949,1312],[856,334,1925,1315],[940,335,1993,1314],[1002,335,2093,1314],[936,336,2194,1313],[842,336,2300,1306],[766,338,2371,1295],[692,339,2424,1280],[637,341,2462,1263],[568,343,2504,1238],[467,345,2533,1202],[423,347,2545,1172],[394,348,2554,1141],[380,352,2561,1110],[363,355,2556,1093],[371,357,2544,1120],[393,358,2534,1142],[399,356,2515,1165],[393,357,2465,1197],[399,355,2420,1222],[424,355,2366,1248],[484,357,2289,1277],[540,357,2221,1294],[629,356,2129,1309],[716,356,2046,1316],[827,355,1961,1316],[924,355,2009,1315],[997,354,2158,1317],[911,352,2268,1316],[828,351,2354,1312],[729,349,2440,1298],[652,348,2494,1283],[556,346,2564,1252],[490,344,2581,1227],[437,344,2586,1197],[403,343,2576,1171],[380,343,2573,1146],[357,342,2588,1109],[347,341,2573,1093],[358,336,2530,1132],[374,333,2472,1172],[402,330,2343,1217],[441,328,2265,1247],[484,329,2187,1271]];
    const KEY = {"0":1,"6":0,"12":7,"18":6,"24":5,"30":4,"36":3,"42":2};
    return { turntable: true, size: [2926, 1645], parts: M2.parts, zero: Number(Object.keys(KEY).find(k => KEY[k] === 0) || 0),
      frames: B.map((b, k) => { const i = KEY[k], kf = i != null ? M2.frames[i] : null;
        const spots = kf ? kf[3].map(([p, u, v]) => [p, kf[2] ? 1 - u : u, v]) : [];
        return [`360/m2/v12-t${String(k).padStart(2, '0')}.jpg`, [2926, 1645, ...b], 0, spots, i != null]; }) };
  })();
  // TURNTABLE M2_TURN end
  const VIEWS = { m2g87: M2_TURN, gr86: GR86, brz: GR86 };

  // Every other car: real catalogue photos, cropped to fill the stage. Dots come from the view direction.
  // [src, width, height, view, [x0,y0,x1,y1] car box as fractions of the photo]
  const PHOTO_SETS = {"m4g82":[["360/m4g82/f0.jpg",1400,1400,"F",[0.2,0.3,0.82,0.62]],["360/m4g82/f1.jpg",1400,1400,"FR",[0.14,0.35,0.9,0.63]],["360/m4g82/f2.jpg",1400,1400,"R",[0.1,0.4,0.92,0.65]],["360/m4g82/f4.jpg",1400,1400,"BL",[0.1,0.35,0.9,0.65]],["360/m4g82/f3.jpg",1400,1400,"B",[0.14,0.3,0.86,0.68]]],"m3g80":[["360/m3g80/f0.jpg",1400,1402,"F",[0.1,0.25,0.9,0.78]],["360/m3g80/f1.jpg",1400,1400,"FR",[0.08,0.28,0.95,0.68]],["360/m3g80/f3.jpg",1400,1404,"R",[0.08,0.6,0.92,0.78]]],"m2f87":[["360/m2f87/f1.jpg",1400,1400,"B",[0.1,0.3,0.92,0.8]],["360/m2f87/f2.jpg",1400,1400,"BL",[0.08,0.38,0.95,0.68]]],"zn6":[["360/zn6/f0.jpg",1400,1400,"F",[0.05,0.1,0.95,0.85]],["360/zn6/f1.jpg",1400,1399,"FL",[0.05,0.32,0.95,0.68]],["360/zn6/f3.jpg",1400,1400,"B",[0.03,0.2,0.97,0.85]],["360/zn6/f2.jpg",1400,1400,"R",[0,0.32,1,0.75]]],"supra":[["360/supra/f0.jpg",1200,1200,"F",[0.03,0.12,0.97,0.85]],["360/supra/f1.jpg",1200,1200,"FR",[0.05,0.38,0.97,0.75]],["360/supra/f3.jpg",1200,1200,"R",[0.03,0.45,0.97,0.75]],["360/supra/f4.jpg",1200,1200,"B",[0.07,0.2,0.93,0.73]],["360/supra/f5.jpg",1200,1200,"BR",[0.03,0.3,0.97,0.72]],["360/supra/f2.jpg",1200,1200,"FL",[0.04,0.38,0.97,0.72]]],"wrxvb":[["360/wrxvb/f0.jpg",1400,1400,"F",[0.1,0.2,0.9,0.8]],["360/wrxvb/f1.jpg",1400,1400,"FL",[0.08,0.37,0.92,0.7]],["360/wrxvb/f3.jpg",1400,1400,"B",[0.12,0.25,0.88,0.8]]],"model3":[["360/model3/f1.jpg",1400,933,"FL",[0.08,0.3,0.93,0.78]],["360/model3/f3.jpg",1400,933,"L",[0.04,0.38,0.96,0.73]],["360/model3/f2.jpg",1400,933,"BR",[0.12,0.3,0.92,0.75]]],"modely":[["360/modely/f0.jpg",1400,933,"FL",[0.12,0.18,0.85,0.85]],["360/modely/f2.jpg",1400,933,"L",[0.08,0.25,0.95,0.78]],["360/modely/f3.jpg",1400,933,"BR",[0.12,0.15,0.88,0.85]],["360/modely/f4.jpg",1400,933,"B",[0.18,0.15,0.84,0.85]],["360/modely/f1.jpg",1400,909,"FR",[0.06,0.18,0.94,0.85]]],"ev6":[["360/ev6/f0.jpg",1400,933,"F",[0.12,0.12,0.88,0.82]],["360/ev6/f1.jpg",1400,933,"FL",[0.1,0.25,0.93,0.8]],["360/ev6/f2.jpg",1400,933,"L",[0.08,0.32,0.92,0.75]],["360/ev6/f4.jpg",1400,933,"B",[0.25,0.1,0.75,0.88]],["360/ev6/f3.jpg",1400,933,"BL",[0.08,0.2,0.92,0.82]]],"stinger":[["360/stinger/f0.jpg",1400,933,"FL",[0.08,0.3,0.94,0.78]],["360/stinger/f2.jpg",1400,933,"L",[0.06,0.33,0.94,0.75]],["360/stinger/f1.jpg",1400,933,"BR",[0.08,0.3,0.92,0.78]]],"golfr7":[["360/golfr7/f0.jpg",1400,1400,"F",[0.18,0.18,0.82,0.62]],["360/golfr7/f1.jpg",1400,1401,"FL",[0.1,0.33,0.92,0.68]],["360/golfr7/f2.jpg",1400,1400,"L",[0.12,0.38,0.9,0.62]],["360/golfr7/f3.jpg",1400,1400,"B",[0.18,0.2,0.82,0.67]]],"gti8":[["360/gti8/f1.jpg",1400,1400,"FL",[0.05,0.1,0.95,0.95]],["360/gti8/f2.jpg",1400,1400,"L",[0,0.25,1,0.7]],["360/gti8/f5.jpg",1400,1400,"BR",[0.05,0.25,0.95,0.7]],["360/gti8/f3.jpg",1400,1400,"B",[0.18,0.2,0.82,0.78]]],"focusrs":[["360/focusrs/f0.jpg",1400,933,"BR",[0.05,0.3,0.95,0.85]],["360/focusrs/f3.jpg",1400,933,"B",[0.18,0.25,0.82,0.85]]],"ctr":[["360/ctr/f0.jpg",1400,1400,"F",[0.12,0.2,0.88,0.68]],["360/ctr/f1.jpg",1400,1399,"FR",[0.1,0.25,0.92,0.68]],["360/ctr/f5.jpg",1400,1400,"R",[0.1,0.4,0.92,0.66]],["360/ctr/f4.jpg",1400,1400,"BL",[0.1,0.35,0.92,0.68]],["360/ctr/f3.jpg",1400,1400,"B",[0.15,0.2,0.85,0.78]],["360/ctr/f2.jpg",1400,1400,"L",[0.08,0.42,0.92,0.62]]],"rs3":[["360/rs3/f0.jpg",1000,667,"F",[0.2,0.18,0.8,0.68]],["360/rs3/f1.jpg",1000,667,"FL",[0.12,0.2,0.92,0.68]],["360/rs3/f3.jpg",1000,667,"L",[0,0.3,0.9,0.82]],["360/rs3/f4.jpg",1000,667,"BL",[0.1,0.2,0.9,0.72]]],"s3":[["360/s3/f0.jpg",1000,667,"F",[0.28,0.25,0.72,0.75]],["360/s3/f1.jpg",1000,667,"FL",[0.28,0.3,0.8,0.72]],["360/s3/f5.jpg",1000,667,"B",[0.15,0,0.9,0.75]],["360/s3/f3.jpg",1000,667,"BL",[0.3,0.3,0.8,0.75]]],"a45":[["360/a45/f1.jpg",1000,667,"FR",[0.08,0.2,0.85,0.82]],["360/a45/f2.jpg",1000,667,"L",[0.15,0.3,0.85,0.85]],["360/a45/f4.jpg",1000,667,"B",[0.1,0,0.9,0.9]],["360/a45/f3.jpg",1000,667,"BL",[0.12,0.15,0.95,0.9]]],"z370":[["360/z370/f0.jpg",1000,1000,"FL",[0.02,0.2,0.9,0.88]],["360/z370/f2.jpg",1000,1000,"BL",[0.05,0.25,0.95,0.8]],["360/z370/f4.jpg",1000,1000,"B",[0,0.2,0.85,1]]],"gtr":[["s-exhaust.jpg",1600,2000,"BL",[0.1,0.2,0.95,0.85]]]};
  const TPL = {
    F: [['front', .5, .82], ['hood', .5, .45], ['wheels', .1, .86], ['cabin', .5, .2]],
    B: [['wing', .5, .22], ['exhaust', .3, .82], ['susp', .88, .85]],
    FL: [['front', .18, .78], ['hood', .33, .4], ['wheels', .42, .8], ['skirts', .68, .86]],
    L: [['front', .04, .7], ['wheels', .2, .78], ['skirts', .5, .9], ['cabin', .48, .25], ['wing', .95, .25]],
    BL: [['exhaust', .12, .75], ['wing', .15, .25], ['susp', .32, .8], ['skirts', .6, .88]]
  };
  const MIRROR = { FR: 'FL', R: 'L', BR: 'BL' };
  const tplFor = t => TPL[t] || TPL[MIRROR[t]].map(([k, u, v]) => [k, 1 - u, v]);
  const partsFor = id => {
    const fit = (CAT || []).filter(p => fitsCar(p, id)).sort(SORTS.featured);
    const ids = cats => fit.filter(p => cats.includes(p.cat)).slice(0, 6).map(p => p.id);
    const or = (a, b) => a.length ? a : b;
    const aero = or(ids(['Body kits']), ['i4']);
    return {
      front: ['Front bumper & lip', 'Aero', aero],
      hood: ['Bonnet & intake', 'Aero + performance', or([...ids(['Performance']), ...ids(['Body kits'])], ['i4'])],
      skirts: ['Side skirts', 'Aero', aero],
      wing: ['Rear spoiler', 'Aero', aero],
      wheels: ['Brakes', 'Stopping power', [...ids(['Brakes']), 'i7']],
      susp: ['Suspension & stance', 'Handling', [...ids(['Suspension']), 'i6']],
      exhaust: ['Exhaust & diffuser', 'Sound', [...ids(['Exhaust']), 'i5']],
      cabin: ['Interior & lighting', 'Cabin', [...ids(['Interior', 'Lighting']), 'i0', 'i1']]
    };
  };
  Object.entries(PHOTO_SETS).forEach(([id, frames]) => {
    VIEWS[id] = { photo: true, parts: null, frames: frames.map(([src, W, H, t, box]) => [src, [W, H, ...box], t, tplFor(t)]) };
  });
  // TURNTABLE GEN start
  // 360 car set: smooth 48-frame studio turntables made from each car's real photos (tools/turntable_gen.py);
  // the arrows stop on the 8 straight and three-quarter views, where the tap dots sit
  const TURNS = {
    "m4g82": {"v":"v5","size":[3574,2010],"c":[1659,1672,1683,1702,1730,1760,1781,1789,1797,1822,1856,1884,1903,1915,1922,1919,1900,1857,1786,1715,1671,1654,1651,1655,1666,1681,1702,1729,1760,1780,1790,1802,1820,1844,1867,1889,1910,1927,1933,1924,1901,1857,1782,1707,1666,1649,1637,1640],"views":["FL","L","BL","B","BR","R","FR","F"],"b":[[614,492,2744,1466],[574,492,2780,1466],[522,493,2856,1458],[478,494,2940,1446],[439,495,3036,1422],[418,498,3117,1393],[420,500,3155,1361],[435,500,3153,1373],[465,500,3142,1396],[509,499,3146,1418],[577,498,3146,1440],[660,498,3126,1461],[762,496,3067,1480],[852,496,3005,1493],[959,496,2909,1506],[1075,495,2782,1513],[1172,494,2650,1518],[1208,494,2538,1521],[1125,494,2447,1521],[1039,494,2370,1520],[897,494,2428,1516],[787,494,2515,1511],[690,496,2606,1506],[593,496,2713,1495],[527,497,2800,1483],[464,498,2901,1464],[438,497,2969,1447],[432,497,3028,1427],[437,497,3085,1404],[435,497,3116,1383],[429,496,3146,1361],[443,497,3158,1373],[473,496,3162,1393],[531,496,3156,1419],[593,495,3138,1440],[666,493,3108,1459],[751,493,3065,1477],[879,492,2981,1495],[978,491,2894,1505],[1064,491,2793,1513],[1164,490,2656,1518],[1212,490,2543,1520],[1136,489,2438,1521],[1041,490,2349,1520],[977,490,2335,1519],[929,491,2360,1518],[874,490,2395,1515],[839,491,2417,1514]]},
    "zn6": {"v":"v5","size":[3200,1801],"c":[1534,1524,1516,1516,1524,1556,1612,1661,1683,1688,1685,1672,1657,1644,1630,1611,1594,1587,1588,1590,1585,1571,1552,1536,1524,1514,1508,1512,1524,1555,1614,1672,1700,1707,1706,1696,1683,1666,1644,1620,1599,1590,1590,1592,1587,1570,1553,1543],"views":["FL","F","FR","R","BR","B","BL","L"],"b":[[518,419,2569,1354],[567,418,2499,1366],[627,417,2423,1376],[720,415,2323,1384],[807,413,2236,1388],[910,412,2162,1389],[1004,411,2220,1388],[1045,412,2313,1387],[933,412,2438,1381],[844,412,2521,1376],[763,413,2591,1369],[670,414,2659,1356],[599,415,2704,1344],[527,417,2748,1328],[482,418,2773,1311],[442,420,2786,1296],[403,423,2798,1279],[376,425,2805,1264],[369,426,2807,1260],[385,427,2796,1277],[389,427,2769,1295],[387,425,2735,1312],[397,424,2693,1334],[414,424,2644,1350],[452,423,2583,1365],[510,423,2513,1376],[594,423,2424,1383],[677,422,2344,1387],[775,421,2262,1389],[866,421,2191,1390],[983,421,2241,1389],[1046,421,2339,1387],[980,423,2445,1386],[887,423,2543,1381],[797,424,2625,1372],[704,425,2702,1360],[637,426,2746,1349],[564,427,2780,1334],[502,429,2792,1314],[459,431,2792,1300],[412,433,2779,1280],[385,433,2792,1265],[370,432,2807,1260],[374,430,2805,1277],[386,429,2787,1291],[400,427,2744,1311],[421,424,2695,1327],[470,422,2628,1344]]},
    "supra": {"v":"v5","size":[3954,2225],"c":[1896,1884,1858,1834,1824,1860,1948,2030,2067,2083,2092,2092,2086,2080,2066,2042,2017,1997,1986,1981,1969,1944,1900,1850,1807,1778,1765,1773,1798,1856,1947,2022,2063,2081,2086,2090,2089,2080,2064,2043,2022,2000,1973,1937,1906,1890,1887,1892],"views":["FL","F","FR","R","BR","B","BL","L"],"b":[[456,613,3337,1523],[473,626,3275,1556],[530,637,3154,1588],[644,649,2987,1618],[779,658,2846,1642],[952,666,2689,1662],[1184,672,2745,1673],[1261,676,2867,1678],[1169,681,3003,1680],[1081,685,3111,1681],[998,687,3215,1677],[936,689,3287,1673],[847,689,3356,1665],[759,688,3419,1652],[686,686,3458,1638],[617,683,3474,1621],[561,679,3482,1604],[529,673,3476,1585],[518,666,3460,1567],[521,658,3432,1568],[522,648,3373,1584],[512,640,3323,1601],[495,629,3261,1620],[481,619,3184,1640],[482,609,3103,1653],[515,601,3004,1666],[599,593,2905,1678],[695,585,2821,1679],[857,581,2715,1679],[988,580,2660,1675],[1144,575,2786,1672],[1211,570,2849,1668],[1222,566,2930,1663],[1140,555,3047,1657],[1080,551,3123,1652],[1016,547,3199,1644],[940,546,3273,1634],[886,545,3310,1627],[828,544,3335,1614],[753,545,3353,1599],[706,548,3357,1588],[659,553,3359,1576],[624,559,3354,1567],[573,566,3340,1545],[540,575,3326,1532],[511,582,3316,1520],[486,592,3322,1511],[472,601,3336,1502]]},
    "model3": {"v":"v4","size":[3840,2160],"c":[1745,1749,1755,1765,1789,1851,1946,2032,2078,2096,2100,2098,2088,2063,2024,1983,1946,1915,1887,1857,1825,1794,1767,1738,1709,1688,1682,1692,1724,1807,1927,2012,2046,2062,2062,2044,2020,1998,1979,1956,1927,1903,1887,1871,1839,1794,1760,1747],"views":["FL","F","FR","R","BL","B","BR","L"],"b":[[695,599,2802,1589],[742,599,2759,1595],[810,598,2701,1601],[877,598,2652,1606],[972,597,2580,1609],[1106,596,2577,1613],[1212,595,2690,1615],[1325,594,2802,1616],[1265,593,2907,1616],[1144,592,3058,1613],[1069,591,3140,1608],[987,590,3209,1600],[909,588,3258,1589],[806,587,3312,1571],[702,586,3335,1552],[625,583,3341,1532],[564,581,3336,1512],[514,577,3325,1491],[480,573,3298,1474],[460,570,3254,1483],[450,567,3201,1502],[443,564,3156,1517],[449,564,3087,1534],[466,565,3020,1550],[509,558,2909,1570],[570,552,2806,1585],[641,548,2727,1595],[755,546,2630,1604],[908,544,2525,1611],[1033,544,2533,1615],[1198,544,2704,1615],[1248,544,2800,1613],[1167,545,2927,1609],[1081,547,3042,1602],[979,549,3155,1591],[871,552,3230,1576],[792,555,3266,1563],[722,558,3292,1550],[660,560,3311,1535],[609,564,3318,1520],[542,573,3319,1498],[502,579,3312,1483],[480,587,3298,1474],[483,596,3256,1494],[491,598,3196,1516],[510,598,3085,1543],[551,597,2992,1559],[612,597,2895,1574]]},
    "ctr": {"v":"v4","size":[3640,2048],"c":[1995,1989,1981,1971,1940,1878,1793,1716,1681,1684,1701,1723,1740,1756,1776,1796,1809,1815,1821,1830,1846,1873,1906,1933,1958,1983,2000,2001,1982,1922,1831,1759,1721,1701,1699,1713,1735,1762,1792,1820,1830,1827,1828,1841,1876,1926,1966,1988],"views":["FR","F","FL","L","BR","B","BL","R"],"b":[[1013,545,2951,1540],[1044,546,2915,1543],[1100,546,2850,1547],[1157,545,2778,1549],[1202,545,2705,1552],[1144,544,2615,1554],[1087,544,2532,1555],[945,543,2447,1554],[811,542,2533,1553],[689,541,2658,1547],[603,541,2767,1540],[535,540,2884,1530],[475,538,2972,1514],[442,535,3041,1497],[429,534,3094,1479],[438,531,3136,1462],[447,528,3177,1443],[442,525,3203,1428],[444,522,3218,1412],[464,517,3218,1416],[504,514,3203,1436],[558,511,3209,1455],[617,507,3220,1474],[686,504,3211,1493],[770,500,3179,1510],[863,497,3125,1526],[966,495,3044,1539],[1063,495,2946,1547],[1162,493,2811,1551],[1236,493,2673,1553],[1100,493,2520,1554],[954,495,2520,1553],[798,497,2605,1551],[701,499,2668,1547],[605,501,2767,1537],[537,504,2862,1521],[498,507,2931,1511],[465,511,3017,1491],[462,513,3078,1471],[476,516,3133,1453],[474,520,3167,1438],[452,523,3201,1421],[448,527,3213,1411],[486,532,3202,1435],[556,534,3206,1461],[655,538,3192,1491],[786,542,3135,1515],[910,543,3051,1528]]},
    "m3g80": {"v":"v6","size":[3862,2172],"c":[1840,1827,1814,1811,1821,1861,1945,2028,2071,2086,2085,2074,2056,2030,2001,1972,1943,1920,1907,1902,1888,1859,1828,1803,1783,1769,1765,1771,1789,1843,1945,2037,2076,2084,2085,2078,2062,2035,2002,1967,1939,1921,1915,1909,1894,1875,1859,1848],"views":["FL","F","FR","R","BR","B","BL","L"],"b":[[609,533,3094,1597],[658,532,2996,1615],[731,530,2893,1630],[827,529,2782,1642],[963,527,2660,1650],[1110,525,2545,1654],[1249,524,2648,1656],[1337,524,2771,1656],[1235,525,2927,1653],[1152,525,3038,1650],[1034,524,3148,1640],[917,524,3232,1627],[832,524,3286,1612],[716,522,3336,1587],[634,522,3371,1563],[575,521,3382,1543],[513,520,3384,1517],[472,519,3385,1493],[450,519,3376,1479],[457,518,3354,1493],[464,518,3325,1514],[452,516,3277,1540],[446,516,3222,1563],[457,516,3165,1581],[497,517,3081,1601],[558,516,2988,1618],[662,516,2871,1635],[776,516,2763,1645],[917,516,2650,1651],[1084,516,2553,1655],[1232,517,2666,1656],[1285,517,2835,1655],[1191,517,2969,1653],[1091,518,3084,1647],[996,518,3178,1638],[881,517,3277,1621],[791,517,3331,1603],[688,518,3379,1580],[619,518,3384,1559],[566,518,3372,1538],[518,520,3358,1511],[484,520,3360,1491],[464,521,3362,1478],[461,522,3350,1498],[463,523,3323,1515],[467,525,3280,1538],[481,525,3243,1554],[516,527,3188,1573]]},
    "s3": {"v":"v4","size":[3400,1913],"c":[1907,1918,1920,1912,1884,1810,1697,1593,1533,1514,1518,1531,1553,1582,1611,1642,1671,1697,1719,1736,1751,1774,1808,1847,1879,1903,1917,1914,1886,1815,1694,1575,1506,1484,1483,1494,1518,1553,1595,1634,1660,1680,1703,1729,1760,1800,1846,1884],"views":["FR","F","FL","L","BR","B","BL","R"],"b":[[889,412,2932,1499],[960,414,2873,1512],[1030,415,2804,1521],[1120,416,2706,1528],[1192,418,2611,1533],[1166,418,2504,1534],[1023,417,2357,1534],[884,416,2252,1534],[738,413,2310,1533],[639,410,2397,1532],[560,406,2482,1520],[494,403,2565,1502],[449,400,2650,1478],[419,397,2744,1446],[409,395,2813,1415],[406,394,2874,1384],[400,392,2930,1350],[403,387,2969,1318],[424,383,2997,1285],[458,382,3002,1308],[506,381,2992,1341],[557,381,2984,1375],[615,379,2996,1405],[700,379,3000,1439],[781,380,2986,1464],[865,380,2947,1484],[952,381,2883,1503],[1038,381,2796,1517],[1136,382,2657,1527],[1168,385,2516,1531],[1018,386,2361,1533],[877,387,2224,1534],[713,387,2283,1532],[604,388,2365,1525],[523,390,2448,1512],[462,391,2532,1494],[428,392,2612,1472],[414,392,2700,1440],[422,393,2776,1411],[434,394,2850,1374],[427,396,2903,1342],[422,398,2950,1310],[435,402,2986,1285],[474,405,3003,1322],[524,407,3004,1357],[598,408,3008,1398],[704,410,3006,1444],[806,411,2977,1478]]},
    "m2f87": {"v":"v5","size":[3624,2039],"c":[1903,1897,1879,1848,1824,1811,1798,1790,1785,1778,1770,1756,1742,1731,1724,1725,1738,1768,1811,1844,1861,1870,1871,1865,1854,1840,1823,1815,1816,1818,1816,1807,1797,1792,1784,1770,1755,1745,1741,1742,1748,1770,1814,1856,1880,1894,1903,1905],"views":["FR","R","BR","B","BL","L","FL","F"],"b":[[989,504,2910,1553],[871,502,3012,1546],[725,501,3103,1534],[593,499,3171,1515],[506,497,3196,1494],[447,495,3199,1470],[419,493,3183,1447],[418,491,3165,1454],[418,490,3143,1465],[422,488,3108,1480],[429,487,3067,1497],[463,485,2994,1513],[509,483,2917,1526],[577,482,2835,1536],[657,481,2746,1545],[750,480,2652,1550],[896,479,2536,1556],[1010,478,2475,1559],[1116,478,2529,1561],[1121,479,2634,1559],[1042,478,2733,1556],[924,480,2867,1551],[836,480,2951,1544],[754,481,3021,1536],[670,482,3084,1526],[601,484,3131,1513],[533,485,3159,1497],[491,486,3164,1483],[459,488,3166,1468],[435,490,3172,1454],[426,492,3176,1446],[426,495,3162,1461],[430,497,3135,1475],[441,499,3100,1490],[462,500,3059,1505],[501,502,2994,1521],[546,504,2925,1533],[607,504,2844,1542],[679,504,2754,1550],[761,505,2672,1556],[873,504,2564,1560],[981,504,2493,1561],[1089,503,2557,1561],[1153,503,2630,1560],[1171,503,2674,1559],[1154,503,2723,1557],[1115,503,2783,1556],[1083,502,2824,1553]]},
    "gti8": {"v":"v4","size":[3342,1880],"c":[1587,1577,1574,1578,1594,1629,1677,1721,1744,1752,1758,1756,1744,1729,1714,1694,1673,1659,1663,1673,1668,1647,1625,1607,1593,1586,1584,1586,1596,1625,1679,1737,1769,1777,1776,1769,1758,1741,1718,1690,1670,1672,1678,1669,1652,1635,1620,1604],"views":["FR","F","FL","L","BR","B","BL","R"],"b":[[523,454,2656,1422],[571,477,2593,1426],[658,481,2495,1433],[727,484,2432,1436],[825,486,2348,1438],[967,492,2247,1439],[1052,492,2294,1439],[1055,492,2415,1439],[967,489,2527,1438],[883,483,2630,1436],[791,479,2738,1431],[714,477,2807,1424],[635,475,2858,1416],[560,473,2900,1406],[495,450,2930,1396],[435,447,2942,1382],[402,446,2939,1370],[388,444,2937,1356],[397,443,2940,1349],[429,443,2930,1363],[416,443,2908,1373],[404,441,2873,1385],[401,442,2834,1397],[418,441,2785,1408],[470,441,2707,1419],[536,442,2631,1427],[623,443,2541,1433],[724,443,2450,1435],[824,447,2363,1438],[951,460,2263,1439],[1046,460,2300,1439],[1088,461,2442,1438],[1008,448,2546,1437],[921,446,2636,1434],[798,442,2771,1429],[711,442,2849,1423],[634,441,2908,1415],[558,442,2949,1404],[496,442,2956,1391],[452,444,2942,1380],[420,445,2916,1368],[402,446,2923,1354],[402,448,2936,1350],[403,450,2927,1361],[402,452,2909,1370],[408,453,2873,1381],[419,452,2832,1389],[446,454,2771,1400]]},
    "golfr7": {"v":"v4","size":[3372,1896],"c":[1578,1569,1565,1565,1578,1615,1675,1732,1759,1766,1766,1761,1753,1742,1726,1704,1686,1681,1685,1685,1672,1651,1634,1624,1617,1609,1605,1605,1612,1636,1688,1751,1794,1808,1806,1799,1789,1778,1759,1731,1704,1693,1690,1679,1658,1633,1611,1592],"views":["FR","F","FL","L","BR","B","BL","R"],"b":[[550,458,2606,1448],[601,458,2536,1452],[664,459,2465,1458],[739,459,2391,1461],[824,458,2313,1464],[940,458,2240,1465],[1054,457,2312,1465],[1065,457,2432,1464],[967,457,2554,1461],[872,457,2664,1458],[765,457,2771,1452],[681,455,2840,1445],[605,455,2900,1437],[540,454,2947,1427],[486,453,2974,1416],[427,451,2977,1399],[401,450,2968,1387],[394,448,2971,1375],[405,446,2973,1368],[425,444,2962,1378],[410,443,2933,1391],[404,441,2890,1404],[415,440,2844,1416],[440,440,2805,1424],[486,439,2742,1434],[562,438,2650,1444],[641,436,2563,1450],[716,434,2493,1455],[817,432,2402,1459],[927,431,2311,1462],[1051,431,2314,1465],[1120,432,2446,1465],[1039,433,2567,1462],[950,434,2671,1459],[861,436,2764,1454],[753,437,2856,1446],[672,437,2918,1437],[604,437,2961,1427],[548,438,2982,1416],[495,440,2983,1404],[443,443,2962,1388],[417,444,2958,1376],[407,448,2970,1369],[408,450,2960,1380],[398,453,2918,1396],[399,455,2863,1410],[433,456,2781,1426],[490,457,2699,1438]]},
    "brz": {"v":"v5","size":[3274,1842],"c":[1546,1536,1532,1535,1543,1570,1625,1683,1721,1742,1751,1750,1740,1724,1708,1690,1668,1653,1645,1635,1617,1596,1573,1551,1534,1522,1516,1517,1524,1557,1625,1690,1724,1736,1740,1739,1730,1717,1700,1679,1659,1645,1638,1632,1616,1596,1577,1560],"views":["FL","F","FR","R","BR","B","BL","L"],"b":[[506,425,2605,1389],[551,425,2533,1399],[609,426,2459,1407],[705,426,2358,1414],[793,425,2277,1417],[889,425,2197,1418],[1025,426,2234,1420],[1076,425,2337,1419],[1022,425,2443,1418],[927,426,2558,1415],[847,426,2644,1411],[771,426,2718,1405],[694,426,2775,1398],[612,425,2827,1385],[550,425,2859,1369],[496,425,2878,1351],[452,423,2883,1333],[419,423,2886,1314],[407,424,2881,1298],[405,423,2862,1308],[393,422,2830,1326],[378,422,2786,1346],[380,422,2738,1363],[397,422,2679,1378],[434,422,2609,1391],[501,423,2522,1403],[571,422,2440,1409],[656,422,2352,1414],[751,422,2263,1417],[869,423,2185,1418],[984,423,2275,1419],[1056,424,2385,1420],[1006,424,2468,1420],[921,423,2566,1418],[825,423,2674,1414],[745,423,2749,1407],[668,423,2810,1397],[610,424,2846,1387],[554,424,2876,1372],[502,424,2886,1351],[464,424,2879,1333],[434,424,2869,1312],[417,424,2871,1298],[409,424,2861,1314],[406,424,2835,1331],[411,424,2795,1347],[427,424,2744,1362],[460,424,2671,1377]]},
    "gr86": {"v":"v5","size":[3960,2227],"c":[1941,1926,1914,1910,1916,1941,1998,2053,2073,2073,2064,2042,2020,2003,1985,1967,1956,1951,1957,1970,1970,1953,1926,1900,1880,1870,1872,1885,1904,1936,1993,2045,2068,2079,2082,2074,2056,2029,1995,1964,1949,1956,1967,1970,1968,1964,1958,1951],"views":["FL","F","FR","R","BR","B","BL","L"],"b":[[751,570,3115,1653],[818,568,3020,1657],[878,566,2945,1660],[964,565,2847,1662],[1067,563,2738,1664],[1136,564,2693,1665],[1228,563,2764,1666],[1282,562,2890,1665],[1148,563,3019,1663],[1032,564,3129,1660],[938,564,3207,1655],[820,565,3289,1648],[721,565,3355,1639],[637,564,3408,1628],[565,564,3438,1616],[505,564,3457,1600],[474,564,3459,1585],[457,565,3459,1570],[461,567,3468,1557],[480,567,3463,1563],[492,566,3444,1577],[481,567,3412,1593],[476,567,3356,1609],[495,568,3301,1622],[536,568,3226,1634],[595,568,3144,1644],[671,568,3067,1651],[809,568,2955,1658],[952,567,2848,1662],[1106,566,2712,1665],[1234,567,2758,1666],[1228,567,2916,1665],[1118,567,3031,1662],[1013,566,3152,1659],[913,567,3263,1655],[800,566,3356,1647],[702,565,3412,1634],[635,566,3438,1623],[559,565,3449,1607],[510,563,3437,1591],[474,563,3427,1573],[464,563,3452,1555],[465,562,3463,1556],[464,564,3461,1566],[462,565,3456,1571],[464,561,3444,1580],[470,561,3422,1590],[478,561,3401,1597]]},
    "rs3": {"v":"v4","size":[2956,1663],"c":[1284,1284,1290,1309,1352,1420,1507,1593,1642,1656,1653,1639,1617,1592,1568,1544,1516,1485,1456,1429,1403,1376,1346,1317,1289,1268,1257,1260,1290,1371,1483,1568,1606,1618,1618,1607,1587,1562,1539,1518,1501,1486,1464,1435,1400,1359,1318,1292],"views":["FL","F","FR","R","BL","B","BR","L"],"b":[[531,373,2047,1302],[572,376,2010,1314],[627,377,1960,1326],[695,378,1913,1333],[776,378,1889,1338],[866,379,1974,1341],[939,379,2047,1343],[1062,379,2183,1344],[1033,379,2265,1342],[962,377,2350,1334],[887,377,2418,1321],[822,374,2464,1304],[727,373,2512,1275],[655,371,2534,1246],[603,368,2542,1219],[541,365,2542,1184],[494,362,2544,1156],[430,358,2544,1117],[395,354,2531,1093],[362,350,2501,1110],[349,347,2458,1137],[341,343,2413,1168],[344,340,2351,1206],[348,337,2291,1238],[365,333,2223,1264],[396,328,2148,1288],[449,325,2071,1307],[544,322,1983,1327],[641,321,1910,1337],[790,319,1927,1342],[931,319,2055,1343],[996,319,2188,1339],[925,321,2293,1331],[863,324,2366,1321],[792,325,2442,1303],[721,328,2489,1280],[664,330,2511,1258],[592,334,2528,1223],[550,337,2532,1197],[504,341,2535,1164],[467,345,2535,1134],[441,349,2533,1112],[413,354,2514,1093],[404,359,2459,1133],[417,362,2390,1174],[423,365,2284,1225],[452,367,2177,1266],[518,370,2056,1300]]},
    "z370": {"v":"v4","size":[3318,1866],"c":[1555,1556,1556,1555,1561,1598,1677,1751,1776,1770,1761,1755,1746,1731,1711,1688,1666,1651,1643,1636,1622,1597,1570,1549,1538,1537,1539,1543,1552,1590,1666,1732,1755,1759,1760,1761,1755,1736,1710,1681,1655,1641,1634,1625,1607,1582,1561,1553],"views":["FL","F","FR","R","BL","B","BR","L"],"b":[[641,447,2488,1413],[679,445,2443,1418],[744,443,2375,1424],[801,441,2315,1427],[876,439,2240,1430],[931,437,2234,1431],[1022,436,2331,1431],[1121,435,2443,1431],[1027,435,2528,1429],[923,434,2608,1423],[830,436,2684,1416],[739,436,2766,1405],[663,436,2830,1394],[588,437,2878,1380],[524,438,2901,1364],[464,440,2907,1346],[421,443,2906,1329],[394,447,2904,1307],[383,450,2899,1295],[383,451,2882,1310],[398,453,2851,1331],[392,452,2799,1353],[395,451,2740,1371],[411,449,2681,1389],[446,450,2624,1403],[508,450,2559,1414],[591,448,2490,1421],[692,448,2406,1426],[786,450,2318,1431],[913,450,2215,1432],[1040,450,2313,1432],[1056,450,2443,1429],[963,452,2549,1427],[871,454,2642,1424],[797,456,2730,1418],[731,459,2801,1410],[674,459,2845,1400],[611,459,2871,1386],[554,461,2879,1371],[494,464,2873,1352],[451,464,2865,1332],[420,465,2876,1311],[408,464,2875,1295],[406,461,2854,1312],[410,456,2816,1332],[418,453,2750,1354],[442,451,2681,1372],[511,449,2593,1391]]},
    "ev6": {"v":"v4","size":[3862,2172],"c":[1859,1853,1851,1852,1855,1876,1932,1987,2008,2014,2016,2012,1998,1978,1960,1949,1942,1935,1932,1934,1931,1921,1908,1891,1876,1868,1869,1875,1883,1898,1939,1987,2012,2022,2025,2020,2009,1993,1973,1956,1940,1925,1922,1923,1917,1904,1885,1868],"views":["FL","F","FR","R","BL","B","BR","L"],"b":[[683,598,3047,1568],[739,596,2975,1572],[824,596,2882,1577],[904,594,2805,1579],[1016,593,2698,1582],[1113,591,2609,1583],[1243,591,2625,1585],[1254,591,2755,1585],[1138,592,2884,1584],[1050,592,2987,1583],[941,592,3098,1580],[828,592,3196,1577],[722,591,3272,1573],[630,591,3330,1568],[573,590,3364,1563],[515,590,3394,1557],[473,588,3410,1549],[450,587,3404,1542],[449,587,3407,1536],[464,588,3416,1533],[467,588,3403,1533],[465,588,3375,1539],[480,587,3334,1545],[517,588,3274,1552],[576,587,3193,1559],[654,588,3095,1566],[756,588,2982,1571],[882,590,2865,1576],[1020,592,2746,1579],[1153,594,2627,1583],[1265,595,2603,1585],[1262,595,2743,1585],[1142,594,2881,1583],[1029,593,3020,1581],[917,592,3135,1578],[826,592,3208,1575],[729,592,3282,1570],[642,592,3336,1564],[578,592,3369,1559],[533,591,3384,1552],[506,592,3381,1548],[481,593,3373,1542],[470,593,3387,1536],[476,593,3391,1532],[472,595,3366,1538],[504,596,3304,1548],[546,597,3227,1556],[624,597,3113,1564]]},
    "gtr": {"v":"v5","size":[3608,2029],"c":[1747,1740,1732,1728,1733,1756,1810,1874,1909,1916,1912,1900,1882,1863,1848,1833,1820,1810,1808,1807,1799,1783,1761,1734,1704,1679,1663,1661,1675,1719,1796,1872,1915,1930,1927,1913,1891,1864,1841,1825,1813,1805,1805,1805,1793,1774,1759,1752],"views":["FL","F","FR","R","BR","B","BL","L"],"b":[[753,539,2760,1483],[790,541,2708,1488],[847,540,2630,1494],[919,540,2544,1498],[1002,539,2457,1503],[1095,539,2396,1508],[1158,540,2443,1510],[1226,539,2581,1513],[1118,540,2702,1515],[1024,539,2804,1514],[902,540,2913,1510],[784,541,3003,1503],[693,540,3063,1494],[586,540,3131,1479],[515,539,3172,1461],[464,539,3190,1444],[439,538,3189,1429],[427,538,3186,1412],[424,536,3192,1400],[429,535,3185,1407],[443,533,3153,1420],[442,531,3114,1430],[448,529,3066,1442],[453,527,3000,1455],[468,525,2930,1463],[526,521,2817,1478],[594,520,2724,1488],[707,518,2611,1496],[851,517,2495,1503],[990,516,2400,1506],[1139,514,2462,1510],[1201,515,2585,1511],[1083,514,2770,1506],[986,516,2887,1502],[888,516,2985,1495],[777,517,3070,1483],[692,519,3115,1473],[610,521,3141,1460],[556,523,3145,1449],[517,525,3148,1438],[481,527,3153,1422],[457,529,3156,1409],[449,532,3167,1400],[468,535,3163,1414],[479,537,3121,1437],[528,537,3034,1459],[597,538,2934,1476],[642,538,2882,1484]]},
    "wrxvb": {"v":"v4","size":[1966,1105],"c":[880,905,921,936,945,949,950,953,961,976,994,1011,1027,1039,1049,1055,1058,1048,1014,961,910,881,874,877,882,888,895,905,918,931,945,956,957,955,955,960,968,977,986,997,1007,1014,1015,999,951,890,852,853],"views":["FL","L","BR","B","BL","R","FR","F"],"b":[[283,280,1497,810],[259,282,1549,801],[249,283,1593,789],[241,282,1628,772],[232,282,1651,759],[227,280,1664,755],[238,277,1660,768],[251,275,1650,778],[268,272,1643,790],[286,270,1653,799],[316,267,1662,811],[346,264,1665,820],[384,262,1656,830],[425,259,1641,837],[484,256,1611,846],[542,254,1574,851],[594,252,1529,853],[653,250,1457,854],[658,250,1376,855],[602,248,1313,853],[547,246,1269,851],[471,245,1288,847],[416,245,1335,843],[381,245,1373,839],[331,245,1432,830],[303,245,1480,822],[281,247,1521,812],[266,249,1557,802],[255,250,1594,788],[257,251,1613,780],[265,252,1634,768],[268,253,1651,754],[256,256,1661,744],[248,258,1670,733],[252,261,1670,739],[266,264,1662,756],[289,265,1655,774],[305,268,1648,787],[344,269,1633,804],[393,272,1604,822],[453,274,1564,836],[520,275,1516,848],[574,276,1460,854],[644,277,1372,859],[624,277,1285,860],[544,278,1210,860],[481,278,1216,860],[418,279,1260,857]]},
    "stinger": {"v":"v5","size":[3118,1754],"c":[1440,1429,1418,1415,1427,1473,1554,1626,1661,1676,1677,1669,1658,1646,1627,1603,1577,1557,1551,1555,1549,1526,1494,1464,1440,1424,1418,1423,1441,1485,1561,1631,1669,1685,1690,1683,1665,1639,1607,1575,1552,1546,1549,1542,1520,1492,1467,1450],"views":["FL","F","FR","R","BR","B","BL","L"],"b":[[441,430,2454,1310],[491,429,2374,1316],[556,429,2285,1322],[652,428,2192,1329],[754,426,2116,1333],[858,425,2036,1334],[996,425,2129,1333],[1030,425,2248,1333],[972,425,2339,1330],[897,426,2448,1327],[817,426,2537,1321],[729,426,2610,1312],[644,426,2663,1302],[585,424,2695,1291],[517,424,2720,1276],[461,423,2732,1261],[417,423,2736,1244],[389,422,2731,1226],[381,421,2730,1213],[386,420,2717,1211],[397,420,2689,1228],[387,419,2653,1247],[373,419,2611,1265],[366,418,2567,1279],[387,419,2494,1295],[437,419,2415,1308],[517,419,2330,1318],[625,419,2238,1325],[724,418,2161,1329],[855,419,2069,1332],[974,419,2152,1333],[1025,419,2270,1335],[935,421,2402,1336],[844,421,2520,1334],[759,421,2618,1329],[664,421,2704,1318],[589,421,2744,1305],[524,422,2758,1291],[475,422,2750,1276],[437,422,2737,1259],[404,423,2725,1242],[383,424,2736,1225],[372,425,2739,1213],[371,426,2721,1226],[365,427,2688,1242],[364,428,2643,1258],[375,428,2576,1276],[401,428,2515,1290]]},
    "focusrs": {"v":"v4","size":[3478,1957],"c":[1740,1729,1708,1675,1651,1640,1638,1643,1654,1672,1695,1720,1734,1732,1730,1743,1769,1800,1826,1845,1853,1855,1850,1832,1789,1725,1677,1657,1649,1649,1655,1668,1689,1719,1751,1766,1762,1758,1771,1795,1817,1831,1838,1841,1833,1814,1787,1757],"views":["F","FL","L","BR","B","BL","R","FR"],"b":[[1113,434,2358,1518],[1105,434,2351,1518],[1074,434,2334,1519],[1004,435,2311,1519],[899,435,2392,1517],[802,436,2485,1513],[695,435,2586,1507],[601,435,2685,1498],[514,433,2791,1485],[454,432,2887,1473],[419,431,2972,1461],[409,430,3040,1447],[407,430,3075,1429],[406,429,3074,1422],[413,429,3058,1425],[443,424,3054,1440],[483,420,3071,1455],[547,415,3074,1473],[624,412,3051,1489],[711,410,3005,1506],[788,407,2948,1514],[886,406,2846,1529],[968,404,2747,1536],[1094,404,2577,1545],[1151,404,2476,1550],[1076,404,2335,1553],[937,406,2393,1553],[835,408,2480,1550],[676,411,2606,1538],[588,413,2683,1524],[505,416,2777,1507],[463,418,2847,1493],[433,422,2931,1476],[432,425,2985,1460],[456,433,3047,1436],[452,437,3071,1422],[434,435,3077,1411],[436,434,3072,1419],[472,435,3072,1437],[528,435,3062,1452],[604,435,3031,1465],[714,435,2958,1480],[780,435,2896,1489],[908,435,2774,1501],[1003,435,2663,1509],[1098,434,2542,1514],[1161,435,2440,1517],[1131,434,2378,1517]]},
    "modely": {"v":"v4","size":[3060,1721],"c":[1371,1377,1388,1405,1434,1482,1552,1620,1654,1663,1662,1652,1632,1605,1574,1548,1541,1552,1551,1539,1525,1506,1483,1459,1435,1417,1406,1403,1414,1461,1546,1616,1645,1651,1648,1637,1617,1589,1562,1539,1523,1511,1503,1493,1464,1421,1388,1372],"views":["FL","F","FR","R","BL","B","BR","L"],"b":[[675,433,2067,1347],[714,435,2044,1351],[756,437,2022,1355],[823,437,1984,1358],[876,438,1976,1360],[929,439,2024,1361],[1001,438,2094,1361],[1058,437,2215,1362],[963,436,2346,1360],[892,435,2434,1355],[823,433,2503,1344],[755,430,2556,1329],[686,427,2594,1310],[606,424,2626,1285],[548,420,2639,1262],[498,415,2646,1238],[454,411,2655,1216],[410,405,2661,1192],[377,399,2648,1189],[355,394,2623,1206],[355,390,2595,1224],[353,385,2559,1242],[362,380,2513,1262],[397,376,2456,1282],[446,372,2389,1302],[499,369,2312,1320],[565,365,2235,1334],[651,363,2152,1346],[771,361,2049,1357],[882,359,2021,1360],[974,359,2121,1361],[1054,360,2219,1361],[985,361,2305,1359],[885,364,2427,1349],[802,367,2509,1337],[723,371,2571,1322],[649,375,2613,1305],[572,379,2646,1281],[519,384,2665,1261],[476,389,2669,1241],[444,394,2663,1222],[416,400,2646,1206],[397,405,2628,1189],[399,411,2578,1216],[414,416,2503,1250],[441,420,2396,1288],[491,424,2285,1318],[577,428,2172,1340]]},
    "a45": {"v":"v4","size":[3366,1893],"c":[1786,1811,1828,1839,1835,1785,1687,1591,1534,1513,1512,1520,1534,1555,1583,1613,1643,1667,1684,1695,1711,1738,1772,1802,1825,1841,1849,1845,1827,1776,1685,1599,1552,1539,1543,1557,1579,1605,1634,1659,1674,1681,1688,1698,1711,1726,1741,1761],"views":["FR","F","FL","L","BR","B","BL","R"],"b":[[706,443,2855,1448],[794,441,2817,1468],[883,440,2766,1488],[974,437,2698,1504],[1088,435,2596,1523],[1143,433,2471,1531],[1020,429,2341,1534],[922,426,2246,1533],[815,424,2225,1533],[709,420,2328,1529],[643,416,2395,1521],[575,413,2478,1511],[520,409,2564,1492],[470,405,2652,1469],[436,400,2737,1442],[416,396,2814,1413],[401,392,2886,1382],[396,389,2935,1355],[397,386,2974,1325],[421,385,2978,1334],[471,382,2952,1377],[531,377,2953,1419],[618,370,2947,1460],[690,365,2931,1482],[775,361,2892,1500],[864,358,2831,1515],[937,358,2773,1523],[1025,359,2680,1529],[1083,359,2594,1532],[1111,361,2473,1534],[1016,366,2345,1535],[899,370,2259,1533],[760,376,2331,1530],[661,384,2412,1528],[552,395,2525,1514],[499,402,2603,1499],[460,411,2690,1477],[448,416,2754,1455],[448,422,2818,1426],[452,427,2869,1395],[434,432,2909,1363],[425,435,2931,1339],[431,438,2940,1326],[458,440,2939,1343],[484,441,2935,1360],[524,442,2923,1381],[571,442,2906,1402],[625,442,2885,1423]]}
  };
  Object.entries(TURNS).forEach(([id, t]) => {
    const per = t.b.length / t.views.length, stops = {};
    t.views.forEach((vw, i) => { stops[i * per] = vw; });
    VIEWS[id] = { turntable: true, gen: true, parts: null, size: t.size, zero: Number(Object.keys(stops).find(k => stops[k] === 'F') || 0),
      frames: t.b.map((b, k) => [`360/${id}/${t.v}-t${String(k).padStart(2, '0')}.jpg`, [t.size[0], t.size[1], ...b], 0, stops[k] ? tplFor(stops[k]) : [], stops[k] != null, t.c ? t.c[k] : null]) };
  });
  // TURNTABLE GEN end

  const viewer = $('#viewer'), vStage = $('#viewerStage'), vFrames = $('#viewerFrames'), vSpots = $('#viewerSpots');
  let view = null, frame = 0, imgs = [], openPart = null;

  const layout = () => {
    if (!view || imgs.length !== view.frames.length) return;
    const SW = vStage.clientWidth, SH = vStage.clientHeight;
    if (view.turntable) {
      const [TW, TH] = view.size, s = Math.min(SW / TW, SH / TH), left = (SW - TW * s) / 2, top = (SH - TH * s) / 2; // frames carry their own even margins: fit and centre
      view.frames.forEach(([, [, , x0, y0, x1, y1], , , , cx], i) => {
        const L = cx != null ? SW / 2 - cx * s : left; // c = where the car body (not its floor shadow) sits in this frame: keep it dead centre
        Object.assign(imgs[i].style, { width: TW * s + 'px', left: L + 'px', top: top + 'px' });
        imgs[i]._box = { left: L, top, s, x0, y0, cw: x1 - x0, ch: y1 - y0, flip: 0 };
      });
      return drawSpots();
    }
    if (view.photo) {
      view.frames.forEach(([, [W, H, fx0, fy0, fx1, fy1]], i) => {
        const cw = (fx1 - fx0) * W, ch = (fy1 - fy0) * H;
        const s = Math.min(SW * .7 / cw, SH * .52 / ch);
        const left = SW / 2 - (fx0 * W + cw / 2) * s, top = SH * .52 - (fy0 * H + ch / 2) * s;
        Object.assign(imgs[i].style, { width: W * s + 'px', left: left + 'px', top: top + 'px' });
        imgs[i]._box = { left, top, s, x0: fx0 * W, y0: fy0 * H, cw, ch, flip: 0 };
      });
      return drawSpots();
    }
    view.frames.forEach(([, [W, H, x0, y0, x1, y1], flip], i) => {
      if (flip) [x0, x1] = [W - x1, W - x0];
      const cw = x1 - x0, ch = y1 - y0;
      const s = Math.min(SH * .56 / ch, SW * .84 / cw);
      const left = SW / 2 - (x0 + cw / 2) * s, top = SH * .84 - y1 * s;
      Object.assign(imgs[i].style, { width: W * s + 'px', left: left + 'px', top: top + 'px' });
      imgs[i]._box = { left, top, s, x0, y0, cw, ch, flip };
    });
    drawSpots();
  };

  const drawSpots = () => {
    if (!view || !imgs[frame] || !imgs[frame]._box) return;
    const f = view.frames[frame], b = imgs[frame]._box;
    vSpots.innerHTML = f[3].map(([k, u, v], i) => {
      const uu = b.flip ? 1 - u : u;
      const x = b.left + (b.x0 + uu * b.cw) * b.s, y = b.top + (b.y0 + v * b.ch) * b.s;
      if (x < 20 || y < 20 || x > vStage.clientWidth - 20 || y > vStage.clientHeight - 20) return '';
      return `<button class="spot${openPart === k ? ' is-on' : ''}" data-part="${k}" style="left:${x}px;top:${y}px;animation-delay:${i * 60}ms" aria-label="${view.parts[k][0]}"><span class="spot__tip">${view.parts[k][0]}</span></button>`;
    }).join('');
  };

  const setFrame = n => {
    const len = view.frames.length;
    n = ((n % len) + len) % len;
    imgs[frame].classList.remove('is-on'); frame = n; imgs[frame].classList.add('is-on');
    if (view.photo) $('#viewerBg').style.backgroundImage = `url(${src(view.frames[frame][0], 0)})`;
    $('#viewerDeg').textContent = view.photo ? `${frame + 1} / ${len}` : Math.round((((frame - (view.zero || 0)) % len) + len) % len * 360 / len) + '°'; // front = 0°
    if (!dragging && !spinning) drawSpots();
  };

  // Panel motion: GPU-only fade + rise (sideways on desktop overlay); switching parts crossfades the contents
  const vPanel = $('#viewerPanel');
  const panelShift = () => matchMedia('(max-width:720px)').matches ? 'translateY(14px)' : 'translateX(18px)';
  // Services on: each dot shows the work the lab does on that part of the car (installs), not parts
  const SVC_ZONES = {
    front: ['Bumper, lip & headlights', 'Done at the lab', ['i4']],
    hood: ['Bonnet & aero fitting', 'Done at the lab', ['i4']],
    skirts: ['Side skirts fitted', 'Done at the lab', ['i4']],
    wing: ['Spoiler fitted', 'Done at the lab', ['i4']],
    wheels: ['Brakes & wheels', 'Done at the lab', ['i7', 'i6']],
    susp: ['Suspension & alignment', 'Done at the lab', ['i6']],
    exhaust: ['Exhaust install', 'Done at the lab', ['i5']],
    cabin: ['Lighting & electronics', 'Done at the lab', ['i0', 'i1', 'i3', 'i2']]
  };
  const openPanel = k => {
    const wasOpen = !vPanel.hidden && openPart !== null;
    openPart = k;
    const [title, kick, ids] = mode === 'services' && SVC_ZONES[k] ? SVC_ZONES[k] : view.parts[k];
    $('#viewerKick').textContent = kick;
    $('#viewerTitle').textContent = title;
    $('#viewerItems').innerHTML = ids.map(id => { const p = ALL[id]; const on = build.includes(id); return `<div class="vitem"><img src="${src(p.img)}" alt="" data-pdp="${id}"><div class="vitem__t" data-pdp="${id}">${p.title}<small>${p.brand}</small></div><div class="vitem__row"><b>${p.from ? 'from ' : ''}${money(p.price)}</b><button class="add${on ? ' is-in' : ''}" data-add="${id}">${on ? 'Added ✓' : addLabel(id)}</button></div></div>`; }).join('');
    if (vPanel._a) { vPanel._a.cancel(); vPanel._a = null; }
    vPanel.hidden = false;
    if (!reduce) {
      if (wasOpen) $$('#viewerKick, #viewerTitle, #viewerItems').forEach(el => el.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' }));
      else vPanel.animate([{ opacity: 0, transform: panelShift() }, { opacity: 1, transform: 'none' }], { duration: 440, easing: 'cubic-bezier(.22,1,.36,1)' });
    }
    drawSpots();
  };
  const closePanel = instant => {
    openPart = null; drawSpots();
    if (vPanel.hidden) return;
    if (instant === true || reduce) { if (vPanel._a) vPanel._a.cancel(); vPanel.hidden = true; return; }
    const a = vPanel._a = vPanel.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: panelShift() }], { duration: 240, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
    const done = () => { clearTimeout(a._t); if (vPanel._a !== a) return; vPanel._a = null; if (openPart === null) vPanel.hidden = true; a.cancel(); };
    a.onfinish = done; a._t = setTimeout(done, 400); // safety net if frames are paused (background tab)
  };
  $('#viewerPanelClose').addEventListener('click', () => closePanel());
  vSpots.addEventListener('click', e => { const b = e.target.closest('[data-part]'); if (b) openPanel(b.dataset.part); });

  let frameIO = null;
  const showViewer = id => {
    closePanel(true);
    imgs = [];
    view = VIEWS[id] || null;
    if (view && (view.photo || view.gen)) view.parts = partsFor(id);
    const sw = $('#results .toggle');
    if (!view) {
      viewer.hidden = true;
      if (sw) { $('.results__mode').append(sw); $('.results__mode').hidden = false; }
      return;
    }
    viewer.hidden = false;
    if (sw) { $('#viewerBar').prepend(sw); $('.results__mode').hidden = true; }
    // the first frame loads now; the rest (full quality) only once the viewer is near the screen, so the page opens light
    const at = i => i ? 'data-' : '';
    vFrames.innerHTML = (view.photo ? '<div class="viewer__bg" id="viewerBg"></div>' : '') + view.frames.map(([f, , flip], i) => view.turntable
      ? `<img ${at(i)}src="${src(f, 0)}" ${at(i)}srcset="${src(f.replace('.jpg', '-s.jpg'), 0)} 640w, ${src(f, 0)} 1600w" sizes="(max-width:720px) 94vw, 960px" alt="" draggable="false" decoding="async">`
      : `<img ${at(i)}src="${src(f, 0)}" alt="" draggable="false"${flip === 1 ? ' class="flip"' : view.photo ? ' class="soft"' : ''}>`).join('');
    imgs = $$('img', vFrames);
    const later = imgs.slice(1), fill = () => later.forEach(im => { if (im.dataset.srcset) im.srcset = im.dataset.srcset; if (im.dataset.src) im.src = im.dataset.src; });
    if (later.length) {
      if (frameIO) frameIO.disconnect();
      frameIO = new IntersectionObserver(([en]) => { if (en.isIntersecting) { frameIO.disconnect(); fill(); } }, { rootMargin: '300px 0px' });
      frameIO.observe(viewer);
    }
    frame = 0; imgs[0].classList.add('is-on');
    if (view.photo) $('#viewerBg').style.backgroundImage = `url(${src(view.frames[0][0], 0)})`;
    $('#viewerDeg').textContent = view.photo ? `1 / ${view.frames.length}` : Math.round((((0 - (view.zero || 0)) % view.frames.length) + view.frames.length) % view.frames.length * 360 / view.frames.length) + '°';
    $('.viewer__ctrl').hidden = view.frames.length < 2;
    $('#viewerHint').hidden = view.frames.length < 2;
    $('#viewerHint').classList.remove('is-gone');
    $('#viewerNote').textContent = view.turntable ? `The ${VEHICLES[id][0]} ${VEHICLES[id][1]} all the way round. Drag to turn it, tap any dot to see what fits there.` : view.frames.length > 1 ? `${view.frames.length} angles of the ${VEHICLES[id][0]} ${VEHICLES[id][1]}. Drag to turn it, tap any dot to see what fits there.` : `Tap any dot to see what fits your ${VEHICLES[id][0]} ${VEHICLES[id][1]}.`;
    layout(); requestAnimationFrame(layout);
    // one slow intro turn so people see it moves
    if (!reduce && view.frames.length > 1) introSpin();
  };
  let spinning = false, spinIO;
  const introSpin = () => {
    if (spinIO) spinIO.disconnect();
    spinIO = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return; spinIO.disconnect();
      let k = 0; spinning = true; viewer.classList.add('is-dragging');
      const stop = () => { clearInterval(spin); spinning = false; viewer.classList.remove('is-dragging'); };
      const spin = setInterval(() => { if (dragging) return stop(); if (++k > view.frames.length) { stop(); setFrame(0); return; } setFrame(k); }, view.turntable ? 42 : 260);
    }, { threshold: .6 });
    spinIO.observe(vStage);
  };
  new ResizeObserver(layout).observe(vStage);

  let dragging = false, pending = null, dx0 = 0, f0 = 0;
  const startDrag = e => {
    pending = null; dragging = true; f0 = frame; viewer.classList.add('is-dragging'); if (view && view.turntable) { cancelAnimationFrame(glideT); spinning = false; vSpots.innerHTML = ''; }
    $('#viewerHint').classList.add('is-gone');
    if (e.pointerType === 'mouse') vStage.setPointerCapture(e.pointerId);
  };
  vStage.addEventListener('pointerdown', e => {
    if (e.target.closest('.spot,.viewer__panel,.viewer__ctrl,.viewer__bar')) return;
    dx0 = e.clientX;
    if (e.pointerType === 'mouse') startDrag(e); else pending = { x: e.clientX, y: e.clientY };
  });
  vStage.addEventListener('pointermove', e => {
    if (pending) {
      const ax = Math.abs(e.clientX - pending.x), ay = Math.abs(e.clientY - pending.y);
      if (ay > 8 && ay > ax) pending = null; // it's a scroll: leave it alone
      else if (ax > 10) { dx0 = e.clientX; startDrag(e); }
      return;
    }
    if (!dragging) return;
    const step = view.turntable ? Math.max(4, vStage.clientWidth / view.frames.length) : Math.max(40, vStage.clientWidth / (view.frames.length * 1.5));
    setFrame(f0 - Math.round((e.clientX - dx0) / step));
  });
  // turntable: glide frame by frame to another angle (used by the arrows and after a drag)
  let glideT = 0;
  const turnTo = (to, done) => {
    cancelAnimationFrame(glideT);
    const len = view.frames.length; let d = ((to - frame) % len + len) % len; if (d > len / 2) d -= len;
    if (!d || reduce) { setFrame(to); spinning = false; drawSpots(); done && done(); return; }
    spinning = true; viewer.classList.add('is-dragging'); vSpots.innerHTML = ''; const from = frame, t0 = performance.now(), dur = Math.min(520, 120 + Math.abs(d) * 34);
    const tick = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      setFrame(from + Math.round(d * e)); if (k < 1) glideT = requestAnimationFrame(tick); else { spinning = false; viewer.classList.remove('is-dragging'); drawSpots(); done && done(); } };
    glideT = requestAnimationFrame(tick);
  };
  const nearestKey = n => { const len = view.frames.length; let best = n, bd = 1e9;
    view.frames.forEach((f, i) => { if (!f[4]) return; let dd = Math.abs(i - n); dd = Math.min(dd, len - dd); if (dd < bd) { bd = dd; best = i; } }); return best; };
  const endDrag = () => { pending = null; if (!dragging) return; dragging = false; viewer.classList.remove('is-dragging'); if (view && view.turntable) turnTo(nearestKey(frame)); else drawSpots(); };
  vStage.addEventListener('pointerup', endDrag);
  vStage.addEventListener('pointercancel', endDrag);
  const keyStep = dir => { const len = view.frames.length; for (let i = 1; i <= len; i++) { const n = ((frame + dir * i) % len + len) % len; if (view.frames[n][4]) return n; } return frame; };
  $('#viewerPrev').addEventListener('click', () => { $('#viewerHint').classList.add('is-gone'); view && view.turntable ? turnTo(keyStep(-1)) : setFrame(frame - 1); });
  $('#viewerNext').addEventListener('click', () => { $('#viewerHint').classList.add('is-gone'); view && view.turntable ? turnTo(keyStep(1)) : setFrame(frame + 1); });
  vStage.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); setFrame(frame - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); setFrame(frame + 1); }
  });

  /* ---------- Product photos: one consistent frame on every card ----------
     Supplier photos come with different amounts of empty space round the product. On load, each card photo is checked
     (a small copy): where the product sits, and how white the background is. It is then zoomed and centred to fill the
     same share of the card, near-white backgrounds are lifted to the card's white, and full scene photos fill the frame.
     If a photo can't be checked it simply shows as before. */
  const FIT_FILL = .84, fitCache = {};
  const fitData = url => fitCache[url] || (fitCache[url] = new Promise(res => {
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => {
      try {
        const S = 96, c = document.createElement('canvas'), r = Math.min(S / im.naturalWidth, S / im.naturalHeight);
        const w = c.width = Math.max(1, Math.round(im.naturalWidth * r)), h = c.height = Math.max(1, Math.round(im.naturalHeight * r));
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
        const d = x.getImageData(0, 0, w, h).data, px = (i, j) => { const k = (j * w + i) * 4; return [d[k], d[k + 1], d[k + 2], d[k + 3]]; };
        const corners = [px(1, 1), px(w - 2, 1), px(1, h - 2), px(w - 2, h - 2)];
        const bg = corners.map(p => Math.min(p[0], p[1], p[2])), spread = Math.max(...bg) - Math.min(...bg), base = bg.reduce((a, b) => a + b) / 4;
        if (base < 200 || spread > 26) return res({ photo: true });            // a scene photo, not a product on a plain background
        const cut = Math.min(base - 14, 238); let x0 = w, y0 = h, x1 = -1, y1 = -1;
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          const p = px(i, j); if (p[3] > 20 && Math.min(p[0], p[1], p[2]) < cut) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
        }
        if (x1 < 0) return res(null);
        res({ box: [x0 / w, y0 / h, (x1 + 1) / w, (y1 + 1) / h], ar: im.naturalWidth / im.naturalHeight, lift: base < 250 ? Math.min(1.12, 255 / base) : 1 });
      } catch (e) { res(null); }
    };
    im.onerror = () => res(null);
    im.src = url.replace(/([?&])width=\d+/, '$1width=200');
  }));
  const fitApply = (img, f) => {
    const box = img.parentElement, W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
    if (f.photo) { box.classList.add('is-photo'); return; }
    const rw = Math.min(W, H * f.ar), rh = rw / f.ar, ox = (W - rw) / 2, oy = (H - rh) / 2;
    const [u0, v0, u1, v1] = f.box, cw = (u1 - u0) * rw, ch = (v1 - v0) * rh;
    const s = Math.max(.9, Math.min(2.6, Math.min(FIT_FILL * W / cw, FIT_FILL * H / ch)));
    const ccx = ox + (u0 + u1) / 2 * rw - W / 2, ccy = oy + (v0 + v1) / 2 * rh - H / 2;
    img.style.setProperty('--fs', s.toFixed(3)); img.style.setProperty('--fx', (-s * ccx / W * 100).toFixed(2) + '%'); img.style.setProperty('--fy', (-s * ccy / H * 100).toFixed(2) + '%');
    if (f.lift > 1.005) img.style.setProperty('--fb', `brightness(${f.lift.toFixed(3)})`);
    box.classList.add('is-fit');
  };
  const fitImg = img => { if (img._fit) return; img._fit = true; const u = img.currentSrc || img.src; if (!u) return; fitData(u).then(f => { if (f) { img._fitData = f; fitApply(img, f); } }); };
  document.addEventListener('load', e => { const t = e.target; if (t.tagName === 'IMG' && t.closest('.card__img')) fitImg(t); }, true);
  const fitScan = () => document.querySelectorAll('.card__img img').forEach(i => { if (i.complete && i.naturalWidth) fitImg(i); });
  new MutationObserver(() => fitScan()).observe(document.body, { childList: true, subtree: true });
  let fitT; addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(() => document.querySelectorAll('.card__img img').forEach(i => i._fitData && fitApply(i, i._fitData)), 200); });

  /* ---------- Popular parts & vehicles rails ---------- */
  const popular = ['p0', 'h:blueghozt-plus-2-0', 'p2', 'p11', 'p10', 'p20', 'p4', 'p17', 'p13', 'p3'];
  const popTrack = $('#popularTrack');
  const drawPopular = () => { popTrack.innerHTML = popular.map(id => ALL[id]).filter(p => p && !p.gone).map(card).join(''); };
  drawPopular();
  const dropsSub = $('#parts .head__sub'), dropsAll = $('#parts .pill--ink');
  if (dropsSub) dropsSub.dataset.text = dropsSub.textContent;
  const drawDrops = () => {
    if (!CAT || !popTrack) return;
    const newest = (a, b) => (b.date || '').localeCompare(a.date || '');
    const live = CAT.filter(p => !p.gone && p.price > 0);
    const v = vehicle && vehicle.id;
    let list = live.filter(p => !v || (p.fits !== '*' && p.fits.includes(v))).sort(newest);
    if (v && list.length < 8) list = list.concat(live.filter(p => p.fits === '*').sort(newest)); // topped up with parts that fit every car
    if (!list.length) list = live.sort(newest);
    popTrack.innerHTML = list.slice(0, 12).map(card).join('');
    popTrack.scrollLeft = 0;
    if (dropsSub) dropsSub.textContent = v ? `The newest parts for your ${vName(v, vehicle.year)}.` : dropsSub.dataset.text;
    if (dropsAll) dropsAll.setAttribute('href', '#/parts?sort=new' + (v ? '&car=' + v : ''));
  };
  document.addEventListener('cx:car', drawDrops);
  CAT_HOOKS.push(() => {
    drawDrops();
    renderBuild();
    $$('[data-veh]', vehTrack).forEach(b => { const n = CAT.filter(p => fitsCar(p, b.dataset.veh)).length; $('[data-veh-n]', b).textContent = `${n} part${n === 1 ? '' : 's'}`; });
    if (vehicle && view && (view.photo || view.gen)) view.parts = partsFor(vehicle.id);
  });

  const vehTrack = $('#vehicleTrack');
  vehTrack.innerHTML = Object.entries(VEHICLES).filter(([, v]) => v[4]).map(([id, v]) => {
    return `<button class="veh" data-veh="${id}">
      <div class="veh__img"><img src="${src(v[4])}" alt="${v[0]} ${v[1]}" loading="lazy"></div>
      <div class="veh__name">${v[0]} ${v[1]}</div>
      <div class="veh__row"><span data-veh-n></span><span class="pill">Shop this car <i>&rarr;</i></span></div>
    </button>`;
  }).join('');
  vehTrack.addEventListener('click', e => {
    const b = e.target.closest('[data-veh]'); if (!b) return;
    const v = VEHICLES[b.dataset.veh];
    mode = 'parts'; $$('button', toggle)[0].click();
    setVehicle(b.dataset.veh, v[3], true);
    toast(`Showing parts for the ${v[0]} ${v[1]}`);
  });

  const initRail = r => {
    if (r.dataset.on) return; r.dataset.on = 1;
    const t = $('.rail__track', r), bar = $('.rail__bar i', r);
    const upd = () => {
      const max = t.scrollWidth - t.clientWidth, w = Math.max(.12, t.clientWidth / t.scrollWidth);
      bar.style.width = w * 100 + '%';
      bar.style.left = (max > 0 ? t.scrollLeft / max : 0) * (1 - w) * 100 + '%';
      r.querySelector('.rail__bar').style.visibility = max > 4 ? 'visible' : 'hidden';
    };
    t.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
    // drag to scroll on desktop
    let down = false, sx = 0, sl = 0, moved = false;
    t.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = true; moved = false; sx = e.clientX; sl = t.scrollLeft; t.style.scrollSnapType = 'none'; });
    addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 5) moved = true; t.scrollLeft = sl - dx; });
    addEventListener('pointerup', () => { if (!down) return; down = false; t.style.scrollSnapType = ''; });
    t.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    t.addEventListener('dragstart', e => e.preventDefault());
  };
  $$('[data-rail]').forEach(initRail);


  /* ---------- Photos to leave out: other dealers' or detailers' shots (plates, watermarks), listed by file name ---------- */
  let HIDDEN_IMGS = new Set();
  const imgKey = u => String(u).split('?')[0].split('/').pop().toLowerCase();
  const hiddenImg = u => HIDDEN_IMGS.has(imgKey(u));
  // Zero Offset's own products stay on the site with their own photos; only their shots on other brands' products are left out
  const ZERO_OFFSET = /^zero\s*offset$/i;
  // Zero Offset's own studio shots are hidden through cx-data-hidden-images.json (tools/hide_dealer_photos: grey or dark
  // studio photos on products Zero Offset supplies). A product left with no photo of its own uses ours instead:
  const PHOTO_SWAP = { 'adro-v1-dry-carbon-fibre-full-kit-bundle-for-bmw-g80-m3-2020': ['photo-adro-m3-g80-kit-1.jpg', 'photo-adro-m3-g80-kit-2.jpg', 'photo-adro-m3-g80-kit-3.jpg'] };
  // products the store has no photo for: the maker's own photo (Fi Exhaust catalogue, DIXCEL), hosted in the theme (11 Dec 2026)
  Object.assign(PHOTO_SWAP, {"dixcel-bolt-torx-e10-2-piece-disc-rotor-replacement-hardware-bt-bb-702":["p-dixcel-bolt-torx-e10-2-piece-disc-rotor-replacement-hardware-bt-bb-702.jpg"],"dixcel-stop-sticker-universal":["p-dixcel-stop-sticker-universal.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-aston-martin-vanquish-12-18":["p-fi-aston-martin-vanquish-12-18.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-audi-r8-mk1-v8-07-12":["p-fi-audi-r8-mk1-v8-07-12.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-audi-r8-v10-plus-facelift-mk2-5-opf-18-23":["p-fi-audi-r8-v10-plus-facelift-mk2-5-opf-18-23.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-audi-rs3-sportback-facelift-8v-18-21":["p-fi-audi-rs3-sportback-facelift-8v-18-21.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-audi-rs4-wagon-rs5-b9-5-coupe-sportback-20":["p-fi-audi-rs4-wagon-rs5-b9-5-coupe-sportback-20.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-bmw-m240i-g42-b58-22":["p-fi-bmw-m240i-g42-b58-22.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-ferrari-458-italia-spider-race-version-titanium-signature-series-09-15":["p-fi-ferrari-458-italia-spider-race-version-titanium-signature-series-09.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-lamborghini-aventador-titanium-signature-series-sv-lp750-4-15":["p-fi-lamborghini-aventador-titanium-signature-series-sv-lp750-4-15.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-lamborghini-gallardo-lp570-4-titanium-signature-series-10-13":["p-fi-lamborghini-gallardo-lp570-4-titanium-signature-series-10-13.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-mclaren-540c-570s-570gt-titanium-signature-series-3-8tt-v8-15":["p-fi-mclaren-540c-570s-570gt-titanium-signature-series-3-8tt-v8-15.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-mercedes-amg-gtr-c190-r190-titanium-series-4-0tt-m178-16":["p-fi-mercedes-amg-gtr-c190-r190-titanium-series-4-0tt-m178-16.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-mini-clubman-s-f54-countryman-s-f60-4wd-15-19":["p-fi-mini-clubman-s-f54-countryman-s-f60-4wd-15-19.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-mini-clubman-s-f54-countryman-s-f60-fwd-15-19":["p-fi-mini-clubman-s-f54-countryman-s-f60-fwd-15-19.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-nissan-gtr-r35-race-version-titanium-signature-series-08-16":["p-fi-nissan-gtr-r35-race-version-titanium-signature-series-08-16.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-porsche-911-gt3-gt3-rs-991-2-titanium-signature-series-13-19":["p-fi-porsche-911-gt3-gt3-rs-991-2-titanium-signature-series-13-19.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-porsche-911-turbo-991-1-991-2-oem-tips-compatible-version-titanium-signature-series-13-19":["p-fi-porsche-911-turbo-991-1-991-2-oem-tips-compatible-version-titanium.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-porsche-911-turbo-997-1-05-09":["p-fi-porsche-911-turbo-997-1-05-09.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-porsche-911-turbo-s-80mm-ultimate-version-991-1-991-2-13-19":["p-fi-porsche-911-turbo-s-80mm-ultimate-version-991-1-991-2-13-19.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-porsche-macan-gts-g2-95b-2-2-9tt-20":["p-fi-porsche-macan-gts-g2-95b-2-2-9tt-20.jpg"],"fi-exhaust-valvetronic-exhaust-system-for-volkswagen-tiguan-r-mk2-21":["p-fi-volkswagen-tiguan-r-mk2-21.jpg"]});
  fetch((window.cx.data || {}).hidden || src('data/hidden-images.json')).then(r => r.ok ? r.json() : []).then(list => { HIDDEN_IMGS = new Set(list.map(x => String(x).toLowerCase())); }).catch(() => {});

  /* ---------- Product pop-up (PDP) ---------- */
  // Real descriptions, galleries and options from the iilumolab catalogue
  const PDP = {"p0":{"full":"ADRO V2 Dry Carbon Fibre Full Kit Bundle for BMW G87 M2 2023+","gal":["pdp/p0_0.jpg","pdp/p0_1.jpg","pdp/p0_2.jpg","pdp/p0_3.jpg","pdp/p0_4.jpg"],"opts":[["Plastic (Standard) / V1",20520.0],["Plastic (Standard) / V2",20520.0],["Carbon Fiber / V1",22230.0],["Carbon Fiber / V2",22230.0]],"url":"https://iilumolab.com.au/products/adro-v2-dry-carbon-fibre-full-kit-bundle-for-bmw-g87-m2-2023","type":"","sku":"A14A90-1202, A14A90-2101, A14A90-1402, A14A90-1302, A14A90-1502","hl":["BMW G87 M2 Facelift Front Bumper with plastic Grille","BMW G87 M2 Carbon Fibre Vented Hood","BMW G87 Carbon Fibre Side Skirts V2","BMW G87 M2 Carbon Fibre Rear Diffuser V2","Choice of Front Lip BMW G87 M2 Front Lip for ADRO Bumper","BMW G87 M2 Front Lip V2 for ADRO Bumper"],"paras":["Introducing the Adro V2 Full Carbon Fibre Aero Kit for the BMW G87 M2 , a complete aerodynamic package that blends cutting edge design with premium craftsmanship. Developed by Adro , this kit delivers an aggressive yet refined appearance while maintaining the iconic styling.","Each component in this kit is meticulously crafted using high-quality wet carbon fibre, ensuring exceptional strength, durability, and a deep gloss finish. Adro's attention to detail and advanced manufacturing process allows every piece to integrate seamlessly with the factory body lines of the G87 M2, enhancing both the vehicle's aesthetics and aerodynamic performance."]},"p1":{"full":"ADRO Front Bumper V1 for BMW G80 G81 M3 / G82 G83 M4 2020+","gal":["pdp/p1_0.jpg","pdp/p1_1.jpg","pdp/p1_2.jpg","pdp/p1_3.jpg","pdp/p1_4.jpg"],"opts":[["Front Bumper",5600.0],["Front Bumper & Front Lip Set",6399.94]],"url":"https://iilumolab.com.au/products/adro-front-bumper-v1-for-bmw-g80-g81-m3-g82-g83-m4-2020","type":"Front Bumper","sku":"A14A11-2101, A14A11-9901","hl":["BMW G80 G81 M3 / G82 G83 M4 2020+"],"paras":["Love it or hate it, the G8X generation of the BMW 3 series is here to stay. Take that new look to a whole new level with the ADRO carbon fibre front bumper. This front bumper is made from TPO and manufactured with injection molding in the same fashion as many major OEMs. This front bumper kit will transform the look of any G8X M3 or M4 and has the fit and finish of an OEM part.","Complete the front fascia with our front lip made from real handcrafted carbon fibre and shaped to perfectly accent the redesigned ADRO front bumper. Purchase as a set with the bumper and receive 10% off."]},"p2":{"full":"ADRO Widebody Kit V2 for Toyota GR86 / Subaru BRZ 2022+","gal":["pdp/p2_0.jpg","pdp/p2_1.jpg","pdp/p2_2.jpg","pdp/p2_3.jpg","pdp/p2_4.jpg"],"opts":[["Widebody Kit without Front Bumper and Rear Diffuser",8800.0],["Widebody Kit with Diffuser (Front Bumper is not included.)",10700.0],["Widebody Kit Complete",13300.0]],"url":"https://iilumolab.com.au/products/adro-widebody-kit-v2-for-toyota-gr86-subaru-brz-2022","type":"Widebody Kit","sku":"A18A10-1203,  A18A10-1402,  A18A10-2701,  A18A10-2801,  A18A10-2901,  A18A10-3001,  A18A10-3201","hl":["2022-2026 Toyota GR86 Base","2022-2026 Toyota GR86 Premium","2022-2026 Subaru BRZ Premium","2022-2026 Subaru BRZ Limited"],"paras":["Transform your GR86/BRZ with the ADRO Widebody Kit V2. Featuring a sharper front-end design and a wider, aerodynamically refined silhouette, this kit is built to maximize downforce and visual impact. The ultimate evolution for the true enthusiast, delivering unmatched presence from every angle.","Toyota GR86 / Subaru BRZ Widebody Kit V2 without Front Bumper and Rear Diffuser"]},"p3":{"full":"ADRO Front Bumper for Toyota GR Supra A90 2019+","gal":["pdp/p3_0.jpg","pdp/p3_1.jpg","pdp/p3_2.jpg","pdp/p3_3.jpg","pdp/p3_4.jpg"],"opts":[["Front Bumper",3500.0],["Front Bumper & V1 Front Lip Set",4500.24],["Front Bumper & V2 Front Lip Set",4850.7]],"url":"https://iilumolab.com.au/products/adro-front-bumper-for-toyota-gr-supra-a90-2019","type":"Front Bumper","sku":"A18A20-2101","hl":["Aggressive, redesigned bumper for the GR Supra","Lower, wider stance for enhanced road presence","Open side intakes and removed fake air vents for a more streamlined appearance","Sharp angles for a performance-focused look","Eliminates factory hump for a sleeker, more aggressive stance","2019+ Toyota Supra"],"paras":["Transform your GR Supra with the ADRO Facelift kit, designed to unleash an aggressive, track-ready appearance that demands attention.","The ADRO redesign for the GR Supra unleashes an aggressive look that commands the road. With its bold curves and a lower, wider stance, this overhaul makes the Supra appear more powerful and exhilarating than ever."]},"p4":{"full":"ADRO V1 Dry Carbon Fibre Full Body Kit for Tesla Model Y 2022-2024","gal":["pdp/p4_0.jpg","pdp/p4_1.jpg","pdp/p4_2.jpg","pdp/p4_3.jpg","pdp/p4_4.jpg"],"opts":[],"url":"https://iilumolab.com.au/products/adro-v1-dry-carbon-fibre-full-body-kit-for-tesla-model-y-2022-2024","type":"Full Kit","sku":"A15A20-1201, A15A20-1301, A15A20-1401, A15A20-1501","hl":["Tesla Model Y Premium Dry Carbon Fibre Front Lip 2022+","Tesla Model Y Premium Dry Carbon Fibre Side Skirts 2022+","Tesla Model Y Premium Dry Carbon Fibre Rear Diffuser 2022+","Tesla Model Y Premium Dry Carbon Fibre Spoiler 2022+","Tesla Model Y Standard Range 2022-2024","Tesla Model Y Long Range 2022-2024"],"paras":["Introducing the Adro Full Carbon Fibre Aero Kit for the Tesla Model Y 2022+ , a complete aerodynamic package that blends cutting edge design with premium craftsmanship. Developed by Adro , this kit delivers an aggressive yet refined appearance while maintaining the iconic styling.","Each component in this kit is meticulously crafted using high-quality wet carbon fibre, ensuring exceptional strength, durability, and a deep gloss finish. Adro's attention to detail and advanced manufacturing process allows every piece to integrate seamlessly with the factory body lines of the Model Y, enhancing both the vehicle's aesthetics and aerodynamic performance."]},"p5":{"full":"ADRO Carbon Fibre V2 Full Kit for Tesla Model 3 2019-2023","gal":["pdp/p5_0.jpg","pdp/p5_1.jpg","pdp/p5_2.jpg","pdp/p5_3.jpg","pdp/p5_4.jpg"],"opts":[["Lip Spoiler",6460.0],["AT-S Swan Neck Wing",10260.0]],"url":"https://iilumolab.com.au/products/adro-carbon-fibre-v2-full-kit-for-tesla-model-3-2019-2023","type":"Full Kit","sku":"A15A10-1202, A15A10-1302, A15A10-1402, A15A10-1502","hl":["Tesla Model 3 Pre Pregged Carbon Fibre Front Lip V2 2019-2023","Tesla Model 3 Carbon Fibre Side Skirts V2 2019-2023","Tesla Model 3 Carbon Fibre Rear Diffuser V2 2019-2023","Choice of the following spoilers Tesla Model 3 Carbon Fibre Spoiler V2 2019+","Tesla Model 3 Carbon Fibre AT-S Swan Neck Wing 2019-2023","Tesla Model 3 2019-2023"],"paras":["Introducing the Adro Full Carbon Fibre Aero Kit for the Tesla Model 3 2019-2023 , a complete aerodynamic package that blends cutting edge design with premium craftsmanship. Developed by Adro , this kit delivers an aggressive yet refined appearance while maintaining the iconic styling.","Each component in this kit is meticulously crafted using high-quality wet carbon fibre, ensuring exceptional strength, durability, and a deep gloss finish. Adro's attention to detail and advanced manufacturing process allows every piece to integrate seamlessly with the factory body lines of the Model 3, enhancing both the vehicle's aesthetics and aerodynamic performance."]},"p6":{"full":"ADRO Carbon Fibre Full Kit for Kia EV6 Air 2023+","gal":["pdp/p6_0.jpg","pdp/p6_1.jpg","pdp/p6_2.jpg","pdp/p6_3.jpg","pdp/p6_4.jpg"],"opts":[],"url":"https://iilumolab.com.au/products/adro-carbon-fibre-full-kit-for-kia-ev6-air-2023","type":"Full Kit","sku":"A12A40-1201, A12A40-1401, A12A40-1301, A12A40-1501","hl":["Kia EV6 Air 2023+"],"paras":["The EV community is getting some love with the ADRO. Get better aerodynamics and a more aggressive look by adding this carbon fibre aero kit to the Kia EV6. The aerodynamic design assists with cornering capabilities as well as battery range while the real carbon fibre construction ensures this kit will last for years to come.","2022 EV6 AIR *Front lips are not compatible with the GT and GT Line."]},"p7":{"full":"ADRO Carbon Fibre Front Lip V2 for Kia Stinger 2018-2023","gal":["pdp/p7_0.jpg","pdp/p7_1.jpg","pdp/p7_2.jpg","pdp/p7_3.jpg","pdp/p7_4.jpg"],"opts":[],"url":"https://iilumolab.com.au/products/adro-carbon-fibre-front-lip-v2-for-kia-stinger-2018-2023","type":"Front Lip / Splitter","sku":"A12A30-1212, A12A30-1222","hl":["Kia Stinger 2018-2023"],"paras":["Adro hand-crafted carbon fibre accessories for the automotive aftermarket. Designed in California. Engineered and made in Korea.","ADRO Kia Stinger carbon fibre V2 front lip is a two-piece kit that comes with an upper and lower part and still allows the vent to be 100% functional."]},"p8":{"full":"Maxton Design 'Aero' Front Splitter for Ford Focus 3 RS","gal":["pdp/p8_0.jpg","pdp/p8_1.jpg","pdp/p8_2.jpg","pdp/p8_3.jpg","pdp/p8_4.jpg"],"opts":[],"url":"https://iilumolab.com.au/products/maxton-design-aero-front-splitter-for-ford-focus-3-rs","type":"Front Lip / Splitter","sku":"FO-FO-3-RS-FFD1FP","hl":["Front Splitter Lip","Ford Focus 3 RS"],"paras":["Product is made of Fiberglass. All parts are brand new. Material is weather resistant, will not deform in low and high temperatures. Parts made of Fiberglass characterize with increased strength and flexibility. Parts are unpainted. Buyer is advised to entrust the installation to an expert. Parts need to be prepared and trial fitted before painting.","This product has been TUV MATERIALGUTACHTEN certified (TUV certify for material)."]},"p9":{"full":"Maxton Design Central Rear Splitter for Audi RS3 8Y Sedan","gal":["pdp/p9_0.jpg","pdp/p9_1.jpg","pdp/p9_2.jpg","pdp/p9_3.jpg","pdp/p9_4.jpg"],"opts":[],"url":"https://iilumolab.com.au/products/maxton-design-central-rear-splitter-for-audi-rs3-8y-sedan","type":"Rear Lip / Diffuser","sku":"AU-RS3-8Y-S-RD1G","hl":["Central Rear Splitter","Audi RS3 8Y Sedan"],"paras":["We highly recommend installations are completed by a professional to ensure the product is fitted correctly and according to our fitting manuals.","All products arrive with a protective film, this is a very thin plastic vacuum sealed around the product to avoid the item sustaining any damage. Once removed you will notice the product does not have any scuffs or scratches."]},"p10":{"full":"Eventuri Carbon Intake System for G8X M2/M3/M4","gal":["pdp/p10_0.jpg","pdp/p10_1.jpg","pdp/p10_2.jpg","pdp/p10_3.jpg","pdp/p10_4.jpg"],"opts":[["Gloss Carbon",5989.0],["Matte Carbon",5989.0]],"url":"https://iilumolab.com.au/products/eventuri-carbon-intake-system-for-g8x-m2-m3-m4","type":"Air Intake","sku":"EVE-G8XMV2-INT-GC","hl":["Performance Gain: 13-18hp, 12-16ft-lb (Stock Tune)","Turbo Inlet Area Increased up to 160%","Filtration Area Increased up to 40%"],"paras":["The Eventuri Carbon Intake for the BMW G80 M3 / G82 M4 is now officially released, including the new CSL model. Being the most ambitious and technically advanced intake to date. This intake has been over 1 year in development, as Eventuri pushed the boundaries of design and technology to bring something truly groundbreaking to the industry. Eventuri is the first company to redesign the entire G80 system, including the turbo inlets which are the biggest restriction on the stock intake. The aftermarket Eventuri inlets are made with state-of-the-art manufacturing methods and feature a unique dimp","Eventuri has carried out intensive R&D to develop an intake that not only improves on the stock M3/M4 but also is future proof in its capacity to cater for high-powered builds well in excess of 1000hp. Eventuri maximised the usage of the available space to employ 2 custom made filters with a 40% larger filtration area than stock. These are used in the Patented Venturi housings to smoothly funnel the air to the turbo inlets. The inlets themselves are up to 160% larger in cross-sectional area than stock and are designed with an advanced dimpled inner surface to reduce frictional losses between t"]},"p11":{"full":"IILUMOLAB BMW M2 G87 3.5\" HIGH FLOW SINGLE MIDPIPE","gal":["pdp/p11_0.jpg","pdp/p11_1.jpg","pdp/p11_2.jpg","pdp/p11_3.jpg","pdp/p11_4.jpg"],"opts":[["No",1649.0],["Yes - VALVEX",2448.0]],"url":"https://iilumolab.com.au/products/iilumolab-bmw-m2-g87-3-5-high-flow-single-midpipe","type":"","sku":"BMW-G87-SMP","hl":["TIG welded SS304","Quiet on comfort mode and m aximum burbles on Sports mode","Higher exhaust flow rate compared over the OEM midpipe","Tuning is not required","Lifetime warranty","iilumolab High Flow Single Midpipe"],"paras":["The iilumolab M2 (G87) High Flow Single Midpipe is the perfect solution for enhancing the exhilarating sound of your M2 without the added drone or rasp. Our midpipe is specifically designed to increase exhaust flow and improve the overall sound of your vehicle.","The iilumolab 3.5\" High Flow Single Midpipe is and constructed from high-quality 304 stainless steel, ensuring durability and longevity. Although a direct replacement for your factory midpipes, cutting is required."]},"p12":{"full":"Fi Exhaust Valvetronic Exhaust System for BMW M2 G87 S58 23+","gal":["pdp/p12_0.jpg"],"opts":[["None / Quad Tips in Silver (Standard) / None",8699.0],["None / Quad Tips in Silver (Standard) / Fi-EXHAUST Remote Control and Mobile APP (+$1400)",10099.0],["None / Quad Tips in Titanium Blue (+$700) / None",9399.0],["None / Quad Tips in Titanium Blue (+$700) / Fi-EXHAUST Remote Control and Mobile APP (+$1400)",10799.0],["None / Quad Tips in Diamond Black (+$700) / None",9399.0],["None / Quad Tips in Diamond Black (+$700) / Fi-EXHAUST Remote Control and Mobile APP (+$1400)",10799.0]],"url":"https://iilumolab.com.au/products/fi-exhaust-valvetronic-exhaust-system-for-bmw-m2-g87-s58-23","type":"Exhaust System","sku":"","hl":["BMW M2 G87 S58 23+"],"paras":["If you're unsure whether this will fit your vehicle, contact our team of experts via email at hello@iilumolab.com and send through a few photos of the car for us to verify fitment.","We always recommend professional fitment for guaranteed satisfaction. If you're wanting a hassle-free installation, feel free to contact our friendly team as we offer installation services in-store at our Melbourne workshop. For more details, contact us here ."]},"p13":{"full":"Invidia R400 Valved Cat Back Exhaust with Round Tips for Volkswagen Golf R MK7.5","gal":["pdp/p13_0.jpg","pdp/p13_1.jpg","pdp/p13_2.jpg","pdp/p13_3.jpg","pdp/p13_4.jpg"],"opts":[["Rolled Titanium Blue",2499.0],["Straight Cut Titanium Blue",2499.0],["Rolled Polished Stainless",2499.0],["Straight Cut Polished Stainless",2499.0],["Straight Cut Black Stainless",2499.0]],"url":"https://iilumolab.com.au/products/invidia-r400-valved-cat-back-exhaust-with-round-tips-for-volkswagen-golf-r-mk7-5","type":"Exhaust System","sku":"HS17GFR75GV4RT","hl":["Structural welds","Mufflers and internals","Manufacture defects","Catalytic Convertors (2 Years warranty)","Titan G5 Titanium Exhausts (12 months warranty)","Headers/Exhaust Manifolds (12 months warranty)"],"paras":["Specifically designed to fill the sound gap between the Q300 and N1 system, the R400 produces a unique, agressive note while minimising harsh cabin noise (particularly at highway speeds). The R400 muffler was designed using years of experience from Invidia's engineers to allow the perfect balance between unrestricted exhaust gas flow and sound dampening. This exhaust system will provides a pronounced exhaust note throughout the entire RPM band even when only installed as a cat-back system. The R400 muffler design also looks great with a race inspired design that will turn heads.","The Invidia R400 Exhaust takes quality, performance and looks to a new level."]},"p14":{"full":"XForce VW GOLF R MK7 & MK7.5 Varex Valved Cat Back Exhaust System","gal":["pdp/p14_0.jpg","pdp/p14_1.jpg","pdp/p14_2.jpg","pdp/p14_3.jpg","pdp/p14_4.jpg"],"opts":[],"url":"https://iilumolab.com.au/products/xforce-vw-golf-r-mk7-mk7-5-varex-valved-cat-back-exhaust-system","type":"Exhaust System","sku":"ESVGR7HVKCS","hl":["Factory Control Harness","3″ Brushed finish stainless steel pipe work","Hot Dog resonator centre","Drone reduction pipe","Varex rear muffler","Quad 4″ polished stainless tip outlet"],"paras":["VW GOLF R MK7 & 7.5 3\" Varex valved cat back exhaust system re-invented!","Take your VW Golf MK7 & MK7.5 R to the next level with the all-new XFORCE VAREX cat-back exhaust system. Crafted from high-quality 304-grade stainless steel, this precision-engineered system features a 3” free-flowing design and an new VAREX valved muffler, to enhance both performance and sound adjustability."]},"p15":{"full":"Invidia R400 70mm Catback for Toyota 86 ZN6 / GR86 ZN8 & Subaru BRZ ZC6 ZD8 2012+","gal":["pdp/p15_0.jpg","pdp/p15_1.jpg","pdp/p15_2.jpg","pdp/p15_3.jpg","pdp/p15_4.jpg"],"opts":[["Rolled Titanium Blue",1599.0],["Straight Cut Titanium Blue",1599.0],["Rolled Polished Stainless",1599.0],["Straight Cut Polished Stainless",1599.0],["Straight Cut Black Stainless",1599.0],["Rolled Black Stainless",1599.0]],"url":"https://iilumolab.com.au/products/invidia-r400-70mm-catback-for-toyota-86-zn6-gr86-zn8-subaru-brz-zc6-zd8-2012","type":"Exhaust System","sku":"HS12SST7GM1RT","hl":["Piping Diameter: 70mm","Piping Thickness: 1.5mm","Piping Material: 304 Stainless Steel","Piping Finish: Polished","Flange Material: Cast 304 Stainless Steel","Resonated: Yes"],"paras":["Specifically designed to fill the sound gap between the Q300 and N1 system, the R400 produces a unique, agressive note while minimising harsh cabin noise (particularly at highway speeds). The R400 muffler was designed using years of experience from Invidia's engineers to allow the perfect balance between unrestricted exhaust gas flow and sound dampening. This exhaust system will provides a pronounced exhaust note throughout the entire RPM band even when only installed as a cat-back system. The R400 muffler design also looks great with a race inspired design that will turn heads.","The Invidia R400 Exhaust takes quality, performance and looks to a new level."]},"p16":{"full":"Invidia R400S Cat Back Exhaust with Ti Straight Cut Tips for Subaru WRX / STI 2011-2021","gal":["pdp/p16_0.jpg","pdp/p16_1.jpg","pdp/p16_2.jpg","pdp/p16_3.jpg","pdp/p16_4.jpg"],"opts":[],"url":"https://iilumolab.com.au/products/invidia-r400s-cat-back-exhaust-with-ti-straight-cut-tips-for-subaru-wrx-sti-2011-2021","type":"Exhaust System","sku":"HS15STIAGM4ST","hl":["Structural welds","Mufflers and internals","Manufacture defects","Catalytic Convertors (2 Years warranty)","Titan G5 Titanium Exhausts (12 months warranty)","Headers/Exhaust Manifolds (12 months warranty)"],"paras":["INVIDIA R400S CAT BACK EXHAUST (UP TO 15% QUIETER THAN NORMAL R400)","Specifically designed to fill the sound gap between the Q300 and N1 system, the R400 produces a unique, agressive note while minimising harsh cabin noise (particularly at highway speeds). The R400 muffler was designed using years of experience from Invidia's engineers to allow the perfect balance between unrestricted exhaust gas flow and sound dampening. This exhaust system will provides a pronounced exhaust note throughout the entire RPM band even when only installed as a cat-back system. The R400 muffler design also looks great with a race inspired design that will turn heads."]},"p17":{"full":"KW Suspensions Height Adjustable Spring Kit (HAS) for BMW M2 G87 / M3 G80 / M4 G82","gal":["pdp/p17_0.jpg","pdp/p17_1.jpg","pdp/p17_2.jpg","pdp/p17_3.jpg","pdp/p17_4.jpg"],"opts":[],"url":"https://iilumolab.com.au/products/kw-suspensions-height-adjustable-spring-kit-has-for-bmw-m2-g87-m3-g80-m4-g82","type":"Coilovers","sku":"253200EB","hl":["Suitable for BOTH rear-wheel drive & xDrive vehicles","Individual height adjustability of the original suspension","Does not interfere with factory electronic damper control","Composite Spring Seat and Trapezoidal Shock Threads provide industry-leading durability, load capacity, and ease of adjustment.","Front Lowering Range: 10-25mm (M3) / 15-30mm (M2/M4)","Rear Lowering Range: 5-25mm (M3) / 5-20mm (M2/M4)"],"paras":["KW Height Adjustable Springs are the perfect solution for owners of G8X M2/M3/M4 vehicles that want to achieve a lowered look without the expense of a full coilover kit. Each pack contains top-grade KW springs and specially-designed threaded collars that work with the OEM dampers to provide superior handling and a dynamic ride feel, all at a fraction of the cost.","KW's sleeve kit for G80/G82/G87 M2/M3/M4 RWD and X-Drive offers an advantage over a full coilover kit as you do not lose any features when lowering your car. With KW's renowned quality and racing pedigree, you can trust your modification work. Get the sleek sporty look you have been longing for on your G8X M2/M3/M4 with no more unsightly fender gap."]},"p18":{"full":"H&R Sport Springs for Subaru WRX VB Sedan 2022+","gal":["pdp/p18_0.jpg"],"opts":[],"url":"https://iilumolab.com.au/products/h-r-sport-springs-for-subaru-wrx-vb-sedan-2022","type":"Lowering Springs","sku":"54471","hl":["Best-selling performance street springs","Superb comfort and balance with increased driver confidence","10-20% increase in spring rate over stock","Progressive design for optimal blend of comfort and performance when needed","Front height reduction: 28mm","Rear height reduction: 25mm"],"paras":["H&R Sport Springs are the most preferred choice when it comes to replacing the stock springs of your vehicle for suspension tuning. When you go for H&R, you are sure to maximize your ride comfort and driving confidence as a result of the decreased body roll and lowered center of gravity for improved handling and chassis balance.","The progressive spring rates of H&R Sports are increased by 10-20% over stock, and they're designed to provide superb ride quality and comfort during normal driving conditions, yet they stiffen up for proper chassis composure when the roads get twisty!"]},"p19":{"full":"SKID PLATE OIL COOLER GUARD FOR BMW G8X M2/M3/M4","gal":["pdp/p19_0.jpg","pdp/p19_1.jpg","pdp/p19_2.jpg","pdp/p19_3.jpg","pdp/p19_4.jpg"],"opts":[],"url":"https://iilumolab.com.au/products/skid-plate-oil-cooler-guard-for-bmw-g8x-m2-m3-m4","type":"","sku":"G8X-SP","hl":["2021-2024 BMW M3 G80 G81","2021-2024 BMW M4 G82 G83","2023-2024 BMW M2 G87","1 x Center cooler guard","2 x Side cooler guards","Installation hardware"],"paras":["Due to its impressive power, the G80/G82/G87 M2/M3/M4 is equipped with heavy-duty cooling hardware. This includes a large oil cooler positioned low and horizontally under the car for optimal aerodynamics. However, this placement leaves it susceptible to damage from road debris, which can cause cracks and rapid oil leakage. Even a minor collision or contact with a parking block can damage the car's belly pan, compromising the cooling system and potentially leading to dangerously high engine temperatures. Without proper protection, the oil cooler may suffer catastrophic damage, resulting in a se","Crafted from 5052 aluminum and coated in black, this skid plate is built to provide ample protection for your oil cooler. The design retains OE mounting locations and hardware for straightforward installation without any cutting or modifications to your vehicle. Additionally, this has been designed to preserve the BMW engineers' cooling features, including a snug trim seal that mimics the stock vacuum cooling effect."]},"p20":{"full":"MAGNETIX : Magnetic Paddle Shifters For BMW / Mini / Toyota","gal":["pdp/p20_0.jpg","pdp/p20_1.jpg","pdp/p20_2.jpg","pdp/p20_3.jpg","pdp/p20_4.jpg"],"opts":[],"url":"https://iilumolab.com.au/products/magnetix-magnetic-paddle-shifters-for-bmw-mini-toyota","type":"LED HEADLIGHTS","sku":"MPS-BMW-MIN-TOY","hl":["CNC machined 6061 anodized billet aluminium","Equipped with Neodymium magnets","High quality, high strength 4mm dry carbon fibre paddles","BMW G87 M2","BMW G80 G81 G82 G83 M3 M4","BMW G2X with M Sport Steering Wheel"],"paras":["Engineered and optimised for spirited driving and track application, the shifters provide an audible click and a speedy snapback into ready position for an enhanced driving experience."]},"p21":{"full":"DIXCEL Front Brake Pads for BMW M2 (G87) / M3 (G80) / M4 (G82)","gal":["pdp/p21_0.jpg","pdp/p21_1.jpg","pdp/p21_2.jpg","pdp/p21_3.jpg","pdp/p21_4.jpg"],"opts":[["Daily / Street / Premium",365.0],["Daily / Street / M Type",630.0],["Spirited / Track Day / Z Type",675.0],["Track / Competition / Specom B",885.0],["Spirited / Track Day / ES Type",575.0]],"url":"https://iilumolab.com.au/products/dixcel-front-brake-pads-for-bmw-m2-g87-m3-g80-m4-g82","type":"Brake Pads","sku":"P-1219305","hl":[],"paras":["Upgrade your BMW M car's front braking performance with Dixcel brake pads, engineered in Japan and developed through decades of OEM supply and motorsport experience. Dixcel pads are designed to deliver consistent braking performance, stable pedal feel, and reliable control for daily driving through to more spirited use.","This listing covers the Dixcel brake pad compounds shown for the BMW M2 (G87), M3 (G80), and M4 (G82) platforms. Multiple compound options are available, ranging from street-focused replacements to higher-performance applications. Use the comparison chart on this product page to select the compound best suited to your driving style and vehicle configuration."]},"p22":{"full":"DIXCEL Front Brake Pads for Subaru WRX (GR / GV) / BRZ (ZC6 / ZD8) / Toyota 86 (ZN6) / GR86 (ZN8)","gal":["pdp/p22_0.jpg","pdp/p22_1.jpg","pdp/p22_2.jpg","pdp/p22_3.jpg","pdp/p22_4.jpg"],"opts":[["Daily / Street / EC Type",115.0],["Daily / Street / M Type",230.0],["Spirited / Track Day / ES Type",145.0],["Spirited / Track Day / S Type",200.0],["Spirited / Track Day / Z Type",295.0],["Track / Competition / RA Type",445.0]],"url":"https://iilumolab.com.au/products/dixcel-front-brake-pads-for-subaru-wrx-gr-gv-brz-zc6-zd8-toyota-86-zn6-gr86-zn8","type":"Brake Pads","sku":"EC-361055","hl":[],"paras":["Upgrade your Subaru WRX, BRZ, Toyota 86, or GR86's front braking performance with Dixcel brake pads, engineered in Japan and developed through decades of OEM supply and motorsport experience. Dixcel pads are designed to deliver consistent braking performance, stable pedal feel, and reliable control for daily driving through to more spirited use.","This listing covers the Dixcel brake pad compounds shown for the Subaru WRX (GR / GV), BRZ (ZC6 / ZD8), Toyota 86 (ZN6), and GR86 (ZN8) platforms. Multiple compound options are available, ranging from street-focused replacements to higher-performance applications. Use the comparison chart on this product page to select the compound best suited to your driving style and vehicle configuration."]},"p23":{"full":"DIXCEL Front Brake Rotors for Toyota GR Supra (A90) / BMW Z4 (G29) - 348x36mm","gal":["pdp/p23_0.jpg","pdp/p23_1.jpg","pdp/p23_2.jpg","pdp/p23_3.jpg"],"opts":[["Daily / Street / PD Type",745.0],["Daily / Street / SD Type",890.0],["Spirited / Track Day / FP Type",920.0],["Spirited / Track Day / FS Type",1025.0]],"url":"https://iilumolab.com.au/products/dixcel-front-brake-rotors-for-toyota-gr-supra-a90-bmw-z4-g29-348x36mm","type":"Brake Rotors","sku":"PD1218451S","hl":[],"paras":["Upgrade your Toyota Supra or BMW Z4's front braking performance with Dixcel brake rotors, engineered in Japan and developed through decades of OEM supply and motorsport experience. Dixcel rotors are designed to deliver consistent braking performance, stable pedal feel, and reliable control for daily driving through to more spirited use.","This listing covers the Dixcel brake rotor types shown for the Toyota GR Supra (A90) and BMW Z4 (G29) platforms fitted with 348x36mm front rotors . All rotors for this application are manufactured from high-carbon material for enhanced thermal performance and durability. Multiple rotor types are available, ranging from street-focused replacements to higher-performance applications. Use the product options on this page to select the rotor type best suited to your driving style and vehicle configuration."]},"p24":{"full":"DIXCEL Front Brake Rotors for Honda Civic Type R (FK8/FL5) - 350x32mm","gal":["pdp/p24_0.jpg","pdp/p24_1.jpg","pdp/p24_2.jpg","pdp/p24_3.jpg","pdp/p24_4.jpg"],"opts":[["Daily / Street / PD Type",520.0],["Daily / Street / SD Type",640.0],["Spirited / Track Day / FP Type",690.0],["Spirited / Track Day / FS Type",775.0]],"url":"https://iilumolab.com.au/products/dixcel-front-brake-rotors-for-honda-civic-type-r-fk8-fl5-350x32mm","type":"Brake Rotors","sku":"PD3315137S","hl":["PD Type (Daily / Street): Standard replacement rotor with an anti-rust coating.","SD Type (Daily / Street): Six offset slits for up to 20% more braking power than a plain rotor.","FP Type (Spirited / Track Day): Plain, heat-treated high-carbon rotor (around 20% more carbon) for improved crack resistance.","FS Type (Spirited / Track Day): Slotted, heat-treated high-carbon rotor for stronger initial bite under hard use.","Dixcel Part Number: 3315137","Position: Front"],"paras":["Upgrade your Honda Civic Type R's front braking performance with Dixcel brake rotors, engineered in Japan and developed through decades of OEM supply and motorsport experience. Dixcel rotors are designed to deliver consistent braking performance, stable pedal feel, and reliable control for daily driving through to more spirited use.","This listing covers the Dixcel brake rotor types shown for the Honda Civic Type R FK8 (2017-2021) and FL5 (2022+) platforms fitted with 350x32mm front disc brakes . Both generations are powered by the 2.0L K20C1 turbocharged DOHC VTEC engine. Multiple rotor types are available, ranging from street-focused replacements to higher-performance applications. Use the product options on this page to select the rotor type best suited to your driving style and vehicle configuration."]},"p25":{"full":"DIXCEL Rear Brake Pads for Nissan GT-R (R35)","gal":["pdp/p25_0.jpg","pdp/p25_1.jpg","pdp/p25_2.jpg"],"opts":[["Daily / Street / M Type",305.0],["Spirited / Track Day / Z Type",335.0]],"url":"https://iilumolab.com.au/products/dixcel-rear-brake-pads-for-nissan-gt-r-r35","type":"Brake Pads","sku":"M-3250001","hl":[],"paras":["Upgrade your Nissan GT-R's rear braking performance with Dixcel brake pads, engineered in Japan and developed through decades of OEM supply and motorsport experience. Dixcel pads are designed to deliver consistent braking performance, stable pedal feel, and reliable control for daily driving through to more spirited use.","This listing covers the Dixcel brake pad compounds shown for the Nissan GT-R (R35) platform. Multiple compound options are available, ranging from street-focused replacements to higher-performance applications. Use the comparison chart on this product page to select the compound best suited to your driving style and vehicle configuration."]},"p26":{"full":"DIXCEL Front Brake Pads for Mercedes-AMG A45S (W177)","gal":["pdp/p26_0.jpg","pdp/p26_1.jpg","pdp/p26_2.jpg","pdp/p26_3.jpg"],"opts":[["Daily / Street / Premium",275.0],["Daily / Street / M Type",385.0],["Spirited / Track Day / Z Type",445.0]],"url":"https://iilumolab.com.au/products/dixcel-front-brake-pads-for-mercedes-amg-a45s-w177","type":"Brake Pads","sku":"P-1112203","hl":[],"paras":["Upgrade your Mercedes-AMG A45S's front braking performance with Dixcel brake pads, engineered in Japan and developed through decades of OEM supply and motorsport experience. Dixcel pads are designed to deliver consistent braking performance, stable pedal feel, and reliable control for daily driving through to more spirited use.","This listing covers the Dixcel brake pad compounds shown for the Mercedes-AMG A45S (W177) platform. Multiple compound options are available, ranging from street-focused replacements to higher-performance applications. Use the comparison chart on this product page to select the compound best suited to your driving style and vehicle configuration."]},"p27":{"full":"DIXCEL Front Brake Pads for VW Golf GTI (Mk7 / Mk8) / Golf R (Mk7) / T-Roc R (A1) / Audi S3 (8V)","gal":["pdp/p27_0.jpg","pdp/p27_1.jpg","pdp/p27_2.jpg","pdp/p27_3.jpg","pdp/p27_4.jpg"],"opts":[["Daily / Street / Premium",175.0],["Daily / Street / M Type",335.0],["Spirited / Track Day / ES Type",245.0],["Spirited / Track Day / Z Type",385.0]],"url":"https://iilumolab.com.au/products/dixcel-front-brake-pads-for-vw-golf-gti-mk7-mk8-golf-r-mk7-t-roc-r-a1-audi-s3-8v","type":"Brake Pads","sku":"P-1314738","hl":[],"paras":["Upgrade your VW Golf, T-Roc R, or Audi S3's front braking performance with Dixcel brake pads, engineered in Japan and developed through decades of OEM supply and motorsport experience. Dixcel pads are designed to deliver consistent braking performance, stable pedal feel, and reliable control for daily driving through to more spirited use.","This listing covers the Dixcel brake pad compounds shown for the VW Golf GTI (Mk7 / Mk8), Golf R (Mk7), T-Roc R (A1), and Audi S3 (8V) platforms. Multiple compound options are available, ranging from street-focused replacements to higher-performance applications. Use the comparison chart on this product page to select the compound best suited to your driving style and vehicle configuration."]},"p28":{"full":"DIXCEL Rear Brake Pads for VW Golf GTI / R (Mk8) / Audi S3 (8Y)","gal":["pdp/p28_0.jpg","pdp/p28_1.jpg","pdp/p28_2.jpg","pdp/p28_3.jpg"],"opts":[["Daily / Street / Premium",130.0],["Daily / Street / M Type",275.0],["Spirited / Track Day / Z Type",350.0],["Spirited / Track Day / ES Type",230.0]],"url":"https://iilumolab.com.au/products/dixcel-rear-brake-pads-for-vw-golf-gti-r-mk8-audi-s3-8y","type":"Brake Pads","sku":"P-1356206","hl":[],"paras":["Upgrade your VW Golf GTI, Golf R, or Audi S3's rear braking performance with Dixcel brake pads, engineered in Japan and developed through decades of OEM supply and motorsport experience. Dixcel pads are designed to deliver consistent braking performance, stable pedal feel, and reliable control for daily driving through to more spirited use.","This listing covers the Dixcel brake pad compounds shown for the VW Golf GTI (Mk8), Golf R (Mk8), and Audi S3 (8Y) platforms. Multiple compound options are available, ranging from street-focused replacements to higher-performance applications. Use the comparison chart on this product page to select the compound best suited to your driving style and vehicle configuration."]},"p29":{"full":"DIXCEL Front Brake Pads for Subaru WRX STI 2018+ 6-Piston (VAB)","gal":["pdp/p29_0.jpg","pdp/p29_1.jpg","pdp/p29_2.jpg","pdp/p29_3.jpg","pdp/p29_4.jpg"],"opts":[["Daily / Street / EC Type",290.0],["Daily / Street / M Type",385.0],["Spirited / Track Day / ES Type",375.0],["Spirited / Track Day / S Type",295.0],["Spirited / Track Day / Z Type",460.0],["Circuit / Race / RA Type",660.0]],"url":"https://iilumolab.com.au/products/dixcel-front-brake-pads-for-subaru-wrx-sti-2018-6-piston-vab","type":"Brake Pads","sku":"EC-3611591","hl":[],"paras":["Upgrade your Subaru WRX STI's front braking performance with Dixcel brake pads, engineered in Japan and developed through decades of OEM supply and motorsport experience. Dixcel pads are designed to deliver consistent braking performance, stable pedal feel, and reliable control for daily driving through to more spirited use.","This listing covers the Dixcel brake pad compounds shown for the Subaru WRX STI (VAB) 2018+ models equipped with 6-piston front calipers. Multiple compound options are available, ranging from street-focused replacements to higher-performance applications. Use the comparison chart on this product page to select the compound best suited to your driving style and vehicle configuration."]},"p30":{"full":"AMBIENCE+ : RGB FLOW AMBIENT LIGHTING KIT","gal":["pdp/p30_0.jpg","pdp/p30_1.jpg","pdp/p30_2.jpg","pdp/p30_3.jpg","pdp/p30_4.jpg"],"opts":[],"url":"https://iilumolab.com.au/products/ambience-rgb-flow-ambient-lighting-kit","type":"LED BULBS","sku":"RGB-AMB-P-KIT","hl":["High clarity flexible acrylic ambient strips for superior bright uniform light","Acrylic ambient strips can be cut to size","Expandable system","Designed to run via bluetooth modules to eliminate messy wiring","1 Year Warranty","1 x Master module"],"paras":["Our universal DIY kit can be installed into any vehicle. You have complete control on where each component is installed. Use the whole kit, part of it, or expand it - Get creative because it's totally up to you!","Just like the original AMBIENCE kit, we've eliminated all the messy wiring so each module can be powered independently on its own making installation quicker with less hassles and headaches."]},"p31":{"full":"T10 EXTREME OUTPUT 360° LED BULB","gal":["pdp/p31_0.jpg","pdp/p31_1.jpg","pdp/p31_2.jpg","pdp/p31_3.jpg"],"opts":[["6000K (Cool white)",18.0],["5000K (Pure white)",18.0]],"url":"https://iilumolab.com.au/products/t10-extreme-output-360-led-bulb","type":"LED BULBS","sku":"T10-EO-360-6K","hl":["Input Range: 9-30V","Lumen Rating: 180LM","LED Chips: 1 x 3030, 24 x 3014","Body: 6063 Aviation aluminium","Dimensions: 11mm x 30.5mm","CNC machined aluminium body for excellent thermal capabilities"],"paras":["360° of evenly spread extremely bright light to fill the darkness and beyond.","This stylish premium LED bulb is perfect for applications where housings can limit the amount of light being projected. Enjoy consistent light output around and inside the vehicle."]}};


  const priceOf = id => { if (deals[id] != null) return deals[id]; const o = PDP[id] && PDP[id].opts[buildOpt[id]]; return o ? o[1] : ALL[id].price; };
  const optName = id => { const o = PDP[id] && PDP[id].opts[buildOpt[id]]; return o ? o[0] : ''; };
  const pdpEl = $('#pdp');
  let pdpId = null, pdpImg = 0, pdpOpt = null;
  const pdpShow = n => {
    const imgsP = $$('#pdpMain img'); if (!imgsP.length) return;
    pdpImg = (n + imgsP.length) % imgsP.length;
    imgsP.forEach((im, i) => im.classList.toggle('is-on', i === pdpImg));
    $$('#pdpThumbs button').forEach((b, i) => b.classList.toggle('is-on', i === pdpImg));
    $('#pdpCount').textContent = `${pdpImg + 1} / ${imgsP.length}`;
  };
  const pdpPaint = () => {
    const p = ALL[pdpId], d = PDP[pdpId], o = d && d.opts[pdpOpt];
    const pNow = o ? o[1] : p.price, sale = p.compare > p.price && !p.from && pNow === p.price; // Shopify "compare at" price: old price struck out + what they save
    $('#pdpPrice').innerHTML = (p.from ? '<small>from</small>' : '') + (sale ? `<s>${money(p.compare)}</s>` : '') + money(pNow) + (sale ? `<span class="pdp__save">Save ${money(Math.round((p.compare - p.price) * 100) / 100)}</span>` : '');
    $$('#pdpOpts .pdp__row').forEach((b, i) => b.classList.toggle('is-on', i === pdpOpt));
    const on = build.includes(pdpId);
    $('#pdpAdd').classList.toggle('is-in', on);
    $('#pdpAdd').textContent = on ? (buildOpt[pdpId] !== pdpOpt && d && d.opts.length ? 'Update option in build' : 'Added to build ✓') : addLabel(pdpId);
  };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // You may also like: parts that fit the same car (theirs, or this part's), same category first, then the rest
  const renderAlso = id => {
    const p = ALL[id], car = vehicle && (p.fits === '*' || p.fits.includes(vehicle.id)) ? vehicle.id : p.fits !== '*' ? p.fits[0] : null;
    if (!CAT) loadCatalog().then(() => { if (pdpId === id) renderAlso(id); });
    const list = (CAT || []).filter(x => x.id !== id && stockOf(x.id) !== 'out' && (car ? fitsCar(x, car) : x.fits === '*'))
      .sort((a, b) => (b.cat === p.cat) - (a.cat === p.cat) || (b.fits !== '*') - (a.fits !== '*') || SORTS.featured(a, b)).slice(0, 4);
    $('#pdpAlso').innerHTML = list.map(x => { const on = build.includes(x.id); return `<div class="also__item" data-pdp="${x.id}" tabindex="0">
      <img src="${src(x.img, 240)}" alt=""><span class="also__txt"><small>${esc(x.brand)}</small>${esc(x.title)}<b>${money(x.price)}</b></span>
      <button type="button" class="add${on ? ' is-in' : ''}" data-add="${x.id}"${!on && stockOf(x.id) === 'out' ? ' disabled' : ''}>${on ? 'Added ✓' : addLabel(x.id)}</button></div>`; }).join('');
    $('#pdpAlsoWrap').hidden = !list.length || !!p.from;
  };
  const openPdpNow = (id, asPage) => {
    const p = ALL[id], d = PDP[id] || {};
    pdpId = id; renderAlso(id);
    // at most 5 photos, and never a photo on the hide list (other dealers' or detailers' shots); the next clean photo moves up
    let gal = (PHOTO_SWAP[p.h] ? PHOTO_SWAP[p.h].map(src) : (d.gal || [p.img])).filter(u => ZERO_OFFSET.test(p.brand) || !hiddenImg(u)).slice(0, 5); if (!gal.length) gal = [p.img];
    const title = d.full || p.title;
    const fitIds = p.fits === '*' ? [] : p.fits;
    const fitsMine = vehicle && (p.fits === '*' || p.fits.includes(vehicle.id));
    $('#pdpCrumb').textContent = `${p.from ? 'Installs' : 'Parts'} / ${p.cat} / ${title}`;
    const full = $('#pdpFull'); full.hidden = !!asPage; full.href = '#/product/' + encodeURIComponent(id);
    $('#pdpLink').hidden = !!asPage;
    $('#pdpMain').innerHTML = gal.map((g, i) => `<img src="${src(g, 1400)}" alt="${esc(p.brand + ' ' + p.title)}, photo ${i + 1}"${g.startsWith('s-') ? ' class="cover"' : ''}>`).join('');
    $('#pdpThumbs').style.setProperty('--n', gal.length);
    $('#pdpThumbs').innerHTML = gal.length > 1 ? gal.map((g, i) => `<button aria-label="Photo ${i + 1}"><img src="${src(g, 240)}" alt=""></button>`).join('') : '';
    $('#pdpPrev').hidden = $('#pdpNext').hidden = $('#pdpCount').hidden = gal.length < 2;
    $('#pdpBadge').textContent = p.tag || p.cat;
    $('#pdpSpecial').hidden = p.from || stockOf(id) !== 'special';
    $('#soSteps').hidden = true; $('#soMore').setAttribute('aria-expanded', 'false'); $('#soMore').firstChild.textContent = 'Learn more ';
    if (MASCOT) { $('#soMascot').hidden = false; $('#soMascot').innerHTML = `<img src="${MASCOT}" alt="iilumo mascot">`; }
    $('#pdpStock').outerHTML = p.from ? '<span class="stock" id="pdpStock" hidden></span>' : stockBadge(id).replace('<span class="stock', '<span id="pdpStock" class="stock');
    $('#pdpTitle').textContent = title;
    { // brand opens the brand's page; the kind of part opens every part of that kind, any brand
      const kind = d.type || p.pt || p.cat, kindKey = (d.type || p.pt || '').toLowerCase();
      const kindHref = kindKey ? '#/parts?type=' + encodeURIComponent(kindKey) : '#/parts?cat=' + encodeURIComponent(p.cat);
      $('#pdpSub').innerHTML = [p.brand ? `<a class="pdp__sublink" href="#/brands/${brandSlug(brandName(p.brand))}">${esc(p.brand)}</a>` : '',
        kind ? `<a class="pdp__sublink" href="${kindHref}">${esc(kind)}</a>` : ''].filter(Boolean).join(' · ');
    }
    // fitment card
    const fit = $('#pdpFit');
    fit.className = 'pdp__fit' + (vehicle && fitsMine ? ' is-yes' : '');
    fit.textContent = vehicle && fitsMine ? `✓ Fits your ${vName(vehicle.id, vehicle.year)}` : vehicle ? `Not listed for your ${VEHICLES[vehicle.id][1]}, call us to check` : p.sub || fitsLabel(p);
    // options card
    const opts = d.opts || [];
    $('#pdpOpts').hidden = !opts.length;
    $('#pdpOpts').innerHTML = opts.map(([t, pr]) => `<button class="pdp__row" type="button">${esc(t)}<b>${money(pr)}</b></button>`).join('');
    const match = opts.findIndex(o => o[1] === p.price);
    pdpOpt = buildOpt[id] ?? (opts.length ? (match < 0 ? 0 : match) : null);
    $('#pdpPerks').innerHTML = [p.from ? 'Done by our own team' : `Genuine ${esc(p.brand)} part`, 'Fitted in-house at the lab', 'Melbourne workshop, 6 days', 'Talk to a human'].map(t => `<li>${t}</li>`).join('');
    // specs
    const specs = [['Brand', p.brand], ['Product type', d.type || p.cat], ['SKU', d.sku || (p.sku || '').split(' ').filter(Boolean).join(', ')], ['Fits', p.fits === '*' ? 'All vehicles' : fitIds.map(v => VEHICLES[v][0] + ' ' + VEHICLES[v][1]).join(', ')], ['Options', opts.length ? opts.map(o => o[0]).join(', ') : ''], ['Install', 'Available at our Keysborough lab']].filter(r => r[1]);
    $('#pdpSpecs').innerHTML = '<h4>Specifications</h4>' + specs.map(([k, v]) => `<div class="pdp__spec"><span>${k}</span><span>${esc(v)}</span></div>`).join('');
    // left column body
    const paras = d.paras && d.paras.length ? d.paras : [`${p.sub ? p.sub + '. ' : ''}Done in-house by the iilumolab team in Keysborough. Tell us your car and we'll quote it, book a time and have it done properly.`];
    const tags = [p.cat, p.brand, ...(p.fits === '*' ? ['Universal fit'] : fitIds.map(modelName)), 'Fitted in-house'];
    $('#pdpBody').innerHTML =
      (d.secs && d.secs.length
        ? d.secs.map(x => {
            const ps = x.paras.map(t => `<p>${esc(t).replace(/\n/g, '<br>')}</p>`).join(''), li = x.items.length ? `<ul>${x.items.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '';
            if (!x.h) return ps + li;
            const k = x.h === 'Good to know' ? 'note' : x.h === "What's included" ? 'box' : x.h === 'Warranty' ? 'warranty' : x.h === 'Compatibility' ? 'fits' : 'list';
            return `<section class="pdp__sec pdp__sec--${k}"><h4>${esc(x.h)}</h4>${ps}${li}</section>`;
          }).join('')
        : paras.map(t => `<p>${esc(t).replace(/\n/g, '<br>')}</p>`).join('') +
          (d.hl && d.hl.length ? `<h4>Features</h4><ul>${d.hl.map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : '')) +
      `<h4>Fitted at the lab</h4><p>Book it in at <b>22 Atlantic Drive, Keysborough VIC 3173</b>. Monday to Friday 9am to 5pm, Saturday 10am to 2pm. Or call or text <a href="tel:0483939304"><b>our team</b></a>.</p>` +
      `<div class="pdp__tags">${[...new Set(tags)].map(t => `<span>${esc(t)}</span>`).join('')}</div>`;
    const hls = INST_HLS[p.h || (d.url || '').split('/products/')[1]], man = MANUALS[id], vids = hls ? [] : (d.yt || []).slice(0, 3);
    const video = (hls ? `<div class="inst__video"><video controls playsinline preload="none" poster="${src(hls + '-poster.jpg', 1280)}" data-hls="${window.cx.assets}cx-${hls}.m3u8" title="${esc(title)} install video"></video></div>` : '') + vids.map(v => `<div class="inst__video"><iframe src="https://www.youtube-nocookie.com/embed/${v}?rel=0" title="${esc(title)} video" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`).join('');
    $('#pdpInst').innerHTML = video + (man ? `
      <div class="inst inst--pdf">
        <div class="inst__icon"><svg viewBox="0 0 24 24"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/></svg></div>
        <div class="inst__copy"><b>Installation guide</b><span>PDF · ${esc(p.brand)} · ${esc(title)}</span></div>
        <a class="btn btn--amber" href="${man}" data-manual download>Download</a>
      </div>
      <p class="inst__note">Rather we fit it? <button type="button" class="link" data-book-this>Book the install</button></p>` : `
      <div class="inst inst--ask">
        <div class="inst__icon"><svg viewBox="0 0 24 24"><path d="M4 6h16v12H4z"/><path d="m4 7 8 6 8-6"/></svg></div>
        <div class="inst__copy">${(vids.length || hls) ? '<b>Got more questions?</b><span>Leave your email and our team will get back to you about this part.</span>' : "<b>Get the install guide</b><span>We'll email you instructions for this part, matched to your car.</span>"}</div>
        <form class="inst__form" novalidate${(vids.length || hls) ? ' data-ask' : ''}>
          <input type="email" required placeholder="Your email" aria-label="${(vids.length || hls) ? 'Email for your question' : 'Email for install guide'}" autocomplete="email">
          <button class="btn btn--black" type="submit">${(vids.length || hls) ? 'Ask the team' : 'Send me the guide'}</button>
        </form>
        <p class="inst__fine">You'll also join the iilumolab list for new releases and offers. Unsubscribe anytime.</p>
      </div>`);
    { const hv = $('#pdpInst video[data-hls]'); if (hv) playHls(hv); }
    const revs = REVIEWS[id] || [];
    const avg = revs.length ? revs.reduce((t, r) => t + r.rating, 0) / revs.length : 0;
    const stars = n => '★★★★★'.slice(0, Math.round(n)) + '<i>' + '★★★★★'.slice(Math.round(n)) + '</i>';
    const revForm = `<button type="button" class="btn btn--black" data-rev-open>Write a review</button>
        <form class="rev__form" hidden>
          <div class="rev__rate" role="radiogroup" aria-label="Rating">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-rate="${n}" aria-label="${n} stars">★</button>`).join('')}</div>
          <input required placeholder="Your name" aria-label="Your name">
          <textarea required rows="3" placeholder="How did it go?" aria-label="Your review"></textarea>
          <button class="btn btn--amber" type="submit">Post review</button>
        </form>`;
    $('#pdpRev').innerHTML = revs.length ? `
      <div class="rev rev--has">
        <div class="rev__sum"><span class="rev__stars">${stars(avg)}</span><b>${avg.toFixed(1)}</b><span>${revs.length} review${revs.length > 1 ? 's' : ''}</span></div>
        <ul class="rev__list">${revs.map(r => `<li><div class="rev__top"><b>${esc(r.name)}</b><span class="rev__stars">${stars(r.rating)}</span></div><p>${esc(r.text)}</p><small>${esc(r.date || '')}${r.source ? ' · via ' + esc(r.source) : ''}</small></li>`).join('')}</ul>
        ${revForm}
      </div>` : `
      <div class="rev">
        <div class="rev__stars" aria-hidden="true"><i>★★★★★</i></div>
        <b>No reviews yet</b>
        <span>Be the first to write a review for this part.</span>
        ${revForm}
      </div>`;
    setTab('desc');
    pdpShow(0); pdpPaint();
    if (asPage) { setTab('desc'); pdpShow(0); return; }
    clearTimeout(pdpEl._t); pdpEl.hidden = false; document.body.classList.add('locked'); setTab('desc');
    void pdpEl.offsetWidth; requestAnimationFrame(() => pdpEl.classList.add('open'));
    $('#pdpScroll').scrollTop = 0;
    setTimeout(() => $('#pdpClose').focus({ preventScroll: true }), 300);
  };
  function setTab(t) {
    const tabs = $$('.pdp__tabs [data-tab]');
    tabs.forEach(b => { const on = b.dataset.tab === t; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on); });
    $$('.pdp__pane').forEach(p => { p.hidden = p.dataset.pane !== t; });
    const on = tabs.find(b => b.dataset.tab === t), th = $('.pdp__tabthumb');
    if (on && on.offsetWidth) { th.style.width = on.offsetWidth + 'px'; th.style.transform = `translateX(${on.offsetLeft - th.offsetLeft}px)`; }
  }
  $('.pdp__tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab); });
  // on the card itself: it moves between the pop-up and the full product page, and its forms must work in both
  $('.pdp__card').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target;
    if (f.classList.contains('inst__form')) {
      const em = f.querySelector('input');
      if (!/^\S+@\S+\.\S+$/.test(em.value)) { em.focus(); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); return; }
      // the team gets the request by email and replies with the guide; the address joins the list, as the note under the form says
      const ask = f.hasAttribute('data-ask');
      sendNote([ask ? 'Question about a part' : 'Install guide request', partLine(pdpId), vehicle && 'Vehicle: ' + vName(vehicle.id, vehicle.year), (ask ? 'Reply to: ' : 'Send the guide to: ') + em.value], em.value).catch(() => {});
      fetch(ROOT + 'contact', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ form_type: 'customer', utf8: '✓', 'contact[email]': em.value, 'contact[tags]': 'install-guide, newsletter' }) }).catch(() => {});
      f.closest('.inst').innerHTML = `<div class="inst__icon inst__icon--ok"><svg viewBox="0 0 24 24"><path d="m5 12 4.5 4.5L19 7"/></svg></div><div class="inst__copy"><b>${ask ? 'Sent' : 'Request sent'}</b><span>${ask ? `The team will email you back at ${esc(em.value)} about ${esc(ALL[pdpId].title)}.` : `The team will email the guide for ${esc(ALL[pdpId].title)} to ${esc(em.value)}.`}</span></div>`;
      toast(ask ? 'Sent. The team will email you back.' : 'Request sent. The team will email your guide.');
    }
    if (f.classList.contains('rev__form')) {
      const stars = $$('[data-rate].is-on', f).length, who = f.querySelector('input').value.trim(), words = f.querySelector('textarea').value.trim();
      if (!stars || !who || !words) { f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); return; }
      sendNote(['Product review', partLine(pdpId), `Rating: ${stars} out of 5`, 'From: ' + who, '', words], '', who).catch(() => {});
      f.closest('.rev').innerHTML = '<b>Thanks for the review</b><span>It has gone to the iilumolab team.</span>';
    }
  });
  $('.pdp__card').addEventListener('click', e => {
    if (e.target.closest('[data-book-this]')) $('#pdpBook').click();
    if (e.target.closest('[data-rev-open]')) { const b = e.target.closest('[data-rev-open]'); b.hidden = true; b.nextElementSibling.hidden = false; b.nextElementSibling.querySelector('input').focus(); }
    if (e.target.closest('[data-manual]')) { e.preventDefault(); toast('In the live store this opens the PDF from Shopify.'); }
    const r = e.target.closest('[data-rate]');
    if (r) $$('[data-rate]', r.parentElement).forEach(x => x.classList.toggle('is-on', +x.dataset.rate <= +r.dataset.rate));
  });
  $('#soMore').addEventListener('click', () => {
    const open = $('#soSteps').hidden;
    $('#soSteps').hidden = !open; $('#soMore').setAttribute('aria-expanded', open);
    $('#soMore').firstChild.textContent = open ? 'Show less ' : 'Learn more ';
  });
  // Shopify: details, photos, options and price come live from the store (/products/<handle>.js)
  // Copy link (chain icon, top left of the pop-up): the product's own address, so it opens straight on this product
  $('#pdpLink').addEventListener('click', async e => {
    const b = e.currentTarget, url = location.origin + location.pathname + $('#pdpFull').getAttribute('href');
    try { await navigator.clipboard.writeText(url); }
    catch (err) { const t = document.createElement('textarea'); t.value = url; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
    b.classList.add('is-ok'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('is-ok'), 1600);
    toast('Link copied');
  });
  // Product descriptions keep their own subheadings (11 Dec 2026, iilumo's request): Note, Features, Compatibility, Warranty,
  // What's included... each becomes its own titled block instead of one long "Highlights" list.
  const SEC_NAME = [[/^notes?$|^important|^please note|^good to know/i, 'Good to know'], [/^features?$|^key features|^highlights?$/i, 'Features'],
    [/^compatib|^fitment|^fits|^suits|^vehicle/i, 'Compatibility'], [/^warrant/i, 'Warranty'], [/^includ|^what'?s included|^in the box|^package|^contents/i, "What's included"],
    [/^spec/i, 'Specifications'], [/^install/i, 'Installation']];
  const secName = t => { t = t.replace(/[:\s]+$/, '').trim(); const m = SEC_NAME.find(([rx]) => rx.test(t)); return m ? m[1] : t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t; };
  const descSections = box => {
    const isHead = el => /^H[1-6]$/.test(el.tagName) || (/^(P|DIV)$/.test(el.tagName) && (() => { const t = el.textContent.trim(); return t.length > 1 && t.length <= 32 && !/[.!?]$/.test(t) && (/:$/.test(t) || t === t.toUpperCase() && /[A-Z]/.test(t) || (el.querySelector('strong,b') && el.querySelector('strong,b').textContent.trim() === t.replace(/:$/, '').trim())); })());
    const out = [{ h: '', paras: [], items: [] }];
    [...box.querySelectorAll('h1,h2,h3,h4,h5,h6,p,div,li')].forEach(el => {
      if (el.closest('li') && el.tagName !== 'LI') return;                                   // text inside a bullet
      if (el.tagName === 'DIV' && el.querySelector('h1,h2,h3,h4,h5,h6,p,div,li,ul,ol')) return; // a wrapper, its children speak
      const t = el.textContent.replace(/[ \t]*\n[ \t]*/g, '\n').trim(); if (!t) return;
      if (isHead(el)) { if (t.length > 45) return; out.push({ h: secName(t), paras: [], items: [] }); return; } // a long heading is the product name again
      const cur = out[out.length - 1];
      if (el.tagName === 'LI') cur.items.push(t); else cur.paras.push(t);
    });
    const secs = out.filter(x => x.paras.length || x.items.length);
    return secs.some(x => x.h) ? secs : [];  // no subheadings in this description: keep the old layout
  };
  const ensureDetail = async id => {
    const p = ALL[id]; if (!p) return;
    const h = p.h || (PDP[id] && PDP[id].url ? PDP[id].url.split('/products/')[1] : null);
    if (!h || (PDP[id] && PDP[id].live)) return;
    try {
      const d = await fetch(ROOT + 'products/' + h + '.js').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
      const box = document.createElement('div'); box.innerHTML = d.description || '';
      // YouTube videos on the product (embedded or linked) go in the Instructions tab
      const yt = [...new Set([...box.querySelectorAll('iframe[src], a[href]')].map(x => {
        const m = (x.getAttribute('src') || x.getAttribute('href') || '').match(/(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/);
        return m ? m[1] : null;
      }).filter(Boolean))];
      box.querySelectorAll('br').forEach(b => b.replaceWith('\n')); // "Front Bumper: …<br>Front Lip: …" stays on two lines
      const paras = [...box.querySelectorAll('p')].map(x => x.textContent.replace(/[ \t]*\n[ \t]*/g, '\n').trim()).filter(Boolean);
      const hl = [...box.querySelectorAll('li')].map(x => x.textContent.trim()).filter(Boolean).slice(0, 12);
      const secs = descSections(box);
      const old = PDP[id] || {}, multi = d.variants.length > 1;
      PDP[id] = { ...old, live: true, full: d.title, gal: d.images.map(u => u + (u.includes('?') ? '&' : '?') + 'width=1000'),
        opts: multi ? d.variants.map(v => [v.title, v.price / 100]) : [], vids: d.variants.map(v => v.id), avail: d.variants.map(v => v.available),
        first: Math.max(0, d.variants.findIndex(v => v.available)), type: /mirror folding|folding module/i.test(d.title) ? 'Accessories' : (d.type || old.type), sku: [...new Set(d.variants.flatMap(v => (v.sku || '').split(/[,\s]+/)).filter(Boolean))].join(', ') || old.sku || p.sku, yt,
        paras: paras.length ? paras : (old.paras || [box.textContent.trim()].filter(Boolean)), hl: hl.length ? hl : (old.hl || []), secs: secs.length ? secs : (old.secs || null), url: ROOT + 'products/' + h };
      p.h = h; p.price = d.price / 100; p.compare = d.compare_at_price > d.price ? d.compare_at_price / 100 : 0;
      if ((d.tags || []).some(t => /^special order$/i.test(t))) SPECIAL.add(id);
      setStock(id, d.available, d.available ? await liveStock(p) : null);
    } catch (e) {}
  };
  // On a full product page the product's card is the page itself, so another product opens as its own full page
  // (a pop-up there would only show the blurred backdrop). A pop-up still closing never hides the next one.
  const openPdp = async id => {
    if (current === 'product') { location.hash = '#/product/' + encodeURIComponent(id); return; }
    clearTimeout(pdpEl._t); await ensureDetail(id); clearTimeout(pdpEl._t); openPdpNow(id);
  };
  const closePdp = () => { if (!pdpEl.classList.contains('open')) return; pdpEl.classList.remove('open'); clearTimeout(pdpEl._t); pdpEl._t = setTimeout(() => { pdpEl.hidden = true; }, reduce ? 0 : 420); if (menu.classList.contains('is-open') || !$('#modal').hidden) return; document.body.classList.remove('locked'); };
  $('#pdpClose').addEventListener('click', closePdp);
  pdpEl.addEventListener('click', e => { if (e.target === pdpEl) closePdp(); });
  $('#pdpPrev').addEventListener('click', () => pdpShow(pdpImg - 1));
  $('#pdpNext').addEventListener('click', () => pdpShow(pdpImg + 1));
  $('#pdpThumbs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pdpShow($$('#pdpThumbs button').indexOf(b)); });
  $('#pdpOpts').addEventListener('click', e => { const b = e.target.closest('.pdp__row'); if (b) { pdpOpt = $$('#pdpOpts .pdp__row').indexOf(b); pdpPaint(); } });
  addEventListener('keydown', e => { if (pdpEl.hidden) return; if (e.key === 'ArrowLeft') pdpShow(pdpImg - 1); if (e.key === 'ArrowRight') pdpShow(pdpImg + 1); });
  let tx = 0;
  $('#pdpMain').addEventListener('touchstart', e => tx = e.touches[0].clientX, { passive: true });
  $('#pdpMain').addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 40) pdpShow(pdpImg + (dx < 0 ? 1 : -1)); });
  $('#pdpAdd').addEventListener('click', () => {
    const optChanged = build.includes(pdpId) && buildOpt[pdpId] !== pdpOpt && PDP[pdpId] && PDP[pdpId].opts.length;
    if (pdpOpt != null) buildOpt[pdpId] = pdpOpt;
    if (!build.includes(pdpId)) { build.push(pdpId); toast(`${ALL[pdpId].title} added to your build`); }
    else if (optChanged) toast('Option updated in your build');
    else { build = build.filter(x => x !== pdpId); delete buildOpt[pdpId]; }
    renderBuild(true); pdpPaint();
  });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-add],[data-remove],.card__more')) return;
    const t = e.target.closest('[data-pdp]');
    if (t && !(t.closest('.rail__track') && t.closest('.rail__track').dataset.dragged)) openPdp(t.dataset.pdp);
  });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.card[data-pdp]')) { e.preventDefault(); openPdp(e.target.dataset.pdp); } });

  /* ---------- Build (cart) ---------- */
  const buildEl = $('#build');
  // the count bubble pops on the GPU (no class swap, no forced layout)
  const popCount = () => { if (!reduce) $('#buildCount').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)', offset: .5 }, { transform: 'scale(1)' }], { duration: 400, easing: 'cubic-bezier(.2,.7,.1,1)' }); };
  const renderBuild = (pop) => {
    deals = Object.fromEntries(Object.entries(deals).filter(([id]) => build.includes(id)));
    store.set('build', build); store.set('buildOpt', buildOpt); store.set('deals', deals);
    store.set('buildMeta', Object.fromEntries(build.filter(id => ALL[id] && ALL[id].remote).map(id => [id, ALL[id]])));
    const appearing = buildEl.hidden && build.length > 0;
    const emptying = !buildEl.hidden && !build.length;
    if (emptying && !reduce) {
      // outro: the bar folds back into a black circle, then drops away
      buildEl.classList.remove('is-open'); buildEl.style.pointerEvents = 'none';
      clearTimeout(buildEl._t);
      const parts = [...$('.build__bar').children];
      parts.forEach(el => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-out', fill: 'forwards' }));
      buildEl.classList.add('is-growing');
      const cl = barClip(), C = cl.cap, FULL = cl.full;
      buildEl.animate([
        // hold while the contents fade, fold smoothly (ease in + out) into a tall capsule, then drop away
        { clipPath: FULL, webkitClipPath: FULL, transform: 'translateY(0) scale(1)', opacity: 1, offset: 0 },
        { clipPath: FULL, webkitClipPath: FULL, transform: 'translateY(0) scale(1)', opacity: 1, offset: .18, easing: 'cubic-bezier(.65,0,.3,1)' },
        { clipPath: C, webkitClipPath: C, transform: 'translateY(0) scale(1)', opacity: 1, offset: .72, easing: 'cubic-bezier(.5,0,.75,0)' },
        { clipPath: C, webkitClipPath: C, transform: 'translateY(30px) scale(.8)', opacity: 0, offset: 1 }
      ], { duration: 900, easing: 'linear', fill: 'forwards' }).onfinish = function () {
        if (!build.length) buildEl.hidden = true;
        buildEl.style.pointerEvents = ''; buildEl.classList.remove('is-growing'); this.cancel();
        parts.forEach(el => el.getAnimations().forEach(a => a.cancel()));
      };
    } else {
      buildEl.hidden = !build.length;
    }
    // the bar rises in once, only when it first appears (the add-to-build orb does its own reveal)
    if (appearing && !buildEl._fromOrb && !reduce) buildEl.animate([{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, easing: 'cubic-bezier(.16,1,.3,1)' });
    if (!build.length) buildEl.classList.remove('is-open');
    $('#buildCount').textContent = build.length;
    const tcN = document.getElementById('topCartN'); if (tcN) { tcN.textContent = build.length; tcN.hidden = !build.length; } // the cart button, top right of the header
    if (pop) popCount();
    const total = build.reduce((s, id) => s + priceOf(id), 0);
    const quote = build.some(id => ALL[id].price == null);
    $('#buildTotal').textContent = !total && quote ? 'Quote' : (build.some(id => ALL[id].from) || quote ? 'from ' : '') + money(total);
    $('#buildList').innerHTML = build.map(id => { const p = ALL[id]; return `<li><img src="${src(p.img, 240)}" alt=""><span>${p.brand} ${p.title}${optName(id) ? `<small style="display:block;color:var(--grey)">${optName(id)}</small>` : ''}</span><b>${money(priceOf(id))}</b><button data-remove="${id}" aria-label="Remove">&times;</button></li>`; }).join('');
    $$('[data-add]').forEach(b => { const on = build.includes(b.dataset.add); b.classList.toggle('is-in', on); b.textContent = on ? 'Added ✓' : addLabel(b.dataset.add); });
    renderCartPage(); renderDrawer();
  };
  // Cart page (/cart, sections/cx-cart): My build opened up as a page, with the bar's own list, total and buttons.
  // No build: the Shopify cart's lines stay as the page printed them, or the empty message shows.
  function renderCartPage() {
    const el = document.getElementById('cartPage'); if (!el) return;
    if (build.length) el.dataset.had = 1;
    el.dataset.mode = build.length ? 'build' : el.dataset.had ? 'empty' : el.dataset.rest; // emptied on this page: the empty message, not an older Shopify cart
    document.getElementById('home').dataset.cart = el.dataset.mode; // the bar steps aside while the page itself shows the build
    $('#ctList', el).innerHTML = build.map(id => { const p = ALL[id]; return `<li><img src="${src(p.img, 240)}" alt="" data-pdp="${id}"><span class="ct__t" data-pdp="${id}"><small>${escH(p.brand)}</small><span>${escH(p.title)}</span>${optName(id) ? `<small>${escH(optName(id))}</small>` : ''}</span><b>${money(priceOf(id))}</b><button type="button" data-remove="${id}" aria-label="Remove">&times;</button></li>`; }).join('');
    $('#ctTotal', el).textContent = $('#buildTotal').textContent;
    const car = $('#ctCar', el); car.hidden = !(vehicle && build.length);
    car.textContent = vehicle ? el.dataset.carLine.replace('[car]', vName(vehicle.id, vehicle.year)) : '';
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-ct-go]'); if (b) openModal(null, true, b.dataset.ctGo); }); // Checkout / Book this build
  document.addEventListener('shopify:section:load', renderCartPage); // theme editor: the section was redrawn
  // Cart drawer: the cart button (top right) slides My build in from the right, like a usual Shopify cart
  function renderDrawer() {
    const d = document.getElementById('cartDrawer'); if (!d) return;
    const has = build.length > 0;
    $('#cdrList', d).innerHTML = $('#buildList').innerHTML; $('#cdrList', d).hidden = !has;
    $('#cdrEmpty', d).hidden = has; $('#cdrFoot', d).hidden = !has;
    $('#cdrTotal', d).textContent = $('#buildTotal').textContent;
    $('#cdrVeh', d).textContent = has ? $('#buildVeh').textContent : '';
    $('#cdrCount', d).textContent = has ? '(' + build.length + ')' : '';
  }
  const cdr = document.getElementById('cartDrawer');
  if (cdr) {
    let cdrFrom = null;
    const cdrOpen = on => {
      if (on) {
        renderDrawer(); cdrFrom = document.activeElement; cdr.hidden = false; buildEl.classList.remove('is-open');
        document.documentElement.classList.add('cdr-lock');
        requestAnimationFrame(() => requestAnimationFrame(() => cdr.classList.add('is-open')));
        $('.cdr__x', cdr).focus({ preventScroll: true });
      } else {
        cdr.classList.remove('is-open'); document.documentElement.classList.remove('cdr-lock');
        setTimeout(() => { if (!cdr.classList.contains('is-open')) cdr.hidden = true; }, reduce ? 0 : 450);
        if (cdrFrom && cdrFrom.focus) cdrFrom.focus({ preventScroll: true });
      }
    };
    const tc = document.getElementById('topCart');
    if (tc) tc.addEventListener('click', e => { if (PAGE_T === 'cart') return; e.preventDefault(); cdrOpen(true); });
    // close on the X, the dimmed page, or when a button inside sends them on (checkout, booking, find parts)
    cdr.addEventListener('click', e => { if (e.target.closest('[data-cdr-close],[data-checkout],[data-book],.cdr__empty a')) cdrOpen(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && cdr.classList.contains('is-open')) cdrOpen(false); });
  }
  // Add to build: the button squeezes into an amber circle, is thrown down to the bottom middle,
  // turns black as it lands, then stretches out into the My build bar (or bounces it if already there).
  const barClip = () => {
    const w = buildEl.offsetWidth || 520, h = buildEl.offsetHeight || 58, x = Math.max(0, (w - 46) / 2), y = Math.max(0, (h - 46) / 2);
    const cx = Math.max(0, (w - 38) / 2); // closing shape: a tall capsule (full bar height, 38px wide)
    return { full: 'inset(0px 0px 0px 0px round 999px)', dot: `inset(${y}px ${x}px ${y}px ${x}px round 999px)`, cap: `inset(0px ${cx}px 0px ${cx}px round 999px)` };
  };
  const flyToBuild = (btn, update) => {
    buildEl.getAnimations().forEach(x => x.cancel()); buildEl.style.pointerEvents = ''; buildEl.classList.remove('is-growing');
    const wasHidden = buildEl.hidden;
    if (reduce || !btn.getBoundingClientRect) { update(); return; }
    const r = btn.getBoundingClientRect(), D = 46;
    // 1) do all the DOM work now, before anything moves (keeps the landing frame-perfect)
    buildEl._fromOrb = true; update(); buildEl._fromOrb = false;
    if (wasHidden) buildEl.style.visibility = 'hidden';
    const bar = buildEl.getBoundingClientRect();
    const sx = r.left + r.width / 2, sy = r.top + r.height / 2, tx = bar.left + bar.width / 2, ty = bar.top + bar.height / 2;
    // 2) the orb flies on the compositor: transform + opacity only
    const orb = document.createElement('div');
    orb.className = 'orb';
    orb.innerHTML = '<i class="orb__ink"></i>';
    document.body.appendChild(orb);
    const cx = sx + (tx - sx) * .15, cy = ty, N = 28, DUR = 640;
    const ease = t => 1 - Math.pow(1 - t, 3.2);                // fast start, soft landing
    const frames = [], ink = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, k = ease(u);
      const x = (1 - k) * (1 - k) * sx + 2 * (1 - k) * k * cx + k * k * tx;
      const y = (1 - k) * (1 - k) * sy + 2 * (1 - k) * k * cy + k * k * ty;
      const sc = u < .18 ? .55 + .45 * (u / .18) : 1;           // pops out of the button as it leaves
      frames.push({ offset: u, transform: `translate3d(${(x - D / 2).toFixed(2)}px,${(y - D / 2).toFixed(2)}px,0) scale(${sc.toFixed(3)})` });
      ink.push({ offset: u, opacity: Math.max(0, Math.min(1, (k - .35) / .5)) });
    }
    const fly = orb.animate(frames, { duration: DUR, easing: 'linear', fill: 'forwards' });
    orb.firstChild.animate(ink, { duration: DUR, easing: 'linear', fill: 'forwards' });
    btn.animate([{ transform: 'scale(1)' }, { transform: 'scale(.92)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(.34,1.56,.64,1)' });
    // 3) landing: nothing to compute, just reveal / bounce
    let landed = false;
    const land = () => {
      if (landed) return; landed = true;
      if (wasHidden) {
        buildEl.style.visibility = '';
        const cl = barClip();
        // ease in AND out: gentle start, smooth middle, soft settle
        buildEl.classList.add('is-growing');
        const grow = buildEl.animate([{ clipPath: cl.dot, webkitClipPath: cl.dot }, { clipPath: cl.full, webkitClipPath: cl.full }], { duration: 760, easing: 'cubic-bezier(.65,0,.3,1)' });
        grow.onfinish = grow.oncancel = () => buildEl.classList.remove('is-growing');
      } else {
        buildEl.animate([
          { transform: 'scale(1)', offset: 0, easing: 'cubic-bezier(.45,0,.55,1)' },
          { transform: 'scale(1.05)', offset: .4, easing: 'cubic-bezier(.45,0,.55,1)' },
          { transform: 'scale(.995)', offset: .75, easing: 'cubic-bezier(.45,0,.55,1)' },
          { transform: 'scale(1)', offset: 1 }
        ], { duration: 700, easing: 'linear' });
        popCount();
      }
      orb.animate([{ opacity: 1 }, { opacity: 0 }], { duration: wasHidden ? 120 : 160, easing: 'ease-out', fill: 'forwards' }).onfinish = () => orb.remove();
      setTimeout(() => orb.remove(), 400);
    };
    // hand over just before the orb settles, so there's no pause
    setTimeout(land, DUR * .82);
    fly.onfinish = land;
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-add]');
    if (a) {
      const id = a.dataset.add;
      if (build.includes(id)) {
        build = build.filter(x => x !== id); delete buildOpt[id]; renderBuild();
        if (build.length && !reduce) buildEl.animate([{ transform: 'scale(1)' }, { transform: 'scale(.955)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(.34,1.56,.64,1)' });
      }
      else { build.push(id); flyToBuild(a, () => renderBuild(false)); }
    }
    const r = e.target.closest('[data-remove]');
    if (r) { build = build.filter(x => x !== r.dataset.remove); delete buildOpt[r.dataset.remove]; renderBuild(); if (build.length && !reduce) buildEl.animate([{ transform: 'scale(1)' }, { transform: 'scale(.955)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(.34,1.56,.64,1)' }); }
  });
  $('#buildToggle').addEventListener('click', () => {
    const open = !buildEl.classList.contains('is-open');
    buildEl.classList.toggle('is-open', open); $('#buildToggle').setAttribute('aria-expanded', open);
  });

  /* ---------- Booking modal ---------- */
  const modal = $('#modal');
  const fillWork = service => {
    const items = build.map(id => ALL[id].brand + ' ' + ALL[id].title + (optName(id) ? ` (${optName(id)})` : ''));
    if (service && !items.includes(service)) items.unshift(service);
    $('#bfWork').value = items.join('\n');
  };

  /* One-time offer, shown before booking and before checkout (lifts order value). Always exactly 3 add-ons from the real
     catalogue that fit their car and go with what's in their build, behind a countdown.
     Price rule: a part at full price is 5% off; a part already on sale (Shopify "compare at" price) shows its own sale
     discount and gets nothing extra on top. Parts on bigger sales rank higher. No 3 good matches = no offer. */
  const OFFER = window.cx.offer || {};
  // extra % off full-price parts. 0 until a discount app that honours it is installed (Shopify only runs our own
  // discount rule on Plus); then set it in Theme settings > One-time offer and the cart marks those parts for the app
  const OFFER_PCT = Math.max(0, +OFFER.percent || 0) / 100;
  // tempting lines per kind of part, under its name; two parts of the same kind get different lines
  const OFFER_HOOK = { Lighting: ['Finishes the light show', 'Turns heads after dark', 'Lights up every arrival'],
    Interior: ['You\'ll feel it every drive', 'Upgrades every drive', 'The detail you\'ll love most'],
    Exhaust: ['Unlock the full sound', 'Hear the difference'], Performance: ['More power, same visit', 'Sharper response, every drive'],
    Brakes: ['Stop as hard as you go', 'Confidence on every corner'], Suspension: ['Sits lower, drives sharper', 'Corners flatter, looks meaner'],
    'Body kits': ['Completes the look', 'Turns heads everywhere'], Accessories: ['The finishing touch', 'Small part, big difference'] };
  const offerHooks = ids => { const used = {}; return ids.map(id => { const c = ALL[id].cat, list = OFFER_HOOK[c] || OFFER_HOOK.Accessories, n = used[c] = (used[c] || 0) + 1; return list[(n - 1) % list.length]; }); };
  const OFFER_MS = (+OFFER.minutes || 3) * 60 * 1000;
  // what goes with what: ambient lighting -> steering wheel, DRL modules; exhaust -> intake ...
  const GOES = { Lighting: ['Interior', 'Lighting'], Interior: ['Lighting', 'Interior'], 'Body kits': ['Lighting', 'Body kits', 'Accessories'], Exhaust: ['Performance', 'Exhaust'],
    Performance: ['Exhaust', 'Performance', 'Brakes'], Suspension: ['Brakes', 'Suspension'], Brakes: ['Suspension', 'Brakes'], Accessories: ['Lighting', 'Interior'] };
  let offerIds = [], offerPick = new Set(), offerTick, offerNext = 'book'; // where the offer leads: the booking form or checkout
  const offerEnd = () => { let t = +sessionStorage.getItem('offerEnd'); if (!t) { t = Date.now() + OFFER_MS; sessionStorage.setItem('offerEnd', t); } return t; };
  const offerLive = () => !sessionStorage.getItem('offerEnd') || +sessionStorage.getItem('offerEnd') > Date.now();
  const onSale = p => p.compare > p.price;
  const salePct = p => onSale(p) ? Math.round((1 - p.price / p.compare) * 100) : 0;
  const offerPrice = p => onSale(p) || !OFFER_PCT ? p.price : Math.round(p.price * (1 - OFFER_PCT) * 100) / 100;
  const offerOff = p => onSale(p) ? salePct(p) : Math.round(OFFER_PCT * 100); // the % shown on the pill, 0 = no pill
  const offerWas = p => onSale(p) ? p.compare : p.price;
  const offerPicks = () => {
    const pool = (CAT && CAT.length ? CAT : PARTS), inBuild = build.map(id => ALL[id]).filter(Boolean);
    const cars = vehicle ? [vehicle.id] : [...new Set(inBuild.flatMap(p => p.fits === '*' ? [] : p.fits))];
    const brands = new Set(inBuild.map(p => p.brand)), cats = new Set(inBuild.map(p => p.cat));
    const want = new Set(inBuild.flatMap(p => GOES[p.cat] || []));
    const total = inBuild.reduce((s, p) => s + (p.price || 0), 0), cap = Math.min(2500, Math.max(300, total * 1.2));
    const fitsCar = p => !cars.length ? p.fits === '*' : p.fits === '*' || cars.some(c => p.fits.includes(c));
    // parts already on sale come first (the real discount Shopify charges at checkout), bigger sales first
    const score = p => (p.fits !== '*' && cars.some(c => p.fits.includes(c)) ? 4 : 0) + (want.has(p.cat) ? 3 : 0) + (brands.has(p.brand) ? 1 : 0) + (onSale(p) ? 5 : 0) + salePct(p) / 10;
    const ok = p => p.h && fitsCar(p) && !build.includes(p.id) && stockOf(p.id) === 'in' && p.price >= 15 && !/spare part|replacement part/i.test(p.title);
    // already buying an ambient kit: don't offer another ambient kit
    const hasAmbient = inBuild.some(p => /ambien/i.test(p.title));
    const ranked = pool.filter(p => ok(p) && !(hasAmbient && /ambien/i.test(p.title))).sort((a, b) => score(b) - score(a) || a.price - b.price);
    // the same part in another colour or finish counts once ("RGB DRL modules" / "CSL yellow DRL modules")
    const kind = p => p.title.toLowerCase().replace(/\b(rgb|csl|yellow|white|red|black|blue|burnt|amber|silver|chrome|polished|titanium|bronze|gold|green|purple|pink|carbon|gloss|glossy|matte|satin|forged|dry|pre-preg|v\d)\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 22);
    const picks = [], kinds = new Set();
    const take = list => { for (const p of list) { if (picks.length === 3) return; if (picks.includes(p) || kinds.has(kind(p))) continue; picks.push(p); kinds.add(kind(p)); } };
    take(ranked.filter(p => want.has(p.cat) && p.price <= cap));  // parts that go with what they're buying (ambient kit -> DRLs, steering wheel)
    take(ranked.filter(p => p.price <= cap));                      // then the best of the rest for their car
    take(ranked);                                                  // then anything that fits, whatever the price
    return picks.length === 3 ? picks : [];
  };
  const stockCache = {};
  const liveStock = p => stockCache[p.h] || (stockCache[p.h] = fetch(`${ROOT}products/${encodeURIComponent(p.h)}?view=cx-stock`)
    .then(r => r.ok ? r.text() : '').then(t => { try { return JSON.parse(t).q; } catch (e) { return null; } }).catch(() => null));
  const offerPaint = () => {
    const sel = offerIds.filter(id => offerPick.has(id)), use = sel.length ? sel : offerIds;
    const save = use.reduce((s, id) => s + offerWas(ALL[id]) - offerPrice(ALL[id]), 0);
    $$('.offer__item', modal).forEach(b => b.setAttribute('aria-pressed', offerPick.has(b.dataset.offer)));
    $('#offerAdd').textContent = `${sel.length ? `Add ${sel.length === 1 ? 'it' : sel.length}` : 'Add all 3'} to my build${save > 0 ? ` · save ${money(save)}` : ''}`;
  };
  const offerClock = () => {
    const left = Math.max(0, offerEnd() - Date.now()), m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60;
    $('#offerClock').textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    if (!left) { clearInterval(offerTick); $('#offerTimer').textContent = 'This offer has ended'; $('#offer').classList.add('is-over'); $('#offerSkip').textContent = 'Continue'; }
  };
  const offerShow = () => {
    if (OFFER.on === false || !offerLive()) return false;
    offerIds = offerPicks().map(p => p.id); offerPick = new Set();
    if (offerIds.length < 3) return false;
    $('#offerVeh').textContent = vehicle ? modelName(vehicle.id) : 'car';
    $('#offer .h3').textContent = 'Finish your build for less';
    $('#offerTimer').hidden = false;
    $('#offerTimer').innerHTML = 'Special offer ends in <b id="offerClock">--:--</b>';
    const hooks = offerHooks(offerIds);
    $('#offerList').innerHTML = offerIds.map((id, k) => { const p = ALL[id], pct = offerOff(p);
      return `<button type="button" class="offer__item" data-offer="${id}" aria-pressed="false">
      <img src="${src(p.img)}" alt="">
      <span class="offer__txt"><small>${esc(p.brand)}</small>${esc(p.title)}<em>${hooks[k]}</em></span>
      <span class="offer__price">${pct ? `<s>${money(offerWas(p))}</s>` : ''}<b>${money(offerPrice(p))}</b>${pct ? `<i>${pct}% off</i>` : ''}</span>
      <span class="offer__check" aria-hidden="true"></span></button>`; }).join('');
    $('#offer').classList.remove('is-over'); $('#offerSkip').textContent = 'No thanks, maybe later';
    offerPaint(); clearInterval(offerTick); offerClock(); offerTick = setInterval(offerClock, 1000);
    // real stock only (when Shopify tracks it): 1-5 left shows the number, 6-10 "a few", more keeps the tempting line
    offerIds.forEach(id => liveStock(ALL[id]).then(q => {
      const em = $(`.offer__item[data-offer="${CSS.escape(id)}"] .offer__txt em`, modal), at = offerOff(ALL[id]) ? ' at this price' : '';
      if (em && q > 0 && q <= 5) em.textContent = `Only ${q} left${at}`;
      else if (em && q > 5 && q <= 10) em.textContent = `Only a few left${at}`;
    }));
    return true;
  };
  // move to the booking form inside the same card: the card eases to its new height while the form fades up
  const toBooking = () => {
    clearInterval(offerTick); fillWork();
    const card = $('.modal__card', modal), from = $('#offer'), to = $('#bookStep'), h0 = card.offsetHeight;
    from.hidden = true; to.hidden = false; card.scrollTop = 0;
    if (!reduce) {
      const h1 = card.offsetHeight;
      card.animate([{ height: h0 + 'px', overflow: 'hidden' }, { height: h1 + 'px', overflow: 'hidden' }], { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)' });
      to.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 90, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
    }
  };
  $('#offerList').addEventListener('click', e => {
    const b = e.target.closest('[data-offer]'); if (!b || $('#offer').classList.contains('is-over')) return;
    offerPick.has(b.dataset.offer) ? offerPick.delete(b.dataset.offer) : offerPick.add(b.dataset.offer); offerPaint();
  });
  $('#offerAdd').addEventListener('click', () => {
    const ids = offerPick.size ? offerIds.filter(id => offerPick.has(id)) : offerIds;
    ids.forEach(id => { if (!build.includes(id)) build.push(id); if (!onSale(ALL[id]) && OFFER_PCT) deals[id] = offerPrice(ALL[id]); });
    renderBuild(true); buildEl.classList.remove('is-open'); offerDone();
  });
  const offerDone = () => { if (offerNext === 'checkout') { clearInterval(offerTick); closeModal(); openCheckout(); } else toBooking(); };
  $('#offerSkip').addEventListener('click', offerDone);

  const openModal = (service, withOffer, next = 'book') => {
    offerNext = next;
    const offer = withOffer && build.length && offerShow();
    if (next === 'checkout' && !offer) { openCheckout(); return; }
    $('#bfVehicle').value = vehicle ? vName(vehicle.id, vehicle.year) : '';
    fillWork(service);
    $('#offer').hidden = !offer; $('#bookStep').hidden = !!offer;
    const d = new Date(); d.setDate(d.getDate() + 2); $('#bfDate').min = new Date().toISOString().slice(0, 10); $('#bfDate').value = d.toISOString().slice(0, 10);
    clearTimeout(modal._t); modal.hidden = false; void modal.offsetWidth; modal.classList.add('open'); document.body.classList.add('locked');
    buildEl.classList.remove('is-open');
    if (!offer) setTimeout(() => ($('#bfVehicle').value ? $('#bfWork') : $('#bfVehicle')).focus(), 50);
  };
  const closeModal = () => { clearInterval(offerTick); modal.classList.remove('open'); clearTimeout(modal._t); modal._t = setTimeout(() => { modal.hidden = true; }, reduce ? 0 : 320); if (!menu.classList.contains('is-open') && pdpEl.hidden) document.body.classList.remove('locked'); };
  // "Add your vehicle" step: jump to the finder and open Make
  $$('[data-step="vehicle"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); goFinder(); }));
  $$('[data-book]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); openModal(b.dataset.service, b.hasAttribute('data-offer')); }));
  $('#pdpBook').addEventListener('click', () => { const id = pdpId, p = ALL[id]; closePdp(); openModal(p.brand + ' ' + p.title + (PDP[id] && PDP[id].opts[pdpOpt] ? ` (${PDP[id].opts[pdpOpt][0]})` : '')); });
  $('#modalClose').addEventListener('click', closeModal);
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
  // Book this build: the install details ride along to the same checkout (in Shopify, as cart notes the lab gets by email)
  $('#bookForm').addEventListener('submit', e => {
    e.preventDefault(); closeModal();
    if (!build.length) { const [nm, ph] = $$('.two input', e.target).map(i => i.value.trim()); sendRequest({ name: nm, phone: ph, vehicle: $('#bfVehicle').value.trim(), work: $('#bfWork').value.trim(), day: $('#bfDate').value }); return; }
    const [name, phone] = $$('.two input', e.target).map(i => i.value.trim()), d = $('#bfDate').value;
    openCheckout({ name, phone, day: d ? new Date(d + 'T00:00').toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' }) : '' });
  });

  /* ---------- Header search: bar on desktop, magnifier on phones ---------- */
  const qs = $('#qs'), qsIn = $('#qsInput'), qsPanel = $('#qsPanel');
  const qsHay = p => `${p.brand} ${p.title} ${p.h || ''} ${p.cat} ${p.sub || ''} ${p.sku || ''} ${p.fits === '*' ? '' : p.fits.map(id => VEHICLES[id][0] + ' ' + VEHICLES[id][1]).join(' ')}`.toLowerCase();
  // Search words: every word has to be found, in any order. Filler words are dropped, a plural also finds the single
  // ("drls"), and shop words find their other spellings ("daytime running light" finds the DRL kits, "muffler" the exhausts)
  const Q_STOP = new Set(['for', 'the', 'a', 'an', 'and', 'to', 'of', 'with', 'in', 'on']);
  const Q_SAME = [['drl', 'daytime'], ['headlight', 'head light', 'headlamp'], ['taillight', 'tail light', 'tail-light', 'tail lamp'],
    ['exhaust', 'muffler', 'catback', 'cat-back'], ['spoiler', 'wing'], ['carbon', 'cf '], ['fibre', 'fiber'], ['rotor', 'disc'],
    ['coilover', 'coil-over'], ['indicator', 'blinker', 'turn signal'], ['grille', 'grill'], ['tyre', 'tire'], ['colour', 'color']];
  const qAlts = w => Q_SAME.find(g => g.includes(w)) || [w];
  const qWords = q => q.toLowerCase().replace(/\b(day ?time )?running lights?\b/g, 'drl').replace(/\bday ?time lights?\b/g, 'drl')
    .replace(/[,"'()]/g, ' ').split(/\s+/).filter(w => w && !Q_STOP.has(w)); // "daytime running lights" is one word: DRL
  const qWordIn = (h, w) => qAlts(w).some(a => h.includes(a)) || (w.length > 3 && w.endsWith('s') && qAlts(w.slice(0, -1)).some(a => h.includes(a)));
  // Forgiving search (James, 11 Dec 2026: people don't know how to search). Each word also matches
  //  - with the dashes, dots and spaces ignored ("mux" finds MU-X, "gr 86" finds GR86, "a45s" finds A45 S)
  //  - with a small typo ("folfing", "mirorr": one letter off, two for long words)
  // and if no part has every word, the parts with most of the words show instead (extra or wrong words don't empty the list).
  const qInfo = new WeakMap();
  const qPrep = p => { let o = qInfo.get(p); if (!o) { const h = qsHay(p); o = { h, c: h.replace(/[^a-z0-9]/g, ''), t: [...new Set(h.split(/[^a-z0-9]+/).filter(x => x.length > 2))] }; qInfo.set(p, o); } return o; };
  const qNear = (a, b, max) => {   // edit distance a..b <= max (letters added, dropped, swapped or changed)
    if (Math.abs(a.length - b.length) > max) return false;
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j), pp = null;
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let best = i;
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (pp && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, pp[j - 2] + 1);
        cur.push(v); best = Math.min(best, v);
      }
      if (best > max) return false; pp = prev; prev = cur;
    }
    return prev[b.length] <= max;
  };
  const qWordHit = (o, w) => {
    if (qWordIn(o.h, w)) return 1;
    const c = w.replace(/[^a-z0-9]/g, '');
    if (c.length > 1 && o.c.includes(c)) return 1;
    if (c.length < 4 || /\d/.test(c)) return 0;   // no guessing on short words or model codes
    const max = c.length >= 8 ? 2 : 1;
    return o.t.some(t => qNear(c, t.slice(0, c.length + max), max) || qNear(c, t, max)) ? 0.8 : 0;
  };
  const qScore = (p, q) => { const ws = qWords(q); if (!ws.length) return 0; const o = qPrep(p); let n = 0, s = 0; ws.forEach(w => { const v = qWordHit(o, w); if (v) { n++; s += v; } }); return n === ws.length ? 1 + s / ws.length : (ws.length > 1 && n >= Math.ceil(ws.length * 0.6) ? s / ws.length : 0); };
  const qMatch = (p, q) => qScore(p, q) > 1;     // every word found
  const qClose = (p, q) => qScore(p, q) > 0;     // most of the words found (used when nothing has them all)
  // a pasted SKU finds exactly that one product (staff look parts up this way)
  const SKU = new Map();
  const skuHit = q => { const k = String(q || '').trim().toUpperCase().replace(/\s+/g, ''); return k.length > 2 ? SKU.get(k) || null : null; };
  // Live from Shopify (11 Dec 2026): the parts list above is a copy the site rebuilds every morning, so a change made
  // in Shopify (a new SKU, a renamed or new product, a price) used to wait until the next day. Every search now also asks
  // Shopify's own search as you type (SKU, title, type, brand, tags), and whatever Shopify finds is merged in, already
  // updated with Shopify's current title, price and photo. A SKU typed in full opens exactly that product.
  const LIVE = new Map();
  const isSkuish = q => /^[A-Za-z0-9][A-Za-z0-9._\/-]{3,}$/.test(q) && /\d/.test(q);
  const liveProduct = x => {
    let p = CAT && CAT.find(c => c.h === x.handle);
    if (!p) {
      const id = 'h:' + x.handle;
      p = ALL[id] || (ALL[id] = { id, h: x.handle, fits: [], remote: true, live: true, date: '' });
      if (!p.img) { p.img = x.image || src('noimg.svg'); p.noimg = !x.image; }
      if (CAT && !CAT.includes(p)) CAT.push(p);
    }
    Object.assign(p, { title: x.title, price: parseFloat(x.price) || p.price, brand: x.vendor || p.brand });
    if (!p.cat) p.cat = x.type || 'Parts';
    if (!p.pt && x.type) p.pt = x.type;
    if (x.available === false) setStock(p.id, 0, null);
    return p;
  };
  const liveSearch = q => {
    const k = q.trim().toLowerCase(); if (k.length < 2) return Promise.resolve({ list: [], exact: null });
    if (LIVE.has(k)) return LIVE.get(k);
    const u = ROOT + 'search/suggest.json?q=' + encodeURIComponent(q.trim()) + '&resources[type]=product&resources[limit]=10'
      + '&resources[options][unavailable_products]=last&resources[options][fields]=title,product_type,variants.sku,variants.title,vendor,tag';
    const pr = (CAT ? Promise.resolve() : loadCatalog()).then(() => fetch(u)).then(r => r.ok ? r.json() : null).then(async j => {
      const raw = (j && j.resources && j.resources.results && j.resources.results.products) || [];
      const list = raw.map(liveProduct);
      let exact = null;
      if (isSkuish(q.trim())) { // check the top few for the exact SKU (Shopify's list also has SKUs that only start with it)
        const want = q.trim().toUpperCase();
        for (const x of raw.slice(0, 4)) {
          try {
            const d = await fetch(ROOT + 'products/' + x.handle + '.js').then(r => r.json());
            if ((d.variants || []).some(v => String(v.sku || '').toUpperCase() === want)) { exact = list[raw.indexOf(x)]; SKU.set(want, exact); break; }
          } catch (e) {}
        }
      }
      return { list, exact };
    }).catch(() => ({ list: [], exact: null }));
    LIVE.set(k, pr); return pr;
  };
  let qsLiveT = 0;
  const qsRender = () => {
    const q = qsIn.value.trim();
    if (!q) { qsPanel.hidden = true; return; }
    // the whole store catalogue once it's loaded (the curated parts until then); parts for your car first
    if (!CAT || !CAT.length) loadCatalog().then(() => { if (qsIn.value.trim() === q) qsRender(); });
    const pool = CAT && CAT.length ? CAT : PARTS, mine = p => vehicle && fitsCar(p, vehicle.id) ? 0 : 1;
    const sku = skuHit(q);
    const all = [...pool, ...INSTALLS], scored = all.map(p => [p, qScore(p, q)]);
    const full = scored.filter(x => x[1] > 1), near = full.length ? full : scored.filter(x => x[1] > 0);
    const ranked = near.sort((a, b) => b[1] - a[1] || mine(a[0]) - mine(b[0])).map(x => x[0]);
    const paint = (hits, one) => {
      qsPanel.innerHTML = (hits.length
        ? hits.map(p => `<button type="button" class="qs__item" data-pdp="${p.id}"><img src="${src(p.img, 240)}" alt=""><span><small>${esc(p.brand)}</small>${esc(p.title)}</span><b>${p.from ? '<small>from</small> ' : ''}${money(p.price)}</b></button>`).join('')
        : `<p class="qs__none">No quick matches. Call <a href="tel:0483939304">our team</a> and we'll source it.</p>`)
        + (one ? '' : `<a class="qs__all" href="#/parts?q=${encodeURIComponent(q)}">See all results for "${esc(q)}" <i>&rarr;</i></a>`);
      qsPanel.hidden = false;
    };
    paint(sku ? [sku] : ranked.slice(0, 6), !!sku);
    clearTimeout(qsLiveT);
    qsLiveT = setTimeout(() => liveSearch(q).then(({ list, exact }) => {
      if (qsIn.value.trim() !== q) return;
      if (exact) return paint([exact], true);
      if (sku) return;
      // every word found here first, then what Shopify found, then the close guesses
      const fullSet = new Set(full.map(x => x[0])), seen = new Set(), out = [];
      [...ranked.filter(p => fullSet.has(p)), ...list, ...ranked].forEach(p => { if (!seen.has(p)) { seen.add(p); out.push(p); } });
      paint(out.slice(0, 6), false);
    }), 160);
  };
  // Phones: the field grows out of the magnifier (CSS transition); tell it, in exact pixels, where the button sits
  const qsBox = $('.qs__box', qs);
  let qsWant = false; // open or closed as last asked, even mid-animation
  const qsOpen = on => {
    qsWant = on;
    const b = $('#qsBtn').getBoundingClientRect(), r = qsBox.getBoundingClientRect();
    qs.style.setProperty('--qs-l', Math.max(0, Math.round(b.left - r.left)) + 'px');
    qs.style.setProperty('--qs-r', Math.max(0, Math.round(r.right - b.right)) + 'px');
    qs.classList.toggle('is-open', on); $('#qsBtn').setAttribute('aria-expanded', on);
    if (on) { qsIn.focus(); qsRender(); } else { qsPanel.hidden = true; qsIn.blur(); }
  };
  $('#qsBtn').addEventListener('click', () => qsOpen(!qsWant));
  $('#qsClose').addEventListener('click', () => { qsIn.value = ''; qsOpen(false); });
  qsIn.addEventListener('input', qsRender);
  qsIn.addEventListener('focus', qsRender);
  qs.addEventListener('submit', e => { e.preventDefault(); const q = qsIn.value.trim(); if (!q) return; qsOpen(false); location.hash = '#/parts?q=' + encodeURIComponent(q); });
  qsPanel.addEventListener('click', e => { if (e.target.closest('[data-pdp], .qs__all')) setTimeout(() => qsOpen(false)); });
  document.addEventListener('click', e => { if (!qs.contains(e.target) && (qsWant || !qsPanel.hidden)) qsOpen(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && (qsWant || !qsPanel.hidden)) qsOpen(false); });

  // Shopify contact form: a note to the store's inbox (install guide requests, reviews)
  const sendNote = (lines, email, name) => fetch(ROOT + 'contact', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ form_type: 'contact', utf8: '✓', 'contact[name]': name || '', 'contact[email]': email || window.cx.shopEmail || '', 'contact[body]': lines.filter(Boolean).join('\n') }) });
  const partLine = id => { const q = ALL[id]; return `Part: ${q.brand} ${(PDP[id] && PDP[id].full) || q.title}${q.h ? ' (' + location.origin + ROOT + 'products/' + q.h + ')' : ''}`; };
  // Shopify contact form: booking requests land in the store's inbox
  const sendRequest = r => {
    const f = new URLSearchParams({ form_type: 'contact', utf8: '✓', 'contact[name]': r.name || '', 'contact[email]': r.email || window.cx.shopEmail || '', 'contact[phone]': r.phone || '',
      'contact[body]': ['Install booking request', r.vehicle && 'Vehicle: ' + r.vehicle, r.work && 'Work: ' + r.work, r.day && 'Preferred day: ' + r.day].filter(Boolean).join('\n') });
    fetch(ROOT + 'contact', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: f })
      .then(() => toast('Request sent. The lab will call you within one business day.'))
      .catch(() => toast('That did not send. Please call the team on 0483 939 304.'));
  };
  /* ---------- Checkout ---------- */
  const co = $('#checkout');
  const openCheckout = install => {
    $('#coKick').textContent = install ? 'Book this build' : 'Secure checkout';
    $('#coTitle').textContent = install ? 'Confirm your build' : 'Your order';
    // a build with an install is a booking request (the lab calls back), so no payment step: no checkout lines, no card logos
    $('#coGo').innerHTML = (install ? 'Confirm booking request' : 'Checkout') + ' <i>&rarr;</i>';
    $('.modal__card', co).classList.toggle('co--booking', !!install);
    $('#coBook').hidden = !!install; // the customer chooses: pay now, or send the build as a booking request
    $('#coVeh').textContent = vehicle ? 'For your ' + vName(vehicle.id, vehicle.year) : '';
    $('#coList').innerHTML = build.map(id => { const p = ALL[id]; return `<li><img src="${src(p.img, 240)}" alt=""><span>${p.brand} ${p.title}${optName(id) ? `<small>${optName(id)}</small>` : ''}</span><b>${money(priceOf(id))}</b></li>`; }).join('');
    $('#coTotal').textContent = $('#buildTotal').textContent;
    const ci = $('#coInstall'); ci.hidden = !install;
    if (install) ci.innerHTML = `<b>Install request</b><span>${esc(install.name)} · ${esc(install.phone)}${install.day ? ' · ' + esc(install.day) : ''}</span><small>Goes to the lab with your build. They'll call to confirm the price and lock in your day.</small>`;
    co._install = install; clearTimeout(co._t); co.hidden = false; void co.offsetWidth; co.classList.add('open'); document.body.classList.add('locked');
    buildEl.classList.remove('is-open');
  };
  const closeCheckout = () => { co.classList.remove('open'); clearTimeout(co._t); co._t = setTimeout(() => { co.hidden = true; }, reduce ? 0 : 320); if (!menu.classList.contains('is-open') && pdpEl.hidden) document.body.classList.remove('locked'); };
  $$('[data-checkout]').forEach(b => b.addEventListener('click', () => openModal(null, true, 'checkout')));
  $('#coClose').addEventListener('click', closeCheckout);
  // changed their mind at checkout: same build, booking form instead (it ends as a booking request, no payment)
  $('#coBook').addEventListener('click', () => { closeCheckout(); setTimeout(() => openModal(null, false), reduce ? 0 : 200); });
  co.addEventListener('click', e => { if (e.target === co) closeCheckout(); });
  // Shopify: put the build in the real cart (car, install services and booking details as order notes), then open checkout
  const postJSON = (path, body) => fetch(ROOT + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) })
    .then(r => { if (!r.ok) throw new Error(path); return r.json(); });
  // the build into the real Shopify cart: parts with their chosen option; install services (no product) come back as a list
  const cartSync = async () => {
    const items = [], services = [];
    for (const id of build) {
      const p = ALL[id];
      if (!p.h && !(PDP[id] && PDP[id].url)) { services.push(p.title); continue; }
      await ensureDetail(id);
      const d = PDP[id] || {}, vid = d.vids && d.vids[buildOpt[id] != null ? buildOpt[id] : d.first];
      if (vid) items.push(deals[id] != null ? { id: vid, quantity: 1, properties: { _one_time_offer: Math.round(OFFER_PCT * 100) + '%' } } : { id: vid, quantity: 1 }); else services.push(p.brand + ' ' + p.title);
    }
    await postJSON('cart/clear.js', {});
    if (items.length) await postJSON('cart/add.js', { items });
    return { items, services };
  };
  // Discount code (cart drawer, like a usual Shopify cart): Shopify checks it against the build, and it goes to checkout with the order
  let userCode = ''; try { userCode = localStorage.getItem('cx-code') || ''; } catch (e) {}
  const cartCodes = () => [userCode, OFFER.code && Object.keys(deals).length ? OFFER.code : ''].filter(Boolean).join(',');
  const codeForm = document.getElementById('cdrCodeForm');
  if (codeForm) {
    const cIn = $('#cdrCode'), cMsg = $('#cdrCodeMsg'), cBtn = $('#cdrApply');
    const say = (html, bad) => { cMsg.innerHTML = html; cMsg.classList.toggle('is-bad', !!bad); };
    const saveCode = c => { userCode = c; try { c ? localStorage.setItem('cx-code', c) : localStorage.removeItem('cx-code'); } catch (e) {} };
    const showSaved = () => { if (userCode) { cIn.value = userCode; say(`<b>${esc(userCode)}</b> added. It comes off at checkout. <button type="button" data-code-x>Remove</button>`); } };
    showSaved();
    codeForm.addEventListener('submit', async e => {
      e.preventDefault();
      const c = cIn.value.trim().toUpperCase().replace(/\s+/g, '');
      if (!c) { saveCode(''); say(''); return; }
      if (window.cx.static) { saveCode(c); showSaved(); return; }
      cBtn.disabled = true; cBtn.setAttribute('aria-busy', 'true'); say('Checking…');
      try {
        await cartSync();
        const cart = await postJSON('cart/update.js', { discount: [c, OFFER.code && Object.keys(deals).length ? OFFER.code : ''].filter(Boolean).join(',') });
        const hit = (cart.discount_codes || []).find(x => x.code.toUpperCase() === c);
        if (hit && hit.applicable) {
          saveCode(c); cIn.value = c;
          const off = (cart.total_discount || 0) / 100;
          say(`<b>${esc(c)}</b> applied${off ? `: you save <b>${money(Math.round(off * 100) / 100)}</b>` : ''}. <button type="button" data-code-x>Remove</button>`);
        } else {
          saveCode(''); await postJSON('cart/update.js', { discount: cartCodes() });
          say(`<b>${esc(c)}</b> doesn't work on this build.`, true);
        }
      } catch (err) { saveCode(c); showSaved(); }
      cBtn.disabled = false; cBtn.removeAttribute('aria-busy');
    });
    cMsg.addEventListener('click', e => { if (e.target.closest('[data-code-x]')) { saveCode(''); cIn.value = ''; say(''); cIn.focus(); } });
  }
  $('#coGo').addEventListener('click', async () => {
    // the static copy of this design (illumolab.strydedigital.com.au) has no Shopify cart behind it
    if (window.cx.static) { closeCheckout(); toast('This is where the secure Shopify checkout opens.'); return; }
    const btn = $('#coGo'), install = co._install; btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    // Request booking: the whole build goes to the store inbox (hello@iilumolab.com); no payment here
    if (install) {
      const lines = ['Build booking request', vehicle && 'Vehicle: ' + vName(vehicle.id, vehicle.year), 'Name: ' + (install.name || ''), 'Phone: ' + (install.phone || ''), install.day && 'Preferred day: ' + install.day, '', 'Build:',
        ...build.map(id => { const p = ALL[id], sku = ((PDP[id] && PDP[id].sku) || p.sku || '').split(/[ ,]+/)[0]; return `- ${p.brand} ${(PDP[id] && PDP[id].full) || p.title}${optName(id) ? ' (' + optName(id) + ')' : ''} · ${money(priceOf(id))}${sku ? ' · SKU ' + sku : ''}${p.h ? ' · ' + location.origin + ROOT + 'products/' + p.h : ''}`; }),
        '', 'Total: ' + $('#buildTotal').textContent];
      try { await sendNote(lines, '', install.name); closeCheckout(); toast('Booking request sent. The lab will call you within one business day.'); }
      catch (e) { toast('That did not send. Please call the team on 0483 939 304.'); }
      btn.disabled = false; btn.removeAttribute('aria-busy'); return;
    }
    try {
      const { items, services } = await cartSync();
      // start from blanks so notes from an earlier visit (an old booking, another car) never ride along on this order
      const attributes = { 'Vehicle': '', 'Install services': '', 'Install booking': '', 'Name': '', 'Phone': '', 'Preferred day': '' };
      if (vehicle) attributes['Vehicle'] = vName(vehicle.id, vehicle.year);
      if (services.length) attributes['Install services'] = services.join(', ');
      if (install) Object.assign(attributes, { 'Install booking': 'Yes', 'Name': install.name || '', 'Phone': install.phone || '', 'Preferred day': install.day || '' });
      await postJSON('cart/update.js', { attributes, discount: cartCodes() }); // the customer's discount code (cart drawer) rides along to checkout
      if (!items.length) { closeCheckout(); sendRequest({ name: install && install.name, phone: install && install.phone, day: install && install.day, work: services.join(', ') }); return; }
      // offer parts added at the offer price: the real discount code goes with them to checkout
      location.href = OFFER.code && Object.keys(deals).length ? `${ROOT}discount/${encodeURIComponent(OFFER.code)}?redirect=${encodeURIComponent(ROOT + 'checkout')}` : ROOT + 'checkout';
    } catch (e) { btn.disabled = false; btn.removeAttribute('aria-busy'); toast('Checkout did not open. Please try again or call the team.'); }
  });

  // "our team" / "Call our team" links: a small chooser opens from the link with Chat with the team or Speak with the team.
  // Links that show the phone number itself still call straight away.
  const teamPop = Object.assign(document.createElement('div'), { className: 'tp', id: 'teamPop', hidden: true });
  teamPop.setAttribute('role', 'dialog'); teamPop.setAttribute('aria-label', 'Contact the team');
  teamPop.innerHTML = `<button class="btn btn--line btn--full" type="button" data-chat>Chat with the team <svg class="btn__phone btn__chat" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg></button>
    <a class="btn btn--line btn--full" href="tel:0483939304" data-direct>Speak with the team <svg class="btn__phone" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h3.5l1.8 4.4-2.3 1.4a12 12 0 0 0 6.2 6.2l1.4-2.3L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z"/></svg></a>`;
  document.body.append(teamPop);
  let tpFrom = null;
  const tpClose = () => { if (teamPop.hidden) return; teamPop.classList.remove('is-open'); setTimeout(() => { teamPop.hidden = true; }, reduce ? 0 : 160); if (tpFrom) tpFrom.setAttribute('aria-expanded', 'false'); tpFrom = null; };
  const tpOpen = a => {
    tpFrom = a; a.setAttribute('aria-expanded', 'true');
    teamPop.querySelector('[data-direct]').setAttribute('href', a.getAttribute('href'));
    teamPop.hidden = false;
    const r = a.getBoundingClientRect(), w = teamPop.offsetWidth, h = teamPop.offsetHeight, m = 12;
    const below = r.bottom + 10 + h < innerHeight || r.top < h + 20;
    const x = Math.max(m, Math.min(innerWidth - w - m, r.left + r.width / 2 - w / 2));
    teamPop.style.left = x + scrollX + 'px';
    teamPop.style.top = (below ? r.bottom + 10 : r.top - 10 - h) + scrollY + 'px';
    teamPop.style.transformOrigin = `${Math.round(r.left + r.width / 2 - x)}px ${below ? '0' : '100%'}`;
    requestAnimationFrame(() => teamPop.classList.add('is-open'));
    teamPop.querySelector('button').focus({ preventScroll: true });
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="tel:"]');
    if (a && !a.hasAttribute('data-direct') && !teamPop.contains(a) && !/\d/.test(a.textContent) && !/speak/i.test(a.textContent)) {
      e.preventDefault(); e.stopPropagation();
      if (tpFrom === a) tpClose(); else tpOpen(a);
      return;
    }
    if (!teamPop.hidden && (!teamPop.contains(e.target) || e.target.closest('[data-chat],[data-direct]'))) tpClose();
  }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !teamPop.hidden) { const f = tpFrom; tpClose(); if (f) f.focus(); } });
  addEventListener('resize', tpClose);

  // "Chat with the team" opens the Podium chat that's on every page
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-chat]')) return;
    e.preventDefault();
    try { if (window.PodiumWebChat && window.PodiumWebChat.open) { window.PodiumWebChat.open(); return; } } catch (err) {}
    const b = document.querySelector('iframe#podium-bubble'); try { b.contentDocument.querySelector('#podium-website-widget-button').click(); } catch (err) { location.href = 'sms:0483939304'; }
  });

  /* ---------- Content pages: #/pages/<handle>, the same handle Shopify uses for /pages/<handle> ---------- */
  const PG = window.PAGES || {};
  const pgP = arr => (arr || []).map(x => `<p>${x}</p>`).join('');
  const pgList = arr => arr && arr.length ? `<ul class="pg__list${arr.some(x => x.length > 90) ? ' pg__list--long' : ''}">${arr.map(x => `<li>${x}</li>`).join('')}</ul>` : '';
  const pgSec = s => `<section class="pg__sec">
      ${s.h ? `<h2 class="pg__h">${s.h}</h2>` : '<span></span>'}
      <div class="pg__body">${pgP(s.p)}${pgList(s.list)}${pgP(s.after)}
        ${s.cards ? `<div class="pg__cards">${s.cards.map(c => `<div class="pg__card"><b>${c.t}</b>${pgP(c.p)}${pgList(c.list)}</div>`).join('')}</div>` : ''}
        ${s.table ? `<div class="pg__table" style="--n:${s.table[0].length}">${s.table.map((r, i) => `<div class="pg__row${s.thead && !i ? ' pg__row--head' : ''}">${r.map(c => `<span>${c}</span>`).join('')}</div>`).join('')}</div>` : ''}
        ${s.faq ? `<div class="pg__faq">${s.faq.map(([q, a]) => `<details><summary>${q}</summary><div>${a}</div></details>`).join('')}</div>` : ''}
      </div></section>`;
  const temp = t => { const m = (t || '').match(/(\d+)\s*-\s*(\d+)/); return m ? [+m[1], +m[2]] : null; };
  const pgPads = pads => `<div class="pg__pads">${pads.map(d => { const r = temp(d.temp); return `<article class="pg__pad">
      <span class="pg__use">${d.use || ''}</span><h3>${d.t}</h3>${pgP(d.p)}
      <dl><div><dt>Material</dt><dd>${d.material}</dd></div><div><dt>Temperature</dt><dd>${d.temp.replace('c', '°C')}</dd></div></dl>
      ${r ? `<div class="pg__temp" aria-hidden="true"><i style="left:${r[0] / 9}%;right:${100 - r[1] / 9}%"></i></div><div class="pg__scale"><span>0°C</span><span>900°C</span></div>` : ''}
    </article>`; }).join('')}</div>`;
  const pgModels = brands => `<label class="pg__find"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg><input type="search" id="pgFind" placeholder="Search your make or model" aria-label="Search your make or model"></label>
    <div class="pg__brands" id="pgBrands">${brands.map(b => `<details class="pg__brand"><summary>${b.b}<b>${b.models.length}</b></summary><div>${b.models.map(m => `<span>${m}</span>`).join('')}</div></details>`).join('')}</div>
    <p class="pg__none" id="pgNone" hidden>Not listed yet. Email <a href="mailto:hello@iilumolab.com">hello@iilumolab.com</a> and we'll check your car.</p>`;
  const pgContact = () => `<div class="pg__contact">
      <div class="pg__cards pg__cards--contact">
        <div class="pg__card"><b>Email</b><p><a href="mailto:hello@iilumolab.com">hello@iilumolab.com</a></p></div>
        <div class="pg__card"><b>Call or text</b><p><a href="tel:0483939304">0483 939 304</a><br>International <a href="tel:+61483939304">+61 483 939 304</a></p></div>
        <div class="pg__card"><b>Workshop</b><p>22 Atlantic Drive, Keysborough VIC 3173</p><a class="pill pill--outline" href="https://www.google.com/maps/dir/?api=1&destination=22+Atlantic+Drive+Keysborough+VIC+3173" target="_blank" rel="noopener">Directions <i>&rarr;</i></a></div>
        <div class="pg__card"><b>Hours</b><dl class="pg__hours"><div><dt>Monday to Friday</dt><dd>9am to 5pm</dd></div><div><dt>Saturday</dt><dd>10am to 2pm</dd></div><div><dt>Sunday &amp; public holidays</dt><dd>Closed</dd></div></dl><p class="pg__small">Appointments are needed for installs.</p></div>
      </div>
      <iframe class="pg__map" title="Map to iilumolab, Keysborough" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=22+Atlantic+Drive+Keysborough+VIC+3173&output=embed"></iframe>
    </div>`;
  const pgJobs = jobs => jobs.map(j => `<article class="pg__job">
      <header><div><p class="eyebrow eyebrow--dark">Now hiring</p><h2>${j.t}</h2><p class="pg__small">${j.meta}</p></div>
        <a class="btn btn--amber" href="${j.apply}" target="_blank" rel="noopener">Apply now <i>&rarr;</i></a></header>
      ${j.sections.map(pgSec).join('')}
      <p class="pg__small">All applications are strictly confidential.</p>
    </article>`).join('');
  /* ---------- Service landing pages: one layout for the six home-page services (#/pages/<handle>) ---------- */
  const LP = window.SERVICE_LP || {};
  const LP_WHY = [['12 months', 'Workmanship warranty on all our work'], ['Since 2019', 'Started as iilumo’s custom lighting lab'], ['Keysborough', 'Visit the lab for a demo or advice'], ['Afterpay & Zip', 'Pay in instalments at checkout']];
  const lpImg = (u, w) => u + (u.includes('?') ? '&' : '?') + 'width=' + w;
  let lpNow = null;
  document.addEventListener('cx:car', () => { if (lpNow && current === 'page' && $('#lpShop')) lpShopFill(...lpNow); });
  const lpShopFill = async (slug, lp) => {
    const box = $('#lpShop'); if (!box || !lp.shop) return;
    await loadCatalog();
    if (!$('#lpShop') || $('#lpShop') !== box) return; // the page changed while the parts loaded
    const sh = lp.shop, re = sh.match && new RegExp(sh.match, 'i');
    let list = (CAT || []).filter(p => sh.cat ? p.cat === sh.cat : sh.brand ? (p.brand || '').toUpperCase() === sh.brand : re.test(p.title));
    // personalised to the saved car: its own parts when the store has any; parts that fit every car (ambient kits,
    // dash cams) count as the car's too; no parts for the car = the general list, no car named
    let mine = false;
    if (vehicle) {
      const own = list.filter(p => p.fits !== '*' && fitsCar(p, vehicle.id));
      if (own.length) { list = own; mine = true; }
      else if (list.length && (sh.anycar || list.every(p => p.fits === '*'))) mine = true;
    }
    list = list.sort(SORTS.featured).slice(0, 10);
    if (!list.length) return;
    const all = sh.cat ? `#/parts?${mine ? 'car=' + vehicle.id + '&' : ''}cat=${encodeURIComponent(sh.cat)}` : sh.brand ? `#/brands/${brandSlug(sh.brand)}` : '#/brands/iilumo';
    $('h2', box).textContent = sh.h + (mine ? ` for your ${modelName(vehicle.id)}` : '');
    $('.lp-head a', box).href = all;
    $('.rail__track', box).innerHTML = list.map(card).join('');
    $('.rail__track', box).scrollLeft = 0;
    box.classList.toggle('is-few', list.length <= 4); // a short row sits centred, no rail
    box.hidden = false; initRail($('.rail', box));
  };
  // reels play muted only while on screen (and not at all with reduced motion); the speaker button turns one reel's sound on
  let reelIO = null;
  const lpReels = () => {
    if (reelIO) reelIO.disconnect();
    const vids = $$('.lp-reel video', $('#pgBody')); if (!vids.length) return;
    const load = v => { if (v.dataset.src) { v.src = v.dataset.src; delete v.dataset.src; } };
    reelIO = new IntersectionObserver(es => es.forEach(e => {
      const v = e.target;
      if (e.isIntersecting) { load(v); if (!reduce) v.play().catch(() => {}); }
      else { v.pause(); if (!v.muted) { v.muted = true; v.closest('.lp-reel').classList.remove('is-snd'); } }
    }), { threshold: .45 });
    vids.forEach(v => reelIO.observe(v));
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-reel-snd]'); if (!b) return;
    const fig = b.closest('.lp-reel'), v = $('video', fig), on = v.muted;
    $$('.lp-reel').forEach(f => { const o = $('video', f); if (o !== v) { o.muted = true; f.classList.remove('is-snd'); } });
    if (v.dataset.src) { v.src = v.dataset.src; delete v.dataset.src; }
    v.muted = !on; fig.classList.toggle('is-snd', on); b.setAttribute('aria-label', on ? 'Sound off' : 'Sound on');
    if (on) v.play().catch(() => {});
  });
  const renderLP = (slug, p, lp) => {
    lpNow = [slug, lp];
    const vp = $('#viewPage'); vp.classList.add('is-lp'); document.documentElement.classList.add('lp-dark');
    const book = `<button type="button" class="btn btn--amber" data-book-page="${esc(p.book)}">Book now <i>&rarr;</i></button>`;
    const li = arr => `<ul class="lp-list">${arr.map(x => `<li>${x}</li>`).join('')}</ul>`;
    const others = Object.keys(LP).filter(k => k !== slug && PG[k]);
    const img = p.img || '';
    $('#pgBody').innerHTML = `
      <header class="lp-hero" style="--img:url('${lpImg(img, 2000)}');--img-s:url('${lpImg(img, 1000)}')">
        <div class="lp-hero__in">
          <p class="lp-hero__kick">${lp.kick}</p>
          <h1 class="lp-hero__title">${lp.name}</h1>
          <p class="lp-hero__line">${lp.line}</p>
          <div class="lp-hero__ctas">${book}${lp.pick ? '<button type="button" class="btn btn--ghost" data-lp-jump="#lpPick">See options <i>&darr;</i></button>' : ''}</div>
          <p class="lp-hero__from">${lp.from}</p>
        </div>
      </header>
      ${p.facts.length ? `<div class="lp-facts reveal">${p.facts.map(([b, t]) => `<div class="lp-fact"><b>${b}</b><span>${t}</span></div>`).join('')}</div>` : ''}
      <section class="lp-intro reveal"><h2 class="lp-h">${lp.intro[0]}</h2><p>${lp.intro[1]}</p></section>
      <div class="lp-points reveal">${lp.points.map(([t, d], i) => `<div class="lp-point"><span class="lp-point__n">${String(i + 1).padStart(2, '0')}</span><b>${t}</b><p>${d}</p></div>`).join('')}</div>
      ${lp.reels && lp.reels.length ? `<section class="lp-sec lp-reels reveal">
        <header class="lp-head lp-head--c"><h2 class="lp-h">${lp.reels_h || 'See it in the dark'}</h2><p>Recent installs from the lab, straight from our Instagram.</p></header>
        <div class="lp-reels__row">${lp.reels.map(r => `<figure class="lp-reel" data-ig="${r.ig || ''}">
          <div class="lp-reel__box"><video muted loop playsinline preload="none" poster="${r.poster ? lpImg(src(r.poster, 0), 700) : ''}" data-src="${/^https?:|^\/\//.test(r.v) ? r.v : src(r.v, 0)}"></video>
            <button type="button" class="lp-reel__snd" aria-label="Sound on" data-reel-snd><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path class="on" d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/><path class="off" d="m16 10 4 4m0-4-4 4"/></svg></button></div>
          <figcaption>${r.cap}</figcaption>
        </figure>`).join('')}</div>
        <div class="lp-reels__more"><a class="pill pill--outline" href="https://www.instagram.com/iilumolab/" target="_blank" rel="noopener">Follow @iilumolab <i>&rarr;</i></a></div>
      </section>` : ''}
      ${lp.pick ? `<section class="lp-sec reveal" id="lpPick">
        <header class="lp-head lp-head--c"><h2 class="lp-h">${lp.pick.h}</h2><p>${lp.pick.p}</p></header>
        <div class="lp-pick">${lp.pick.items.map(o => `<article class="lp-opt">
          <p class="lp-opt__s">${o.s}</p><h3 class="lp-opt__t">${o.t}</h3>
          <p class="lp-opt__price">${o.price}</p>
          ${li(o.list)}
          <button type="button" class="btn btn--black btn--full" data-book-page="${esc(p.book + ': ' + o.t)}">Book this <i>&rarr;</i></button>
        </article>`).join('')}</div>
        ${lp.pick.note ? `<p class="lp-note">${lp.pick.note}</p>` : ''}
      </section>` : ''}
      ${lp.incl ? `<section class="lp-sec reveal">
        <header class="lp-head lp-head--c"><h2 class="lp-h">${lp.incl.h}</h2></header>
        <div class="lp-incl">${li(lp.incl.list)}</div>
        ${lp.incl.extra ? `<p class="lp-sub">${lp.incl.extra_h || 'Add-ons, extra cost'}</p><div class="lp-tags">${lp.incl.extra.map(x => `<span>${x}</span>`).join('')}</div>${lp.incl.extra_note ? `<p class="lp-note">${lp.incl.extra_note}</p>` : ''}` : ''}
      </section>` : ''}
      <section class="lp-sec reveal">
        <header class="lp-head lp-head--c"><h2 class="lp-h">How it works</h2></header>
        <ol class="lp-steps">
          <li><span>1</span><b>Book a time</b><p>Request a time online or call us. Installs are by appointment.</p></li>
          <li><span>2</span><b>Drop it at the lab</b><p>22 Atlantic Drive, Keysborough. Mon to Fri 9 to 5, Sat 10 to 2.</p></li>
          <li><span>3</span><b>Drive away</b><p>${lp.time}.</p></li>
        </ol>
      </section>
      ${lp.shop ? `<section class="lp-sec lp-shop" id="lpShop" hidden>
        <header class="lp-head"><h2 class="lp-h">${lp.shop.h}</h2><a class="pill pill--outline" href="#/parts">See all <i>&rarr;</i></a></header>
        <div class="rail" data-rail><div class="rail__track"></div><div class="rail__bar"><i></i></div></div>
      </section>` : ''}
      <section class="lp-sec reveal">
        <header class="lp-head lp-head--c"><h2 class="lp-h">Why iilumolab</h2></header>
        <div class="lp-facts lp-facts--why">${LP_WHY.map(([b, t]) => `<div class="lp-fact"><b>${b}</b><span>${t}</span></div>`).join('')}</div>
      </section>
      <section class="lp-sec reveal">
        <header class="lp-head lp-head--c"><h2 class="lp-h">Questions</h2></header>
        <div class="pg__faq lp-faq">${lp.faq.map(([q, a]) => `<details><summary>${q}</summary><div><p>${a}</p></div></details>`).join('')}
          <details><summary>Is your work under warranty?</summary><div><p>All work we perform has a 12 month workmanship warranty. See the <a href="#/pages/warranty-policy">warranty policy</a> for the details.</p></div></details>
          <details><summary>Do you need a deposit?</summary><div><p>Some bookings need a deposit, as we set aside time and parts for the job. Cancel 7+ days ahead for a full refund of the deposit. See the <a href="#/pages/booking-policy">booking policy</a>.</p></div></details>
        </div>
      </section>
      <section class="lp-sec reveal">
        <header class="lp-head lp-head--c"><h2 class="lp-h">More from the lab</h2></header>
        <div class="lp-more">${others.map(k => `<a class="lp-more__a" href="#/pages/${k}" style="--img:url('${lpImg(PG[k].img, 600)}')"><span class="lp-more__k">${LP[k].kick}</span><b>${LP[k].name}</b><span class="lp-more__go">Learn more <i>&rarr;</i></span></a>`).join('')}</div>
      </section>
      <section class="pg__cta reveal">
        <div><h2>Ready when you are.</h2><p>Book a time at the Keysborough lab, or ask our team anything first.</p></div>
        <div class="pg__ctas">${book}<a class="btn btn--line" href="tel:0483939304">Call our team</a></div>
      </section>`;
    document.title = `${p.title} | iilumolab`;
    $$('.reveal', $('#pgBody')).forEach(el => rio.observe(el));
    lpShopFill(slug, lp);
    lpReels();
  };
  document.addEventListener('click', e => {
    const j = e.target.closest('[data-lp-jump]'); if (j) { e.preventDefault(); glide(j.dataset.lpJump); }
  });

  const renderPage = slug => {
    lpNow = null;
    $('#viewPage').classList.remove('is-lp'); document.documentElement.classList.remove('lp-dark');
    $('#viewPage').classList.toggle('is-rewards', slug === 'iilumo-rewards'); // its own St Kilda sunset look
    $('#viewPage').classList.remove('is-brands');
    if (slug === 'iilumo-rewards') return renderRewards();
    let p = PG[slug];
    if (!p && window.cx.page === slug && window.cx.pageTitle) {
      const box = $('#cxPage');
      p = { group: 'Info', title: window.cx.pageTitle, lead: [], facts: [], sections: [], html: box ? box.innerHTML : '' };
    }
    if (!p) { location.hash = '#/'; return; }
    if (LP[slug]) return renderLP(slug, p, LP[slug]);
    const svc = p.group === 'Services';
    const ctas = `${p.book ? `<button type="button" class="btn btn--amber" data-book-page="${esc(p.book)}">Book now <i>&rarr;</i></button>` : ''}
      ${(p.links || []).map(([t, u]) => `<a class="btn btn--black" href="${u}"${u.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${t} <i>&rarr;</i></a>`).join('')}
      <a class="btn btn--line" href="tel:0483939304">Call our team</a>`;
    const more = svc ? Object.entries(PG).filter(([k, v]) => v.group === 'Services' && k !== slug) : [];
    $('#pgBody').innerHTML = `
      <header class="pg__hero${p.img ? '' : ' pg__hero--plain'}">
        <div class="pg__intro">
          <nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Home</a><span>/</span><span>${p.group}</span><span>/</span><b>${p.title}</b></nav>
          <h1 class="pg__title">${p.title}</h1>
          <div class="pg__lead">${pgP(p.lead)}</div>
          ${p.group === 'Policies' ? '' : `<div class="pg__ctas">${ctas}</div>`}
        </div>
        ${p.img ? `<figure class="pg__img"><img src="${p.img}" alt="${esc(p.title)} by iilumolab"></figure>` : ''}
      </header>
      ${p.facts.length ? `<div class="pg__facts">${p.facts.map(([b, s]) => `<div class="pg__fact"><b>${b}</b><span>${s}</span></div>`).join('')}</div>` : ''}
      ${p.contact ? pgContact() : ''}
      ${p.before_after ? `<div class="pg__ba">${p.before_after.map((u, i) => `<figure><img src="${u}" alt="Steering wheel ${i ? 'after' : 'before'} the wrap" loading="lazy"><figcaption>${i ? 'After' : 'Before'}</figcaption></figure>`).join('')}</div>` : ''}
      ${p.pads ? pgPads(p.pads) : ''}
      ${p.models ? pgModels(p.models) : ''}
      ${p.jobs ? pgJobs(p.jobs) : ''}
      ${p.html ? `<div class="pg__secs"><div class="pg__sec pg__rte">${p.html}</div></div>` : ''}
      <div class="pg__secs">${p.sections.map(pgSec).join('')}</div>
      ${more.length ? `<nav class="pg__more" aria-label="More services"><p class="eyebrow eyebrow--dark">More from the lab</p><div>${more.map(([k, v]) => `<a class="pill pill--outline" href="#/pages/${k}">${v.title}</a>`).join('')}</div></nav>` : ''}
      <section class="pg__cta">
        <div><h2>${svc ? 'Ready when you are.' : 'Questions? Talk to a human.'}</h2><p>${svc ? 'Book a time at the Keysborough lab, or ask our team anything first.' : 'Our team answers six days a week, by phone, text or email.'}</p></div>
        <div class="pg__ctas">${p.book ? `<button type="button" class="btn btn--amber" data-book-page="${esc(p.book)}">Book now <i>&rarr;</i></button>` : `<a class="btn btn--amber" href="#/pages/contact-us">Contact us <i>&rarr;</i></a>`}<a class="btn btn--line" href="tel:0483939304">Call our team</a></div>
      </section>`;
    document.title = `${p.title} | iilumolab`;
    const find = $('#pgFind');
    if (find) find.addEventListener('input', () => {
      const q = find.value.trim().toLowerCase(); let any = false;
      $$('.pg__brand', $('#pgBrands')).forEach(d => {
        const brandHit = d.querySelector('summary').textContent.toLowerCase().includes(q);
        let n = 0; $$('span', d).forEach(s => { const on = !q || brandHit || s.textContent.toLowerCase().includes(q); s.hidden = !on; n += on; });
        d.hidden = !n; d.open = !!q && n > 0; any = any || n > 0;
      });
      $('#pgNone').hidden = any;
    });
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-book-page]'); if (b) openModal(b.dataset.bookPage); });

  // iilumo Rewards early access (coming soon): email capture pop-up
  const cm = $('#clubModal');
  const openClub = () => {
    clearTimeout(cm._t); cm.hidden = false; void cm.offsetWidth; cm.classList.add('open');
    document.body.classList.add('locked');
    setTimeout(() => { const i = $('#cmForm input'); if (i) i.focus({ preventScroll: true }); }, 350);
  };
  const closeClub = () => {
    if (cm.hidden) return;
    cm.classList.remove('open'); cm._t = setTimeout(() => { cm.hidden = true; }, reduce ? 0 : 380);
    if (pdpEl.hidden && $('#modal').hidden && $('#checkout').hidden && !menu.classList.contains('is-open')) document.body.classList.remove('locked');
  };
  document.addEventListener('click', e => { if (e.target.closest('[data-club]')) { e.preventDefault(); openClub(); } });
  $('#cmClose').addEventListener('click', closeClub);
  cm.addEventListener('click', e => { if (e.target === cm) closeClub(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !cm.hidden) { e.stopImmediatePropagation(); closeClub(); } }, true);
  cm.addEventListener('submit', e => {
    e.preventDefault();
    const f = $('#cmForm'), em = f.querySelector('input');
    if (!/^\S+@\S+\.\S+$/.test(em.value)) { em.focus(); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); return; }
    fetch(ROOT + 'contact', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ form_type: 'customer', utf8: '✓', 'contact[email]': em.value, 'contact[tags]': 'iilumo-rewards, newsletter' }) }).catch(() => {});
    $('#cmBody').innerHTML = `<div class="cm__done"><div class="inst__icon inst__icon--ok"><svg viewBox="0 0 24 24"><path d="m5 12 4.5 4.5L19 7"/></svg></div><b>You're on the list</b><span>We'll email ${esc(em.value)} the moment iilumo Rewards opens.</span></div>`;
  });


  /* ---------- Google reviews: the row moves on one card every few seconds; it rests while someone is reading or swiping,
     while it's off screen, and for anyone who asked for less motion. The arrows step it by hand. ---------- */
  const rvTrack = $('#rvTrack');
  if (rvTrack) {
    const step = dir => {
      const cards = $$('.rv__card', rvTrack); if (!cards.length) return;
      const pad = parseFloat(getComputedStyle(rvTrack).scrollPaddingLeft) || 0, x = rvTrack.scrollLeft;
      const at = cards.findIndex(c => c.offsetLeft - pad >= x - 4); const i = Math.max(0, at < 0 ? cards.length - 1 : at);
      const end = x + rvTrack.clientWidth >= rvTrack.scrollWidth - 4;
      const to = dir > 0 && end ? 0 : Math.max(0, Math.min(cards.length - 1, i + dir));
      rvTrack.scrollTo({ left: cards[to].offsetLeft - pad, behavior: reduce ? 'auto' : 'smooth' });
    };
    $$('[data-rv]').forEach(b => b.addEventListener('click', () => { rest = Date.now() + 12000; step(+b.dataset.rv); }));
    let rest = 0, seen = false;
    ['pointerdown', 'focusin', 'wheel', 'touchstart'].forEach(ev => rvTrack.addEventListener(ev, () => { rest = Date.now() + 6000; }, { passive: true }));
    new IntersectionObserver(es => { seen = es[0].isIntersecting; }, { threshold: .25 }).observe(rvTrack);
    // glides along in a seamless loop (the reviews are repeated once behind the originals); a mouse over it slows it right down
    if (!reduce) {
      const orig = $$('.rv__card', rvTrack);
      orig.forEach(c => { const k = c.cloneNode(true); k.setAttribute('aria-hidden', 'true'); $$('a,button', k).forEach(x => { x.tabIndex = -1; }); rvTrack.append(k); });
      rvTrack.style.scrollSnapType = 'none'; rvTrack.style.scrollBehavior = 'auto';   // the arrows still scroll smoothly (scrollTo asks for it)
      const loopW = () => { const all = $$('.rv__card', rvTrack); return all[orig.length] ? all[orig.length].offsetLeft - orig[0].offsetLeft : 0; };
      let speed = 1, target = 1, last = performance.now(), pos = rvTrack.scrollLeft;
      rvTrack.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') target = .25; });
      rvTrack.addEventListener('pointerleave', () => { target = 1; });
      const glideOn = now => {
        const dt = Math.min(64, now - last); last = now;
        speed += (target - speed) * Math.min(1, dt / 300);
        if (seen && !document.hidden && Date.now() > rest) {
          if (Math.abs(rvTrack.scrollLeft - pos) > 2) pos = rvTrack.scrollLeft;   // someone swiped or used the arrows: carry on from there
          const w = loopW(); pos += dt * .045 * speed; if (w && pos >= w) pos -= w;
          rvTrack.scrollLeft = pos;
        } else pos = rvTrack.scrollLeft;
        requestAnimationFrame(glideOn);
      };
      requestAnimationFrame(glideOn);
    }
  }

  /* ---------- Brands: a dropdown under Brands in the top bar, the A to Z page (#/brands) and a page per brand (#/brands/<slug>) ---------- */
  // the store's vendor names, cleaned up for display (several are typed in capitals or with the shop's name in them)
  const BRAND_FIX = { 'DIXCEL Shop Australia': 'DIXCEL', 'FI EXHAUST': 'Fi Exhaust', iilumolab: 'iilumo', 'PLATINUM POTIONS': 'Platinum Potions', BLACKVUE: 'BlackVue',
    GhoztLighting: 'Ghozt Lighting', CORSOMOTION: 'Corsomotion', 'JB WELD': 'J-B Weld', 'DIODE DYNAMICS': 'Diode Dynamics', ALPHAREX: 'AlphaRex', ARMYTRIX: 'Armytrix',
    VALENTI: 'Valenti', VOLTEX: 'Voltex', HCMOTIONZ: 'HCMotionz', AST: 'AST Suspension', 'TITAN Suspension': 'Titan Suspension', dAHLer: 'dÄHLer' };
  const brandName = v => BRAND_FIX[(v || '').trim()] || (v || '').trim();
  const brandSlug = n => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  // logo files in the theme's assets (cx-brand-<file>), from each brand's own site; 'mono' shows the logo in black, 'grey' is a badge
  // or a logo on a white square shown in greys, 'color' keeps its colours (iilumo's own cube)
  const LOGOS = { adro: ['adro.png', 'mono'], sooqoo: ['sooqoo.png', 'mono'], hcmotionz: ['hcmotionz.png', 'grey'], hardrace: ['hardrace.png', 'grey'], ctap: ['ctap.png', 'mono'], plateless: ['plateless.svg', 'mono'], voltex: ['voltex.png', 'mono'], 'airtekk-engineering': ['airtekk-engineering.png', 'grey'], 'aeroflow-dynamics': ['aeroflow-dynamics.png', 'mono'], akrapovic: ['akrapovic.svg', 'mono'], 'alpha-n': ['alpha-n.svg', 'mono'], alpharex: ['alpharex.png', 'mono'], armytrix: ['armytrix.png', 'mono'], 'ast-suspension': ['ast-suspension.png', 'mono'], 'bc-racing': ['bc-racing.svg', 'grey'], bilstein: ['bilstein.svg', 'grey'], blackvue: ['blackvue.svg', 'mono'], 'cobb-tuning': ['cobb-tuning.svg', 'mono'], corsomotion: ['corsomotion.jpg', 'grey'], dahler: ['dahler.png', 'mono'], 'diode-dynamics': ['diode-dynamics.svg', 'mono'], dixcel: ['dixcel.svg', 'mono'], eibach: ['eibach.svg', 'grey'], eventuri: ['eventuri.svg', 'mono'], 'fi-exhaust': ['fi-exhaust.svg', 'mono'], 'flow-designs': ['flow-designs.png', 'mono'], 'ftp-motorsport': ['ftp-motorsport.png', 'grey'], 'ghozt-lighting': ['ghozt-lighting.png', 'grey'], 'h-r': ['h-r.svg', 'mono'], hks: ['hks.png', 'grey'], iilumo: ['iilumo.png', 'color'], 'integrated-engineering': ['integrated-engineering.svg', 'mono'], invidia: ['invidia.jpg', 'grey'], 'j-b-weld': ['j-b-weld.png', 'grey'], koyorad: ['koyorad.jpg', 'grey'], 'kw-suspensions': ['kw-suspensions.svg', 'grey'], leyo: ['leyo.png', 'mono'], 'maxton-design': ['maxton-design.svg', 'mono'], 'moton-suspension': ['moton-suspension.png', 'mono'], 'mst-performance': ['mst-performance.png', 'grey'], obdeleven: ['obdeleven.svg', 'mono'], ohlins: ['ohlins.svg', 'grey'], osram: ['osram.png', 'mono'], paragon: ['paragon.png', 'mono'], 'platinum-potions': ['platinum-potions.png', 'mono'], 'radium-engineering': ['radium-engineering.png', 'grey'], stanceparts: ['stanceparts.png', 'grey'], 'titan-suspension': ['titan-suspension.png', 'mono'], valenti: ['valenti.svg', 'mono'], vland: ['vland.png', 'mono'], xforce: ['xforce.png', 'mono'], 'zaero-designs': ['zaero-designs.svg', 'mono'] };
  const BRAND_COLS = [['Body kits & aero', ['Body kits']], ['Exhausts', ['Exhaust']], ['Suspension', ['Suspension']], ['Brakes', ['Brakes']],
    ['Lighting', ['Lighting']], ['Performance', ['Performance']], ['Interior & care', ['Interior', 'Accessories']]];
  let BRANDS_ALL = null;
  const brandList = () => {
    if (BRANDS_ALL) return BRANDS_ALL;
    const m = new Map();
    (CAT || []).forEach(p => {
      if (p.gone) return;
      const n = brandName(p.brand); if (!n) return;
      const k = brandSlug(n); if (!m.has(k)) m.set(k, { n, s: k, parts: [], cats: {} });
      const b = m.get(k); b.parts.push(p); b.cats[p.cat] = (b.cats[p.cat] || 0) + 1;
    });
    BRANDS_ALL = [...m.values()].map(b => Object.assign(b, { main: Object.entries(b.cats).sort((x, y) => y[1] - x[1])[0][0] }))
      .sort((a, b) => a.n.localeCompare(b.n, 'en', { sensitivity: 'base' }));
    return BRANDS_ALL;
  };
  CAT_HOOKS.push(() => { BRANDS_ALL = null; });
  const brandMark = b => LOGOS[b.s] ? `<img class="bl bl--${LOGOS[b.s][1] || 'mono'}" src="${window.cx.assets}cx-brand-${LOGOS[b.s][0]}${/\.svg$/.test(LOGOS[b.s][0]) ? '' : '?width=360'}" alt="${esc(b.n)}" loading="lazy">` : `<span class="bl bl--word">${esc(b.n)}</span>`;
  const brandLetter = b => { const c = b.n.normalize('NFD')[0].toUpperCase(); return /[A-Z]/.test(c) ? c : '#'; }; // Öhlins files under O
  const brandTile = b => `<a class="bt" href="#/brands/${b.s}" data-n="${esc(b.n.toLowerCase())}"><span class="bt__logo">${brandMark(b)}</span><span class="bt__name">${esc(b.n)}</span><span class="bt__meta">${b.parts.length} ${b.parts.length === 1 ? 'part' : 'parts'}</span></a>`;

  // the Brands links in the top bar, menu and footer open the brands page (the home page's brand reel keeps #brands)
  $$('.top a[href="#brands"], .menu a[href="#brands"], footer a[href="#brands"]').forEach(a => a.setAttribute('href', '#/brands'));
  // the moving logo strip under the hero: each logo opens its brand's page (a brand the store doesn't sell opens the A to Z page)
  $$('.tl__a[data-brand]').forEach(a => a.setAttribute('href', '#/brands/' + brandSlug(brandName(a.dataset.brand))));
  // computers: hovering Brands in the top bar opens the dropdown (featured logos, brands by kind of part, see all)
  const bmLink = $$('.top__nav a').find(a => a.getAttribute('href') === '#/brands');
  if (bmLink && fine) {
    const bm = Object.assign(document.createElement('div'), { className: 'bm', id: 'brandMenu' });
    $('#top').append(bm);
    const fill = () => {
      const all = brandList(); if (!all.length) { bm.innerHTML = '<div class="wrap bm__in"><p class="bm__k">Loading the brands&hellip;</p></div>'; return; }
      // one kind of part at a time: the kinds on the left, that kind's brands as logo cards on the right
      const byParts = (a, b) => b.parts.length - a.parts.length;
      const groups = [['Featured', all.filter(b => LOGOS[b.s]).sort(byParts).slice(0, 8)],
        ...BRAND_COLS.map(([t, cats]) => [t, all.filter(b => cats.includes(b.main)).sort(byParts)])].filter(([, l]) => l.length);
      const cardOf = b => `<a class="bm__card" href="#/brands/${b.s}"><span class="bm__logo">${brandMark(b)}</span><span class="bm__name">${esc(b.n)}</span><span class="bm__n">${b.parts.length} ${b.parts.length === 1 ? 'part' : 'parts'}</span></a>`;
      bm.innerHTML = `<div class="wrap bm__in">
        <div class="bm__side">${groups.map(([t, l], i) => `<button class="bm__cat${i ? '' : ' is-on'}" type="button" data-bm="${i}"><span>${t}</span><b>${l.length}</b></button>`).join('')}
          <a class="bm__all" href="#/brands">All ${all.length} brands <i>&rarr;</i></a></div>
        <div class="bm__stage">${groups.map(([, l], i) => `<div class="bm__panel${i ? '' : ' is-on'}" data-bm="${i}"><div class="bm__grid">${l.slice(0, 8).map(cardOf).join('')}</div></div>`).join('')}</div></div>`;
      const pick = i => bm.querySelectorAll('[data-bm]').forEach(el => el.classList.toggle('is-on', el.dataset.bm === i));
      // hovering a kind switches after a short rest, so sweeping the mouse across the list doesn't flick through them; a click is instant
      let ht = 0;
      bm.querySelectorAll('.bm__cat').forEach(c => {
        c.addEventListener('pointerenter', () => { clearTimeout(ht); ht = setTimeout(() => pick(c.dataset.bm), 140); });
        c.addEventListener('pointerleave', () => clearTimeout(ht));
        ['focus', 'click'].forEach(ev => c.addEventListener(ev, () => { clearTimeout(ht); pick(c.dataset.bm); }));
      });
    };
    let t = 0;
    const set = on => {
      clearTimeout(t);
      t = setTimeout(() => {
        if (on && location.hash.startsWith('#/brands')) on = false; // already on the brands page: the dropdown would only cover its search and letters
        if (on && !bm.dataset.ready) { fill(); if (CAT) bm.dataset.ready = 1; else loadCatalog().then(() => { fill(); bm.dataset.ready = 1; }); }
        bm.classList.toggle('is-open', on); bmLink.classList.toggle('is-on', on); bmLink.setAttribute('aria-expanded', on);
      }, on ? 90 : 200);
    };
    bmLink.setAttribute('aria-haspopup', 'true'); bmLink.setAttribute('aria-expanded', 'false');
    // only the Brands link opens it; the open panel just keeps it open (a closed or closing panel never reopens it)
    bmLink.addEventListener('pointerenter', () => set(true));
    bm.addEventListener('pointerenter', () => { if (bm.classList.contains('is-open')) clearTimeout(t); });
    [bmLink, bm].forEach(el => el.addEventListener('pointerleave', () => set(false)));
    bmLink.addEventListener('focus', () => set(true));
    bm.addEventListener('focusout', e => { if (!bm.contains(e.relatedTarget) && e.relatedTarget !== bmLink) set(false); });
    const shut = () => { clearTimeout(t); bm.classList.remove('is-open'); bmLink.classList.remove('is-on'); bmLink.setAttribute('aria-expanded', 'false'); };
    bm.addEventListener('click', e => { if (e.target.closest('a')) shut(); });
    bmLink.addEventListener('click', shut);
    addEventListener('keydown', e => { if (e.key === 'Escape' && bm.classList.contains('is-open')) { shut(); bmLink.focus(); } });
    CAT_HOOKS.push(() => { if (bm.dataset.ready) fill(); });
  }

  // #/brands: every brand A to Z, with a search box and letter jumps
  const renderBrands = slug => {
    const vp = $('#viewPage'); vp.classList.remove('is-rewards', 'is-lp'); vp.classList.add('is-brands'); document.documentElement.classList.remove('lp-dark');
    if (!CAT) {
      $('#pgBody').innerHTML = '<div class="empty bx__wait">Loading the brands&hellip;</div>';
      loadCatalog().then(() => { if (location.hash.startsWith('#/brands')) renderBrands(slug); });
      return;
    }
    const all = brandList();
    if (slug) return renderBrand(all.find(b => b.s === slug));
    const letters = [...new Set(all.map(brandLetter))];
    $('#pgBody').innerHTML = `
      <header class="pg__hero pg__hero--plain"><div class="pg__intro">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Home</a><span>/</span><b>Brands</b></nav>
        <h1 class="pg__title">Brands</h1><div class="pg__lead"><p>Every brand we stock and fit at the lab, from A to Z.</p></div>
      </div></header>
      <div class="bx__bar">
        <label class="pg__find"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg><input type="search" id="bxFind" placeholder="Search brands" aria-label="Search brands"></label>
        <nav class="bx__az" aria-label="Jump to a letter">${letters.map(l => `<button type="button" data-az="${l}">${l}</button>`).join('')}</nav>
      </div>
      <div class="bx">${letters.map(l => `<section class="bx__sec" id="bx-${l === '#' ? 'num' : l}"><h2 class="bx__l">${l}</h2><div class="bx__grid">${all.filter(b => brandLetter(b) === l).map(brandTile).join('')}</div></section>`).join('')}
        <p class="pg__none" id="bxNone" hidden>No brand by that name yet. Call <a href="tel:0483939304">our team</a> and we'll source it.</p></div>`;
    document.title = 'Brands | iilumolab';
    $('#bxFind').addEventListener('input', e => {
      const q = e.target.value.trim().toLowerCase(); let any = false;
      $$('.bx__sec').forEach(sec => { let n = 0; $$('.bt', sec).forEach(x => { const on = !q || x.dataset.n.includes(q); x.hidden = !on; n += on; }); sec.hidden = !n; any = any || n > 0; });
      $('#bxNone').hidden = any;
    });
    $('.bx__az').addEventListener('click', e => { const a = e.target.closest('[data-az]'); if (a) glide('#bx-' + (a.dataset.az === '#' ? 'num' : a.dataset.az)); });
  };

  // #/brands/<slug>: one brand's parts, one kind of part at a time (its biggest range first), optionally only for my car
  const renderBrand = b => {
    if (!b) { location.hash = '#/brands'; return; }
    let cat = '', mine = false, shown = 24;
    const sum = Object.entries(b.cats).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k]) => k.toLowerCase()).join(', ');
    $('#pgBody').innerHTML = `
      <header class="bh">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Home</a><span>/</span><a href="#/brands">Brands</a><span>/</span><b>${esc(b.n)}</b></nav>
        <div class="bh__row"><span class="bh__logo">${brandMark(b)}</span>
          <div><h1 class="pg__title bh__title">${esc(b.n)}</h1><p class="bh__sub">${b.parts.length} ${b.parts.length === 1 ? 'part' : 'parts'} · ${esc(sum)}</p></div></div>
      </header>
      <div class="bh__bar"><div class="bh__chips" id="bhChips"></div>
        ${vehicle ? `<label class="bh__mine"><input type="checkbox" id="bhMine"><span>Fits my ${esc(modelName(vehicle.id))}</span></label>` : ''}</div>
      <div class="grid" id="bhGrid"></div><div class="bh__more" id="bhMore"></div>`;
    const paint = () => {
      const pool = b.parts.filter(p => !mine || fitsCar(p, vehicle.id)), n = {};
      pool.forEach(p => { n[p.cat] = (n[p.cat] || 0) + 1; });
      const keys = Object.keys(n).sort((x, y) => n[y] - n[x]);
      if (!cat || (cat !== 'All' && !n[cat])) cat = keys.length > 1 ? keys[0] : 'All';
      $('#bhChips').innerHTML = keys.length > 1 ? [...keys.map(k => [k, n[k]]), ['All', pool.length]].map(([k, c]) => `<button type="button" class="chip${k === cat ? ' is-on' : ''}" data-cat="${esc(k)}">${esc(k)}<b>${c}</b></button>`).join('') : '';
      const list = pool.filter(p => cat === 'All' || p.cat === cat).sort(SORTS.featured);
      $('#bhGrid').innerHTML = list.length ? list.slice(0, shown).map(card).join('') : `<div class="empty">Nothing from ${esc(b.n)} for your car yet. Call <a href="tel:0483939304">our team</a> and we'll check.</div>`;
      $('#bhMore').innerHTML = list.length > shown ? `<button type="button" class="btn btn--black" id="bhMoreBtn">Show more <i>${list.length - shown} more</i></button>` : '';
    };
    $('#bhChips').addEventListener('click', e => { const c = e.target.closest('[data-cat]'); if (!c) return; cat = c.dataset.cat; shown = 24; paint(); });
    $('#bhMore').addEventListener('click', e => { if (e.target.closest('#bhMoreBtn')) { shown += 24; paint(); } });
    const m = $('#bhMine'); if (m) m.addEventListener('change', () => { mine = m.checked; shown = 24; paint(); });
    paint();
    document.title = `${b.n} | iilumolab`;
  };

  /* ---------- iilumo Rewards (coming soon): five tier cards, a fan on the home page and the #/pages/iilumo-rewards page ---------- */
  const TIERS = [
    { k: 'premier', n: 'Premier', line: 'Your first card. Every member starts here.' },
    { k: 'gold', n: 'Gold', line: 'For the regulars. More back on every build.' },
    { k: 'platinum', n: 'Platinum', line: 'For serious builds. Priority at the lab.' },
    { k: 'diamond', n: 'Diamond', line: 'For the garage that never stops.' },
    { k: 'black', n: 'Black', line: 'The top card. Few will hold it.' },
  ];
  // Each card is the designer's finished face (cx-rcard-<tier>.jpg, set in concept.css); the sheen follows the cursor on top,
  // and the tier name gets the moving prism foil through a mask of its own letters
  const rcard = (t, i, more = '') => `<div class="rc rc--${t.k}" data-tier="${t.k}" style="--i:${i}"${more}>
      <i class="rc__sheen"></i><i class="rc__name" aria-hidden="true"></i>
    </div>`;
  // Cards lean toward the cursor (mouse only; phones and reduced motion keep them still)
  const rcHover = matchMedia('(hover:hover) and (pointer:fine)').matches && !reduce;
  const rcTilt = (el, area = el) => {
    if (!rcHover) return;
    area.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      const x = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1), y = Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1);
      el.style.setProperty('--rx', ((.5 - y) * 14).toFixed(2) + 'deg');
      el.style.setProperty('--ry', ((x - .5) * 20).toFixed(2) + 'deg');
      el.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    });
    area.addEventListener('pointerleave', () => ['--rx', '--ry', '--mx', '--my'].forEach(v => el.style.removeProperty(v)));
  };
  let rwStart = 'premier';
  const fan = $('#rwFan');
  if (fan && fan.isConnected) {
    fan.innerHTML = TIERS.map((t, i) => `<div class="rw-fan__slot" style="--o:${i - 2};--z:${i + 1}">${rcard(t, i, ` role="button" tabindex="0" aria-label="${t.n} card"`)}</div>`).join('');
    const cap = document.createElement('div');
    cap.className = 'rw-fan__cap'; cap.setAttribute('aria-live', 'polite');
    const box = document.createElement('div');  // fan and its line share one grid cell
    fan.before(box); box.append(fan, cap);
    let pick = TIERS.length - 1;
    const paint = () => {
      $$('.rw-fan__slot', fan).forEach((s, j) => s.classList.toggle('is-pick', j === pick));
      const t = TIERS[pick];
      cap.classList.remove('swap'); void cap.offsetWidth; cap.classList.add('swap');
      cap.innerHTML = `<small>Tier 0${pick + 1} of 05</small><strong>${t.n}</strong><span>${t.line}</span>`;
    };
    $$('.rc', fan).forEach((c, i) => {
      rcTilt(c);
      // first tap picks the card; tapping the picked card opens it on the Rewards page
      const go = () => {
        if (pick === i) { rwStart = c.dataset.tier; location.hash = '#/pages/iilumo-rewards'; return; }
        pick = i; fan.classList.add('is-open'); paint();
      };
      c.addEventListener('click', go);
      c.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    });
    // a mouse leaving closes the fan; on phones it stays open after a tap so the picked card stays lifted
    fan.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') fan.classList.remove('is-open'); });
    paint();
  }
  // Rewards page content (how to join, ways to earn, what points become, the community line-up, FAQ).
  // Rates and card amounts are not set yet, so nothing here quotes a number.
  const RW_ICON = {
    install: '<path d="M14.5 5.5a4 4 0 0 0-5.3 5.3L4 16v4h4l5.2-5.2a4 4 0 0 0 5.3-5.3l-2.6 2.6-2.4-.6-.6-2.4z"/>',
    parts: '<path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5z"/><path d="m4 8.5 8 4.5 8-4.5M12 13v7"/>',
    review: '<path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z"/>',
    tag: '<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><path d="M16.8 7.2h.01"/>',
    mate: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M17 8v6M14 11h6"/>',
    gift: '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M4 13h16M12 9v11"/><path d="M12 9c-1.5-3-5-3.5-5-1.2C7 9 9.5 9 12 9zm0 0c1.5-3 5-3.5 5-1.2C17 9 14.5 9 12 9z"/>',
    credit: '<rect x="3.5" y="6" width="17" height="12" rx="2.5"/><path d="M3.5 10h17M7 14.5h3"/>',
    fit: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 4.5v5M12 14.5v5M4.5 12h5M14.5 12h5"/>',
    up: '<path d="M12 19V6M6.5 11.5 12 6l5.5 5.5"/><path d="M5 19.5h14"/>',
    drop: '<path d="M6 8.5h12l-1 11H7z"/><path d="M9 8.5a3 3 0 0 1 6 0"/>'
  };
  const rwIcon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${RW_ICON[k]}</svg>`;
  const RW_STEPS = [
    ['Join the early list', 'Leave your email. You are first in when iilumo Rewards opens.'],
    ['Shop and book', 'Parts orders and installs at the lab earn you points.'],
    ['Move up the cards', 'The more you build with us, the higher your card, from Premier to Black.']
  ];
  const RW_EARN = [
    ['install', 'Book an install', 'Every job at the lab earns points.'],
    ['parts', 'Shop parts', 'Online orders count too.'],
    ['review', 'Leave a review', 'Tell us how your build turned out.'],
    ['tag', 'Tag @iilumolab', 'Post your car and tag us.'],
    ['mate', 'Bring a mate', 'Earn when a friend books in.'],
    ['gift', 'Your birthday', 'Something extra on your day.']
  ];
  const RW_SPEND = [
    ['credit', 'Credit off parts', 'Use points as money off your next order.'],
    ['fit', 'Money off installs', 'Put them toward fitting at the lab.'],
    ['up', 'Upgrades', 'Swap points for add-ons on your next build.'],
    ['drop', 'Member drops', 'First go at merch and limited parts.']
  ];
  // real cars from our Instagram reels, lined up by car culture
  const RW_CARS = [ // real photos (lab reels / iilumo's own shoots), each cropped so the car is the same size and centred (11 Dec 2026)
    ['JDM', 'Nissan GT-R', 'rw-car-gtr-c.jpg', 'center'],
    ['Euro', 'BMW M3 Touring', 'rw-car-m3t-c.jpg', 'center'],
    ['JDM', 'Toyota GR86 / BRZ', 'rw-car-gr86-c.jpg', 'center'],
    ['JDM', 'Toyota Supra', 'rw-car-supra-c.jpg', 'center'],
    ['Euro', 'BMW X5 M', 'rw-car-x5m-c.jpg', 'center'],
    ['Korean', 'Kia Stinger', 'rw-car-stinger-c.jpg', 'center']
  ];
  const RW_FAQ = [
    ['What is iilumo Rewards?', 'Our members program. You earn on parts and installs, move up through five cards, and get more back at each one.'],
    ['When does it open?', 'Soon. Join the early list and we will email you the day it opens.'],
    ['How do I join?', 'Leave your email on the early list. When it opens, you get a link to set up your account.'],
    ['How do I earn points?', 'Parts orders and installs at the lab earn points, plus reviews, referrals and more. The exact rates are announced at launch.'],
    ['How do I move up a card?', 'Your card follows what you spend with us over time. The amount for each card is announced at launch.'],
    ['What can I spend points on?', 'Money off parts and installs, upgrades and member drops. The full list comes at launch.'],
    ['Can my car club get its own card?', 'Yes. Clubs we back get a club-edition card with their own stamp. Get in touch and tell us about your club.']
  ];
  const rwTiles = (list, cls) => list.map(([k, t, d]) => `<article class="${cls}"><span class="rw-ico">${rwIcon(k)}</span><h3>${t}</h3><p>${d}</p></article>`).join('');

  const renderRewards = () => {
    $('#pgBody').innerHTML = `
      <header class="rw-hero">
        <nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Home</a><span>/</span><b>iilumo Rewards</b></nav>
        <p class="rw-hero__eyebrow">iilumo Rewards <span class="soon">Coming soon</span></p>
        <h1 class="rw-hero__title">Every build, rewarded.</h1>
        <figure class="rw-hero__card"><img src="${window.cx.assets}cx-rw-hero-premier-v3.jpg" alt="The iilumo Rewards Premier card" width="1344" height="752" fetchpriority="high"><i class="rw-sweep" aria-hidden="true"></i></figure>
        <p class="rw-hero__sub">Start with the <b class="rw-grad">Premier</b> card.</p>
        <p class="rw-hero__lead">Every order and install moves you closer to the next card, and every card gives you more back.</p>
        <div class="rw-hero__ctas"><button type="button" class="btn btn--amber" data-club>Get early access <i>&rarr;</i></button><a class="rw-hero__link" href="#rwCards">See all five cards <i>&rsaquo;</i></a></div>
      </header>
      <section class="rw-dark">
        <div class="rw-dark__art"><img src="${window.cx.assets}cx-rw-premier-dark-v3.jpg" alt="" width="1344" height="752" loading="lazy"><i class="rw-sweep" aria-hidden="true"></i></div>
        <div class="rw-dark__copy">
          <p class="rw-dark__no">Tier 01 of 05</p>
          <h2 class="rw-dark__title"><span class="rw-grad">Premier.</span> Where every build starts.</h2>
          <p>${TIERS[0].line}</p>
        </div>
      </section>
      <section class="rw-sec">
        <div class="rw-sec__head"><p class="eyebrow eyebrow--dark">How to join</p><h2 class="h2">Three steps in.</h2></div>
        <ol class="rw-steps">${RW_STEPS.map(([t, d], i) => `<li class="rw-step"><span class="rw-step__n">0${i + 1}</span><h3>${t}</h3><p>${d}</p>${i ? '' : '<button type="button" class="btn btn--amber" data-club>Get early access <i>&rarr;</i></button>'}</li>`).join('')}</ol>
      </section>
      <section class="rw-sec" id="rwCards">
        <div class="rw-sec__head"><p class="eyebrow eyebrow--dark">The cards</p><h2 class="h2">Start at Premier. Finish at Black.</h2></div>
        <div class="rw-tiers">${TIERS.map((t, i) => `<article class="rw-tier"><button type="button" class="rw-tier__card" data-tier="${t.k}" aria-label="Show the ${t.n} card">${rcard(t, i)}</button>
          <span class="rw-tier__no">Tier 0${i + 1}</span><h3>${t.n}</h3><p>${t.line}</p></article>`).join('')}</div>
      </section>
      <section class="rw-sec">
        <div class="rw-sec__head"><p class="eyebrow eyebrow--dark">More ways to earn <span class="soon">Rates at launch</span></p><h2 class="h2">Not just orders.</h2></div>
        <div class="rw-ways">${rwTiles(RW_EARN, 'rw-way')}</div>
      </section>
      <section class="rw-sec">
        <div class="rw-sec__head"><p class="eyebrow eyebrow--dark">Convert your points</p><h2 class="h2">Spend them on your car.</h2></div>
        <div class="rw-ways rw-ways--4">${rwTiles(RW_SPEND, 'rw-way')}</div>
      </section>
      <section class="rw-sec rw-comm">
        <div class="rw-sec__head"><p class="eyebrow eyebrow--dark">Made for the community</p><h2 class="h2">Every car culture has a seat.</h2>
          <p class="rw-sec__lead">JDM, Euro, Korean, whatever you drive. These are real cars from the lab.</p></div>
        <div class="rw-cars">${RW_CARS.map(([k, n, f, pos]) => `<figure class="rw-car"><img src="${lpImg(src(f, 0), 560)}" alt="${n}" loading="lazy" style="object-position:${pos}"><figcaption><span>${k}</span><b>${n}</b></figcaption></figure>`).join('')}</div>
        <article class="rw-tease rw-club">
          <div class="rw-tease__art">${rcard(TIERS[1], 1, ' aria-hidden="true"').replace('<i class="rc__sheen"></i>', '<i class="rc__sheen"></i><span class="rc__stamp">Your<br>club</span>')}</div>
          <div><p class="eyebrow eyebrow--dark">Club editions</p><h3>Your car club gets its own card.</h3><p>Clubs we back get a club-edition card: your tier, your club's stamp, and perks just for your crew.</p></div>
        </article>
      </section>
      <section class="rw-sec">
        <div class="rw-sec__head"><p class="eyebrow eyebrow--dark">FAQ</p><h2 class="h2">Good questions.</h2></div>
        <div class="rw-faq">${RW_FAQ.map(([q, a]) => `<details><summary>${q}<i aria-hidden="true"></i></summary><p>${a}</p></details>`).join('')}</div>
      </section>
      <section class="pg__cta">
        <div><h2>Be first in.</h2><p>Leave your email and we'll tell you the moment iilumo Rewards opens.</p></div>
        <div class="pg__ctas"><button type="button" class="btn btn--amber" data-club>Get early access <i>&rarr;</i></button></div>
      </section>`;
    document.title = 'iilumo Rewards | iilumolab';
    // the hero is always Premier; the five cards below tilt under the pointer. Coming from a card on the home page
    // scrolls down to that card and lifts it for a moment.
    $$('.rw-tier__card').forEach(b => { const c = $('.rc', b); if (c) rcTilt(c, b); });
    $('.rw-hero__link').addEventListener('click', e => { e.preventDefault(); $('#rwCards').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); });
    if (rwStart !== 'premier') { const b = $(`.rw-tier__card[data-tier="${rwStart}"]`); if (b) setTimeout(() => { b.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); b.classList.add('is-hi'); setTimeout(() => b.classList.remove('is-hi'), 1800); }, 400); }
    rwStart = 'premier';
  };
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!pdpEl.hidden) closePdp();
    else if (!modal.hidden) closeModal();
    else if (!co.hidden) closeCheckout();
    else if (menu.classList.contains('is-open')) setMenu(false);
    else buildEl.classList.remove('is-open');
  });

  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || a.hasAttribute('data-book') || a.matches('.menu__nav a') || a.dataset.step) return;
    const id = a.getAttribute('href');
    if (id.length < 2 || id.startsWith('#/') || !document.querySelector(id)) return;
    e.preventDefault();
    if (id === '#finder') goFinder(); else glide(id);
  });

  // Brand strip: turn every logo into clean transparent white, trim its empty edges,
  // then size it by visual weight so wide wordmarks and square badges look equally big.
  (() => {
    const imgs = $$('.ticker .tl img');
    // equal visual weight: area stays constant, height kept between 13px and 27px
    const logoH = ratio => Math.max(13, Math.min(27, 20 * Math.sqrt(3.2 / ratio)));
    const cache = {};
    const process = img => new Promise(res => {
      const src = img.getAttribute('src');
      if (cache[src]) return res(cache[src]);
      const im = new Image();
      im.onload = () => {
        const S = 240 / im.naturalHeight, W = Math.round(im.naturalWidth * S) || 240, H = 240;
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, W, H);
        const d = x.getImageData(0, 0, W, H), p = d.data, mode = img.dataset.mode;
        let x0 = W, y0 = H, x1 = 0, y1 = 0;
        for (let i = 0; i < p.length; i += 4) {
          const a = p[i + 3] / 255, l = (p[i] * .299 + p[i + 1] * .587 + p[i + 2] * .114) / 255;
          let o = mode === 'light' ? a * (1 - l) : mode === 'dark' ? a * l : mode === 'thresh' ? (l - .55) / .3 : mode === 'bright' ? a * (l - .3) / .4 : a;
          o = Math.max(0, Math.min(1, o)) * (mode === 'light' || mode === 'dark' ? 1 : 1);
          if (mode === 'light' || mode === 'dark') o = o < .12 ? 0 : Math.min(1, (o - .12) / .7);
          p[i] = p[i + 1] = p[i + 2] = 255; p[i + 3] = Math.round(o * 255);
          if (o > .08) { const k = i / 4, px = k % W, py = (k / W) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
        }
        x.putImageData(d, 0, 0);
        if (x1 <= x0) return res(null);
        // store it at display size x3 (sharp on any screen), not the 240px working size: a 2000px logo
        // shown 70px wide x30 in a moving strip is a big redraw cost on phones
        const tw = x1 - x0 + 1, th = y1 - y0 + 1, ratio = tw / th;
        const oh = Math.min(th, Math.ceil(logoH(ratio) * 3)), ow = Math.max(1, Math.round(oh * ratio));
        const t = document.createElement('canvas'); t.width = ow; t.height = oh;
        const tx = t.getContext('2d'); tx.imageSmoothingQuality = 'high'; tx.drawImage(c, x0, y0, tw, th, 0, 0, ow, oh);
        res(cache[src] = { url: t.toDataURL('image/png'), ratio });
      };
      im.onerror = () => res(null);
      im.src = src;
    });
    Promise.all(imgs.map(img => process(img).then(r => {
      if (!r) return;
      img.src = r.url;
      img.style.height = logoH(r.ratio).toFixed(1) + 'px';
    }))).then(() => $('.ticker').classList.add('is-ready'));
  })();

  /* ---------- Toast ---------- */
  let tt;
  const toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('is-on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('is-on'), 2600); };

  /* ---------- Cars we've done: one car at a time, tapping opens its service page at the reel ---------- */
  if ($('#brandStage')) { // the home page section can be removed in the theme editor
  const BRANDS = (() => { // set in the theme editor (Cars we've done), a short real list as a fallback
    const el = $('#brands');
    try { const n = JSON.parse(el.dataset.names), c = JSON.parse(el.dataset.cats), l = JSON.parse(el.dataset.links || '[]'); if (n.length) return n.map((x, i) => [x, c[i] || '', l[i] || '']); } catch (e) {}
    return [['Kia Stinger', 'Suspension, 7mm guard gap', '#/pages/suspension?reel=DdIgSeCEXnQ'], ['Mercedes G-Wagon', 'Starlight roof, 2,000 stars', '#/pages/starlight-roofing?reel=C9trysCPOfR'], ['Porsche Cayenne', 'Ambient lighting, Ambience+', '#/pages/ambient-lighting?reel=DcP1N6czWEV'], ['BMW X5 M', 'Maxton Design body kit', '#/pages/body-parts-installs?reel=Df89WCUMIup']];
  })();
  const bName = $('#brandName'), bCat = $('#brandCat'), bBar = $('#brandBar'), stage = $('#brandStage');
  let bi = 0, bt = 0, paused = false, last = performance.now();
  const DUR = 2600;
  const nextBrand = () => {
    bi = (bi + 1) % BRANDS.length;
    bName.classList.add('out');
    setTimeout(() => {
      bName.classList.remove('out'); bName.classList.add('in');
      bName.textContent = BRANDS[bi][0]; bCat.textContent = BRANDS[bi][1]; if (BRANDS[bi][2]) stage.setAttribute('href', BRANDS[bi][2]);
      void bName.offsetWidth; bName.classList.remove('in');
    }, 450);
  };
  stage.addEventListener('mouseenter', () => paused = true);
  stage.addEventListener('mouseleave', () => paused = false);
  const loop = now => {
    const dt = now - last; last = now;
    if (!paused && !reduce) { bt += dt; if (bt >= DUR) { bt = 0; nextBrand(); } }
    bBar.style.width = (bt / DUR) * 100 + '%';
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  if (reduce) setInterval(() => !paused && nextBrand(), 4000);
  }

  // Logo strip: hovering slows it right down (smoothly) instead of stopping it; leaving brings it back to speed
  (() => {
    const tk = $('.ticker'), tr = $('.ticker__track'); if (!tk || !tr || reduce) return;
    let raf = 0;
    const ease = to => {
      const a = tr.getAnimations()[0]; if (!a) return;
      cancelAnimationFrame(raf);
      const from = a.playbackRate, t0 = performance.now(), d = 500;
      const step = now => { const k = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - k, 3); a.updatePlaybackRate(from + (to - from) * e); if (k < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    };
    tk.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') ease(.25); });
    tk.addEventListener('pointerleave', () => ease(1));
  })();

  /* ---------- Reveal, counters, parallax, hours ---------- */
  const rio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); rio.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.reveal').forEach(el => rio.observe(el));

  const cio = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; cio.unobserve(e.target);
    const end = +e.target.dataset.count, t0 = performance.now(), d = reduce ? 1 : 1400;
    const step = n => { const k = Math.min(1, (n - t0) / d); e.target.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))).toLocaleString(); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), { threshold: .6 });
  $$('[data-count]').forEach(el => cio.observe(el));

  if (!reduce && !matchMedia('(max-width:760px), (hover:none)').matches) { // scroll-linked motion lags on phones; desktop only
    const px = $$('.parallax');
    const par = () => px.forEach(el => {
      const r = el.getBoundingClientRect(), c = r.top + r.height / 2 - innerHeight / 2;
      el.firstElementChild.style.transform = `translateY(${Math.max(-30, Math.min(30, -c * +el.dataset.speed))}px) scale(1.08)`;
    });
    addEventListener('scroll', par, { passive: true }); par();
  }

  // live open / closed badge (Melbourne lab hours)
  (() => {
    const now = new Date(), d = now.getDay(), hr = now.getHours() + now.getMinutes() / 60;
    const HRS = {}; // from the Opening hours blocks in the theme editor
    $$('#hours [data-days]').forEach(row => { const o = parseFloat(row.dataset.open), c = parseFloat(row.dataset.close); row.dataset.days.split(',').forEach(x => { HRS[+x] = isNaN(o) || isNaN(c) ? null : [o, c]; }); });
    if (!Object.values(HRS).some(Boolean)) { HRS[0] = null; HRS[6] = [10, 14]; for (let i = 1; i <= 5; i++) HRS[i] = [9, 17]; }
    const fmt = h => { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); return (hh > 12 ? hh - 12 : hh) + (mm ? ':' + String(mm).padStart(2, '0') : '') + (hh >= 12 ? 'pm' : 'am'); };
    const t = HRS[d], el = $('#openNow');
    if (t && hr >= t[0] && hr < t[1]) { el.className = 'visit__now is-open'; el.innerHTML = `<i></i>Open now · until ${fmt(t[1])}`; }
    else {
      let k = 0, nd, nt; do { k++; nd = (d + k) % 7; nt = HRS[nd]; } while (!nt);
      if (t && hr < t[0]) { nd = d; nt = t; k = 0; }
      const day = k === 0 ? 'today' : k === 1 ? 'tomorrow' : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][nd];
      el.className = 'visit__now'; el.innerHTML = `<i></i>Closed · opens ${day} ${fmt(nt[0])}`;
    }
  })();
  const today = new Date().getDay();
  $$('#hours [data-days]').forEach(el => el.classList.toggle('is-today', el.dataset.days.split(',').includes(String(today))));

  /* ---------- Views: All parts + full product pages (hash routes, ready to map to Shopify templates) ---------- */
  const views = { home: $('#home'), parts: $('#viewParts'), product: $('#viewProduct'), page: $('#viewPage') };
  let current = 'home', CAT = null, catLoading = null;
  const loadCatalog = () => catLoading || (catLoading = fetch((window.cx.data || {}).catalog || src('data/catalog.json')).then(r => r.json()).then(j => {
    const seen = new Set(), featured = Object.fromEntries(PARTS.filter(p => p.h).map(p => [p.h, p]));
    CAT = [];
    j.rows.forEach(([id, h, b, t, pr, ci, fi, img, inStock, d, cmp, q], ri) => {
      id = id || 'h:' + h; const pic = /^https?:/.test(img) ? img : j.cdn + img;
      const fits = fi === '*' ? '*' : fi.map(k => j.veh[k]); // '*' = the store marks it as fitting every car
      // a featured part keeps its short name and studio photo; everything else about it is the store's
      let p = featured[h];
      if (p) { p.fits = fits; p.price = pr; }
      else { p = ALL[id] || (ALL[id] = { id, remote: true }); Object.assign(p, { h: h || id, brand: b, title: t, price: pr, cat: j.cats[ci], fits, img: pic + '?width=600', remote: true }); }
      if (seen.has(p.id)) return;
      if (/mirror folding|folding module/i.test(t || p.title || '')) p.cat = 'Accessories'; // iilumo: folding modules are accessories
      if (PHOTO_SWAP[h]) p.img = src(PHOTO_SWAP[h][0]);
      p.noimg = !img && !PHOTO_SWAP[h]; if (p.noimg) p.img = src('noimg.svg'); // the store has no photo for it: a clean tile, never a broken image
      p.date = d; p.compare = cmp || 0; p.gone = false; setStock(p.id, inStock, q);
      p.pt = (j.types && j.types[ri]) || '';
      p.sku = (j.skus && j.skus[ri]) || ''; p.sku.split(/[,\s]+/).forEach(k => k && SKU.set(k.toUpperCase(), p));
      CAT.push(p); seen.add(p.id);
    });
    // a featured part the store no longer sells is dropped everywhere, the build included
    PARTS.forEach(p => { if (!seen.has(p.id)) p.gone = true; });
    if (build.some(id => ALL[id] && ALL[id].gone)) { build = build.filter(id => !(ALL[id] && ALL[id].gone)); renderBuild(); }
    CAT_HOOKS.forEach(f => { try { f(); } catch (e) {} });
    return CAT;
  }).catch(() => { catLoading = null; return CAT = CAT || []; }));

  // filter state
  const F = { veh: null, cats: new Set(), brands: new Set(), stock: new Set(), min: null, max: null, sort: 'featured', q: '', type: '', liveQ: null, live: new Set() };
  let shown = 24;
  const fitsCar = (p, v) => !v || p.fits === '*' || p.fits.includes(v);
  // a pasted SKU shows just that part, whatever car or filters are set
  const pass = (p, skip) => (sk => sk ? p === sk : null)(F.q && skuHit(F.q)) ?? (fitsCar(p, F.veh) && (!F.only || F.only.has(p.h))
    && (skip === 'cat' || !F.cats.size || F.cats.has(p.cat))
    && (skip === 'brand' || !F.brands.size || F.brands.has(p.brand))
    && (skip === 'stock' || !F.stock.size || F.stock.has(stockOf(p.id)))
    && (!F.type || (p.pt || '').toLowerCase() === F.type)
    && (F.min == null || p.price >= F.min) && (F.max == null || p.price <= F.max)
    && (!F.q || (F.liveQ === F.q && F.live.has(p)) || (F.qLoose ? qClose(p, F.q) : qMatch(p, F.q)))); // words in any order ("g87 drl"); close matches when nothing has every word; anything Shopify's own search finds
  const isFeatured = p => !p.remote && /^p\d+$/.test(p.id);
  const SORTS = {
    // sold out goes last; then the featured parts, then what's on the shelf before what is ordered in, dearest first
    featured: (a, b) => (stockOf(a.id) === 'out') - (stockOf(b.id) === 'out') || !!a.noimg - !!b.noimg || !!b.tag - !!a.tag || isFeatured(b) - isFeatured(a) || (stockOf(a.id) === 'preorder') - (stockOf(b.id) === 'preorder') || b.price - a.price,
    low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price,
    az: (a, b) => (a.brand + a.title).localeCompare(b.brand + b.title), new: (a, b) => (b.date || '').localeCompare(a.date || '')
  };
  const facet = (key, skip, label) => {
    const counts = {};
    CAT.forEach(p => { if (pass(p, skip)) { const k = key(p); counts[k] = (counts[k] || 0) + 1; } });
    return counts;
  };
  const listHTML = (name, counts, set, opts = {}) => {
    const keys = Object.keys(counts).sort((a, b) => opts.order ? opts.order.indexOf(a) - opts.order.indexOf(b) : counts[b] - counts[a]);
    [...set].forEach(k => { if (!keys.includes(k)) keys.push(k); });
    return keys.map((k, i) => `<label class="fl${i >= (opts.limit || 99) ? ' fl--more' : ''}"><input type="checkbox" data-f="${name}" value="${escH(k)}"${set.has(k) ? ' checked' : ''}><span>${escH(opts.label ? opts.label(k) : k)}</span><b>${counts[k] || 0}</b></label>`).join('');
  };
  // All parts: the same Make, then Model, then Generation lists as the home finder (each opens the next by itself).
  // A make alone shows every part; picking the generation filters to that car and saves it to My garage.
  const pvCarSelects = () => {
    const mk = $('#pvMake'), md = $('#pvModel'), gn = $('#pvYear'), clr = $('#pvCarClear');
    const makes = [...new Set(Object.values(VEHICLES).map(v => v[0]))].sort();
    const keep = mk.value;
    mk.innerHTML = '<option value="">All makes</option>' + makes.map(m => `<option>${m}</option>`).join(''); mk.value = keep;
    const fillMd = () => {
      const was = md.value;
      md.innerHTML = `<option value="">${mk.value ? 'All models' : 'Model'}</option>` + [...new Set(Object.keys(VEHICLES).filter(id => VEHICLES[id][0] === mk.value).map(id => carSplit(id)[0]))]
        .sort((x, y) => x.localeCompare(y, 'en', { numeric: true })).map(m => `<option>${escF(m)}</option>`).join('');
      md.disabled = !mk.value; md.value = was;
    };
    const fillGn = () => {
      gn.innerHTML = '<option value="">Generation</option>';
      if (md.value) Object.keys(VEHICLES).filter(id => VEHICLES[id][0] === mk.value && carSplit(id)[0] === md.value).forEach(id => {
        const g = carSplit(id)[1] || 'All generations', note = genNote(id), o = opt(id, note ? `${g} · ${note}` : g);
        o.dataset.short = g; if (note) o.dataset.note = note; gn.append(o);
      });
      gn.disabled = !md.value;
    };
    const sync = () => {
      if (F.veh && VEHICLES[F.veh]) { mk.value = VEHICLES[F.veh][0]; fillMd(); md.value = carSplit(F.veh)[0]; fillGn(); gn.value = F.veh; }
      else { fillMd(); fillGn(); }
      clr.hidden = !(mk.value || F.veh); syncPickers();
    };
    if (!pvCarSelects.ready) {
      pvCarSelects.ready = true;
      const [pk, pm, pg] = [[mk, 'Make'], [md, 'Model'], [gn, 'Generation']].map(([el, l]) => picker(el, l));
      const save = id => { F.veh = id; setVehicle(id, 0, false); toast(`Saved ${modelName(id)} to My garage`); };
      mk.onchange = () => { F.veh = null; md.value = ''; sync(); renderParts(true); if (mk.value) setTimeout(() => pm.open(), 160); };
      md.onchange = () => {
        F.veh = null; fillGn();
        const gens = [...gn.options].filter(o => o.value);
        if (md.value && gens.length === 1) save(gens[0].value); // one generation only: picked for them
        sync(); renderParts(true);
        if (md.value && gens.length > 1) setTimeout(() => pg.open(), 160);
      };
      gn.onchange = () => { if (gn.value) save(gn.value); else F.veh = null; sync(); renderParts(true); };
      clr.onclick = () => { F.veh = null; mk.value = ''; md.value = ''; if (vehicle) resetFinder(); sync(); renderParts(true); pk.open(); };
    }
    pvCarSelects.sync = sync; sync();
  };
  const renderParts = resetPage => {
    if (!CAT) return;
    if (resetPage) shown = 24;
    if (F.q && F.liveQ !== F.q) { const q = F.q; liveSearch(q).then(({ list, exact }) => { if (F.q !== q) return; F.liveQ = q; F.live = new Set(exact ? [exact] : list); renderParts(); }); }
    F.qLoose = false; if (F.q && !CAT.some(p => pass(p))) F.qLoose = true;
    const list = CAT.filter(p => pass(p)).sort(F.q && F.sort === 'featured' ? (qs => (a, b) => qs(b) - qs(a) || SORTS.featured(a, b))((m => p => m.has(p) ? m.get(p) : (m.set(p, qScore(p, F.q)), m.get(p)))(new Map())) : SORTS[F.sort]);
    const carTxt = F.veh ? (vehicle && vehicle.id === F.veh ? vName(F.veh, vehicle.year) : `${VEHICLES[F.veh][0]} ${VEHICLES[F.veh][1]}`) : '';
    $('#pvCount').textContent = `${list.length.toLocaleString()} part${list.length === 1 ? '' : 's'}${carTxt ? ' for your ' + carTxt : ''}`;
    $('#pvGrid').innerHTML = list.length ? list.slice(0, shown).map(card).join('') : `<div class="empty">No parts match yet. <button class="link" data-pv-reset>Clear filters</button> or call <a href="tel:0483939304">our team</a> and we'll source it.</div>`;
    $('#pvMore').hidden = shown >= list.length;
    $('#pvShown').textContent = list.length ? `Showing ${Math.min(shown, list.length)} of ${list.length.toLocaleString()}` : '';
    // facets (counts respect every other active filter)
    $('#fCat').innerHTML = listHTML('cats', facet(p => p.cat, 'cat'), F.cats);
    $('#fBrand').innerHTML = listHTML('brands', facet(p => p.brand, 'brand'), F.brands, { limit: 8 });
    $('#fStock').innerHTML = listHTML('stock', facet(p => stockOf(p.id), 'stock'), F.stock, { order: ['in', 'preorder', 'special', 'out'], label: k => STOCK_TXT[k] });
    $('#fBrandMore').hidden = $$('#fBrand .fl--more').length === 0;
    // active chips
    const chips = [];
    if (F.veh) chips.push(['veh', '', carTxt]);
    F.cats.forEach(c => chips.push(['cats', c, c]));
    F.brands.forEach(b => chips.push(['brands', b, b]));
    F.stock.forEach(k => chips.push(['stock', k, STOCK_TXT[k]]));
    if (F.min != null || F.max != null) chips.push(['price', '', `${F.min != null ? money(F.min) : '$0'} to ${F.max != null ? money(F.max) : 'any'}`]);
    if (F.q) chips.push(['q', '', `“${F.q}”`]);
    if (F.type) chips.push(['type', '', (CAT.find(p => (p.pt || '').toLowerCase() === F.type) || {}).pt || F.type]);
    $('#pvChips').innerHTML = chips.map(([k, v, t]) => `<button class="achip" data-chip="${k}" data-v="${escH(v)}">${escH(t)}<i>&times;</i></button>`).join('') + (chips.length > 1 ? '<button class="link" data-pv-reset>Clear all</button>' : '');
    $('#pvApply').textContent = `Show ${list.length.toLocaleString()} result${list.length === 1 ? '' : 's'}`;
    $('#pvFCount').textContent = chips.length ? chips.length : '';
    $('#pvFCount').hidden = !chips.length;
    // keep the URL shareable
    const q = new URLSearchParams();
    if (F.veh) q.set('car', F.veh); if (F.cats.size) q.set('cat', [...F.cats].join(',')); if (F.brands.size) q.set('brand', [...F.brands].join(','));
    if (F.stock.size) q.set('stock', [...F.stock].join(',')); if (F.sort !== 'featured') q.set('sort', F.sort); if (F.q) q.set('q', F.q); if (F.type) q.set('type', F.type);
    const h = '#/parts' + (q.toString() ? '?' + q : '');
    if (location.hash !== h) history.replaceState(null, '', h);
  };
  const readPartsQuery = () => {
    const q = new URLSearchParams((location.hash.split('?')[1] || ''));
    F.veh = q.get('car') && VEHICLES[q.get('car')] ? q.get('car') : (vehicle ? vehicle.id : null);
    F.cats = new Set((q.get('cat') || '').split(',').filter(Boolean)); F.brands = new Set((q.get('brand') || '').split(',').filter(Boolean));
    F.stock = new Set((q.get('stock') || '').split(',').filter(Boolean)); F.sort = q.get('sort') || 'featured'; F.q = (q.get('q') || '').toLowerCase(); F.type = (q.get('type') || '').toLowerCase();
    if (PAGE_T === 'search' && !F.q && window.cx.terms) F.q = String(window.cx.terms).toLowerCase(); // Shopify search page
    $('#pvSort').value = F.sort; $('#pvSearch').value = F.q; sxSync($('#pvSearch'));
  };
  // Shopify collection pages: the All parts view, limited to that collection's products (new products are added from the store)
  const collectionOnly = async h => {
    await loadCatalog();
    const byH = {}; Object.values(ALL).forEach(p => { if (p.h) byH[p.h] = p; });
    const set = new Set();
    for (let page = 1; page <= 8; page++) {
      const r = await fetch(`${ROOT}collections/${h}/products.json?limit=250&page=${page}`).then(x => x.json()).catch(() => ({ products: [] }));
      (r.products || []).forEach(x => {
        set.add(x.handle);
        if (!byH[x.handle]) {
          const v = x.variants.find(y => y.available) || x.variants[0] || {}, id = 'h:' + x.handle;
          ALL[id] = byH[x.handle] = { id, h: x.handle, brand: x.vendor, title: x.title, price: +v.price || 0, cat: 'Accessories', fits: '*', img: x.images[0] ? x.images[0].src + '?width=600' : '', remote: true, date: (x.published_at || '').slice(0, 10).replace(/-/g, '') };
          if (!x.variants.some(y => y.available)) QTY[id] = 0;
          CAT.push(ALL[id]);
        }
      });
      if (!r.products || r.products.length < 250) break;
    }
    return set;
  };
  const openParts = async () => {
    $('#pvGrid').innerHTML = '<div class="pv__loading"><i></i><i></i><i></i></div>';
    readPartsQuery();
    if (PAGE_T === 'collection' && window.cx.collection && window.cx.collection !== 'all' && !F.only) F.only = await collectionOnly(window.cx.collection);
    await loadCatalog();
    pvCarSelects(); renderParts(true);
  };
  // filter events
  $('#viewParts').addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.f) { const set = F[t.dataset.f]; t.checked ? set.add(t.value) : set.delete(t.value); renderParts(true); }
    if (t.id === 'pvSort') { F.sort = t.value; renderParts(true); }
    if (t.id === 'pvMin' || t.id === 'pvMax') { F.min = $('#pvMin').value ? +$('#pvMin').value : null; F.max = $('#pvMax').value ? +$('#pvMax').value : null; renderParts(true); }
  });
  let qT;
  $('#pvSearch').addEventListener('input', e => { clearTimeout(qT); qT = setTimeout(() => { F.q = e.target.value.trim().toLowerCase(); renderParts(true); }, 180); });
  $('#viewParts').addEventListener('click', e => {
    const c = e.target.closest('[data-chip]');
    if (c) {
      const k = c.dataset.chip, v = c.dataset.v;
      if (k === 'veh') F.veh = null; else if (k === 'price') { F.min = F.max = null; $('#pvMin').value = $('#pvMax').value = ''; } else if (k === 'q') { F.q = ''; $('#pvSearch').value = ''; sxSync($('#pvSearch')); } else if (k === 'type') F.type = ''; else F[k].delete(v);
      pvCarSelects.sync(); renderParts(true);
    }
    if (e.target.closest('[data-pv-reset]') || e.target.closest('#pvReset')) {
      F.veh = null; F.cats.clear(); F.brands.clear(); F.stock.clear(); F.min = F.max = null; F.q = ''; F.type = '';
      $('#pvMin').value = $('#pvMax').value = $('#pvSearch').value = ''; sxSync($('#pvSearch')); pvCarSelects.sync(); renderParts(true);
    }
    if (e.target.closest('#pvMore')) { shown += 24; renderParts(); }
    if (e.target.closest('#fBrandMore')) { $('#fBrand').classList.toggle('show-all'); e.target.closest('#fBrandMore').textContent = $('#fBrand').classList.contains('show-all') ? 'Show fewer' : 'Show all brands'; }
    if (e.target.closest('[data-pv-garage]')) { const g = garage[+e.target.closest('[data-pv-garage]').dataset.pvGarage]; F.veh = g.id; setVehicle(g.id, g.year, false); pvCarSelects.sync(); renderParts(true); }
    if (e.target.closest('#pvFOpen')) setDrawer(true);
    if (e.target.closest('#pvFClose') || e.target.closest('#pvApply') || e.target === $('#pvScrim')) setDrawer(false);
  });
  const setDrawer = open => { $('#viewParts').classList.toggle('filters-open', open); document.body.classList.toggle('locked', open); };

  // full product page = the same product layout, placed on the page instead of in the pop-up
  const pdpCard = $('.pdp__card');
  const openProductPage = async id => {
    id = decodeURIComponent(id);
    if (!ALL[id]) await loadCatalog();
    if (!ALL[id]) { location.hash = '#/parts'; return; }
    await ensureDetail(id);
    if (!pdpEl.hidden) { pdpEl.classList.remove('open'); pdpEl.hidden = true; document.body.classList.remove('locked'); }
    $('#ppSlot').appendChild(pdpCard); pdpCard.classList.add('pdp__card--page');
    openPdpNow(id, true);
    scrollTo(0, 0);
    const p = ALL[id];
    $('#ppCrumbs').innerHTML = `<a href="#/">Home</a><span>/</span><a href="#/parts">Parts</a><span>/</span><a href="#/parts?cat=${encodeURIComponent(p.cat)}">${escH(p.cat)}</a><span>/</span><b>${escH(p.title)}</b>`;
    document.title = `${(PDP[id] && PDP[id].full) || p.title} | iilumolab`;
    // more parts like this, for the same car where possible
    await loadCatalog();
    const v = vehicle && fitsCar(p, vehicle.id) ? vehicle.id : (p.fits !== '*' ? p.fits[0] : null);
    const rel = CAT.filter(x => x.id !== id && fitsCar(x, v) && (x.cat === p.cat || x.brand === p.brand)).slice(0, 8);
    $('#ppRelTitle').textContent = v ? `More for the ${VEHICLES[v][0]} ${VEHICLES[v][1]}` : 'You might also like';
    $('#ppRel').innerHTML = rel.map(card).join('');
    $('#ppRelWrap').hidden = !rel.length;
  };
  const leaveProductPage = () => {
    if (pdpCard.parentElement !== pdpEl) { pdpCard.classList.remove('pdp__card--page'); pdpEl.appendChild(pdpCard); }
    document.title = HOME_TITLE;
  };

  const showView = name => {
    if (name !== 'page') document.documentElement.classList.remove('lp-dark');
    if (current === 'product' && name !== 'product') leaveProductPage();
    if (name !== 'page' && name !== 'product') document.title = name === 'parts' && (PAGE_T === 'collection' || PAGE_T === 'search') ? PAGE_TITLE : name === 'parts' ? 'All parts | iilumolab' : HOME_TITLE;
    Object.entries(views).forEach(([k, el]) => { el.hidden = k !== name; });
    const inner = name !== 'home' || SECTION_PAGE; // an inside page: solid header, rises in
    document.body.classList.toggle('on-view', inner);
    $('#garagePanel') && !$('#garagePanel').hidden && garageBtn.click();
    if (menu.classList.contains('is-open')) setMenu(false);
    current = name;
    onScroll();
    if (inner && !reduce) views[name].animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)' });
  };
  // Shopify templates: the real address opens the matching view (product, collection, search, page)
  if (PAGE_T !== 'index' && 'scrollRestoration' in history) history.scrollRestoration = 'manual'; // each page opens at the top
  const tplView = async () => {
    const c = window.cx;
    if (PAGE_T === 'product' && c.product) {
      showView('product'); scrollTo(0, 0); await loadCatalog();
      let p = Object.values(ALL).find(x => x.h === c.product);
      if (!p) { const d = c.productData || {}, id = 'h:' + c.product; p = ALL[id] = { id, h: c.product, brand: d.vendor || '', title: d.title || '', price: d.price || 0, cat: d.type || 'Parts', fits: '*', img: d.image || '', remote: true }; }
      openProductPage(p.id); return true;
    }
    if (PAGE_T === 'collection' || PAGE_T === 'search') {
      showView('parts'); scrollTo(0, 0);
      const t = PAGE_T === 'search' ? (c.terms ? `Results for “${c.terms}”` : 'Search') : (c.collection === 'all' ? 'All parts' : c.collectionTitle);
      if (t) { $('#viewParts h1').textContent = t; const b = $('#viewParts .crumbs b'); if (b) b.textContent = t; }
      openParts(); return true;
    }
    if (PAGE_T === 'page' && c.page) { showView('page'); renderPage(c.page); scrollTo(0, 0); return true; }
    if (SECTION_PAGE) { showView('home'); scrollTo(0, 0); return true; }
    return false;
  };
  const route = () => {
    const h = location.hash;
    if (PAGE_T !== 'index' && (h === '' || h === '#')) { tplView(); return; }
    if (PAGE_T !== 'index' && h === '#/') { location.href = ROOT; return; }
    if (h.startsWith('#/parts')) { const was = current; showView('parts'); if (was !== 'parts') scrollTo(0, 0); openParts(); }
    else if (h.startsWith('#/product/')) { showView('product'); scrollTo(0, 0); openProductPage(h.slice(10)); }
    else if (h.startsWith('#/pages/')) {
      const [pg, qs] = h.slice(8).split('?'); showView('page'); scrollTo(0, 0); renderPage(decodeURIComponent(pg));
      const reel = new URLSearchParams(qs || '').get('reel'), f = reel && $(`.lp-reel[data-ig="${CSS.escape(reel)}"]`);
      if (f) { f.classList.add('is-pick'); setTimeout(() => glide(f), reduce ? 0 : 350); }
    }
    else if (h === '#/brands' || h.startsWith('#/brands/')) { showView('page'); scrollTo(0, 0); renderBrands(decodeURIComponent(h.slice(9))); }
    else if (h === '#/' || h === '' || h === '#') { const was = current; showView('home'); if (was !== 'home') scrollTo(0, 0); }
  };
  addEventListener('hashchange', route);
  // links to home sections from a parts / product page: go home first, then glide
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (PAGE_T !== 'index' && id.length > 1 && !id.startsWith('#/') && !a.hasAttribute('data-book') && !document.querySelector(id)) { e.preventDefault(); e.stopImmediatePropagation(); location.href = ROOT + id; return; }
    if (current === 'home') return;
    if (id.startsWith('#/') || a.hasAttribute('data-book') || !document.querySelector(id) || !views.home.contains(document.querySelector(id))) return;
    e.preventDefault(); e.stopImmediatePropagation();
    history.pushState(null, '', '#/'); showView('home'); scrollTo(0, 0);
    requestAnimationFrame(() => id === '#finder' ? goFinder() : glide(id));
  }, true);
  // the logo always goes home: from an inside page it opens the home page at the top, on the home page it glides back up
  const logo = $('.top .brand');
  if (logo) logo.addEventListener('click', e => {
    e.preventDefault();
    if (PAGE_T !== 'index') { location.href = ROOT; return; }
    if (current !== 'home') { location.hash = '#/'; scrollTo(0, 0); }
    else scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  });
  // close button on the full product page goes back
  $('#pdpClose').addEventListener('click', e => { if (current === 'product') { e.stopImmediatePropagation(); history.length > 1 ? history.back() : (location.hash = '#/parts'); } }, true);

  /* ---------- Init ---------- */
  'requestIdleCallback' in window ? requestIdleCallback(() => loadCatalog(), { timeout: 4000 }) : setTimeout(() => loadCatalog(), 2500); // the one-time offer and search pick from the full catalogue
  renderBuild();
  updateVehicleUI();
  if (vehicle) { setVehicle(vehicle.id, vehicle.year, false); }
  route();
})();
