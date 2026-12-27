(() => {
  const doc = document.documentElement;
  doc.classList.add('js');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const isReduced = () => reduceMQ.matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const themeBtn = $('#theme-btn'), themeMeta = $('#theme-meta');
  let activeVT = null, fallbackTimer = 0, prewarmed = false;
  const setMetaTheme = (dark) => {
    if (themeMeta) themeMeta.content = dark ? '#151513' : '#F8F8F6';
  };
  function updateSwatches() {
    const style=getComputedStyle(doc);
    $$('[data-value]').forEach(el=>el.textContent=style.getPropertyValue('--'+el.dataset.value).trim());
  }
  const syncThemeUI = (t, updateMeta = true) => {
    const dark = t === 'dark';
    doc.dataset.theme = t;
    if (updateMeta) setMetaTheme(dark);
    if (location.hash==='#system') updateSwatches();
    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', String(dark));
      themeBtn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    }
  };
  syncThemeUI(doc.dataset.theme === 'dark' ? 'dark' : 'light');
  const releaseVTState = (dark) => {
    doc.classList.remove('vt-active');
    prewarmed = false;
    setMetaTheme(dark);
  };
  const prewarmVT = () => {
    if (isReduced() || typeof document.startViewTransition !== 'function' || activeVT || prewarmed) return;
    prewarmed = true;
    doc.classList.add('vt-active');
  };
  const cancelPrewarm = () => {
    if (!prewarmed || activeVT) return;
    prewarmed = false;
    doc.classList.remove('vt-active');
  };
  let requestedTheme = doc.dataset.theme;
  const toggleTheme = () => {
    if (!activeVT) requestedTheme = doc.dataset.theme;
    const next = requestedTheme === 'dark' ? 'light' : 'dark';
    requestedTheme = next;
    try { localStorage.setItem('ac-v7-theme', next); } catch {}
    if (isReduced()) { cancelPrewarm(); syncThemeUI(next); return; }
    const rect = themeBtn.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const vw = Math.max(innerWidth, window.visualViewport ? window.visualViewport.width : 0);
    const vh = Math.max(innerHeight, window.visualViewport ? window.visualViewport.height : 0);
    const r = Math.ceil(Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y))) + 2;
    if (typeof document.startViewTransition === 'function') {
      if (activeVT) { try { activeVT.skipTransition(); } catch {} activeVT = null; }
      if (!prewarmed) {
        doc.classList.add('vt-active');
      }
      prewarmed = false;
      const vt = document.startViewTransition(() => syncThemeUI(next, false));
      activeVT = vt;
      vt.ready.then(() => {
        doc.animate(
          { clipPath: [`circle(1px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`, `circle(${r}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`] },
          { duration: 500, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both', pseudoElement: '::view-transition-new(root)' }
        );
      }).catch(() => {});
      vt.finished.finally(() => {
        if (activeVT !== vt) return;
        activeVT = null;
        requestAnimationFrame(() => releaseVTState(doc.dataset.theme === 'dark'));
      });
    } else {
      cancelPrewarm();
      clearTimeout(fallbackTimer);
      doc.classList.add('theme-fallback');
      requestAnimationFrame(() => {
        syncThemeUI(next, true);
        fallbackTimer = setTimeout(() => doc.classList.remove('theme-fallback'), 290);
      });
    }
  };
  if (themeBtn) {
    themeBtn.addEventListener('pointerdown', prewarmVT, { passive: true });
    themeBtn.addEventListener('pointercancel', cancelPrewarm, { passive: true });
    themeBtn.addEventListener('pointerleave', cancelPrewarm, { passive: true });
    themeBtn.addEventListener('click', toggleTheme);
  }
  const footEngrave = $('.foot-engrave'), footLit = $('.foot-engrave-lit'), footEl = $('.foot');
  if (footEngrave && footLit && footEl && finePointer) {
    const HOME_X = 50, HOME_Y = 62;
    let cx = HOME_X, cy = HOME_Y, tx = HOME_X, ty = HOME_Y;
    let hovering = false, rafId = 0;
    const applySpot = () => {
      footLit.style.setProperty('--ex', `${cx.toFixed(2)}%`);
      footLit.style.setProperty('--ey', `${cy.toFixed(2)}%`);
    };
    applySpot();
    const tick = () => {
      const k = hovering ? 0.14 : 0.042;
      cx += (tx - cx) * k;
      cy += (ty - cy) * k;
      if (Math.abs(tx - cx) < 0.06 && Math.abs(ty - cy) < 0.06) {
        cx = tx; cy = ty; applySpot(); rafId = 0; return;
      }
      applySpot();
      rafId = requestAnimationFrame(tick);
    };
    const startLoop = () => {
      if (isReduced()) { cx = tx; cy = ty; applySpot(); return; }
      if (!rafId) rafId = requestAnimationFrame(tick);
    };
    footEl.addEventListener('pointermove', (e) => {
      const r = footEngrave.getBoundingClientRect();
      hovering = true;
      tx = clamp((e.clientX - r.left) / Math.max(1, r.width)) * 100;
      ty = clamp((e.clientY - r.top) / Math.max(1, r.height)) * 100;
      startLoop();
    }, { passive: true });
    footEl.addEventListener('pointerleave', () => {
      hovering = false;
      tx = HOME_X; ty = HOME_Y;
      startLoop();
    }, { passive: true });
  }

  addEventListener('storage', e => {
    if (e.key === 'ac-v7-theme' && e.newValue) syncThemeUI(e.newValue);
  });
  addEventListener('pageshow', () => {
    try {
      const saved = localStorage.getItem('ac-v7-theme');
      if (saved) syncThemeUI(saved);
    } catch {}
  });

  // Each photograph belongs to a named work or to a documented part of the build.
  const projects = [
    ['shatabdi','Shatabdi Samaroh','Stage design','The central arch frames the speaker. Along the wings, smaller arches repeat the same carved detail. The workshop photographs show the ornament taking colour while the scaffolding is still in place.',[
      ['work-ceremonial','Shatabdi Samaroh 2026, the completed stage'],
      ['process-7','Painting the arches from the scaffold'],
      ['process-8','The central arch under the stage lights'],
      ['hero','A wider view from the hall']]],
    ['temple','Temple at dusk','Architecture','Light picks out the carved columns and the tower against the evening sky.',[['work-temple','Temple facade and illuminated colonnade']]],
    ['mahakumbh','Mahakumbh','Architecture','The central opening leads into the grounds. A second view from above shows the scale of the entrance against the rows of tents beyond.',[['work-gateway','The entrance gateway'],['work-campus','The campus seen from above']]],
    ['relief','Narrative relief','Sculpture','The figures project from a shallow background. Fine branches and leaves frame the scene in relief.',[['work-sculpture','Narrative relief panel']]],
    ['leaf','Steel leaf','Public art','The cut edges of a weathered steel leaf leave the sky visible between its ribs.',[['metal-leaf','Freestanding steel sculpture by the water']]],
    ['mural','Sant Haridas Ji','Wall art','The forest scene spans the reception wall. Its figures sit at opposite ends of a clearing.',[['work-mural','Reception mural of Sant Haridas Ji']]],
    ['palace','Illuminated palace','Architecture','A white palace facade with a central passage, a row of balconies and a pair of domed pavilions.',[['work-illuminated','Palace facade at night']]],
    ['ocean','Underwater stage','Stage design','Blue light connects the sculptural forms across the stage. A closer view shows the modelling of the shell and the figure beside it.',[['work-theme-stage','The stage seen from the audience'],['work-theme','Figure and conch shell']]],
    ['steelwall','Backlit steel wall','Public art','A line of light runs between the overlapping edges of the wall panels.',[['metal-wall','Backlit steel wall']]],
    ['mahelav','Mahelav Mandir','Architecture','A gateway for Rajat Jayanti Mahotsav. The central spire rises above the Gujarati inscription.',[['work-cultural','Mahelav Mandir Rajat Jayanti Mahotsav gateway']]],
    ['stone','Sculpted backdrop','Stage design','A large carved face rises behind the seated speaker, with smaller figures to either side.',[['work-thematic','Devotional stage and sculpted backdrop']]],
    ['pillars','Illuminated pillars','Public art','Cut patterns cast light through a group of freestanding metal pillars.',[['metal-totems','Outdoor metal pillars at dusk']]],
    ['colour','Sculptural wall art','Wall art','Bright, raised shapes cast small shadows across the wall. A second study brings the same intensity of colour to a face.',[['work-wallart','Two contemporary wall pieces'],['work-objects','Painted sculptural face']]],
    ['arch','Stone arch stage','Stage design','A carved lintel and two columns frame a view into the stage. The audience gives a sense of the scale.',[['work-stagecraft','A performance beneath the arch']]],
    ['canopy','Under the canopy','Stage design','The striped canopy picks up the colours of the floral arch and the carved pavilions below.',[['work-devotional','Devotional stage beneath a striped canopy']]],
    ['portrait','Terracotta portrait','Sculpture','The close view shows how the curls of the hair and beard have been shaped around the eyes and brow.',[['work-sculpture-face','Detail of a terracotta face']]]
  ].map(([id,title,kind,description,photos])=>({id,title,kind,description,photos}));
  const making = [
    ['Drawing','We start with an elevation to set out the openings, the shape of the facade and the positions of the domes.',[['design-cad','Facade elevation'],['process-1','The supporting frame']]],
    ['Assembly','The crew fits the panels to the structure. Sections that are too large to handle at height are finished on the ground.',[['process-2','Fixing the facade panels'],['process-3','Dome sections beside the gateway']]],
    ['Installation','A crane lifts the shikhara into position. After dark, the crew can see how the light falls on the finished surface.',[['process-6','Lifting the shikhara'],['process-4','Lighting check on site']]],
    ['Stage finish','For Shatabdi Samaroh, the crew painted the ornament from the scaffold before the stage lights came on.',[['process-7','Painting the ornament'],['process-8','The finished stage']]]
  ];
  const base = 'assets/img/';
  const path = (slug,ext='webp') => base + slug + '.' + ext;
  function picture([slug,alt],size='50vw',priority=false) {
    const [w,h,sm] = dimensions[slug];
    return `<picture><source type="image/avif" srcset="${path(slug+'-sm','avif')} ${sm}w, ${path(slug,'avif')} ${w}w" sizes="${size}"><img width="${w}" height="${h}" src="${path(slug)}" alt="${alt}" draggable="false" ${priority?'fetchpriority="high"':'loading="lazy"'} decoding="async"></picture>`;
  }
  let viewer;
  function openPhotos(photos,index,trigger) {
    const dataSource=photos.map(([name,alt])=>({
      src:path(name),alt,width:dimensions[name][0],height:dimensions[name][1],
      msrc:path(name+'-thumb')
    }));
    const ps=new PhotoSwipe({dataSource,index,bgOpacity:.97,loop:photos.length>2,
      indexIndicatorSep:' of ',showHideAnimationType:isReduced()?'none':'zoom',
      showAnimationDuration:260,hideAnimationDuration:200,returnFocus:true,
      padding:{top:56,bottom:64,left:12,right:12}});
    viewer=ps;
    ps.addFilter('thumbEl',(el,item,i)=>i===index?trigger.querySelector('img'):null);
    ps.on('uiRegister',()=>ps.ui.registerElement({name:'caption',order:9,isButton:false,appendTo:'root',
      onInit:el=>{const sync=()=>{el.textContent=dataSource[ps.currIndex]?.alt||'';};ps.on('change',sync);sync();}
    }));
    ps.on('destroy',()=>{viewer=null;});
    ps.init();
  }
  function mountPhotos(el,photos) {
    el.innerHTML=photos.map((photo,i)=>`<figure><button class="zoom" aria-label="Enlarge: ${photo[1]}">${picture(photo,el.id==='frames'?'92vw':'(max-width:760px) 46vw, 35vw',i===0 && el.id==='frames')}<span aria-hidden="true">+</span></button><figcaption>${photo[1]}</figcaption></figure>`).join('');
    $$('button',el).forEach((b,i)=>b.onclick=()=>openPhotos(photos,i,b));
  }

  const modes=$$('.modes button'), directory=$('#directory'), viewport=$('.viewport');
  const filter=$('#filter'), choices=$('#choices');
  let mode='gallery', category='All work', active=projects[0], list=projects, slider;
  const link=p=>'#project/'+p.id;
  function updateCaption() {
    const index=slider.selectedScrollSnap();
    fillWindow(index);
    active=list[index];
    $('#kind').textContent=active.kind;
    $('#selected').textContent=active.title;
    $('#open').href=$('#selected').href=link(active);
    $('#counter').textContent=(index+1)+' of '+list.length;
    slider.slideNodes().forEach((slide,i)=>{
      slide.classList.toggle('current',i===index);
      slide.tabIndex=i===index?0:-1;
      slide.setAttribute('aria-label',(i===index?'Open ':'Select ')+list[i].title);
    });
    const film=$('.film');
    const selected=film.children[index];
    for(const thumb of film.children) thumb.setAttribute('aria-pressed',String(thumb===selected));
    film.scrollTo({left:selected.offsetLeft-(film.clientWidth-selected.offsetWidth)/2,behavior:isReduced()?'instant':'smooth'});
    $('#prev').disabled=!slider.canScrollPrev();
    $('#next').disabled=!slider.canScrollNext();
  }
  const step=d=>{
    if (!slider) return;
    if (d>0) slider.scrollNext(isReduced()); else slider.scrollPrev(isReduced());
  };
  $('#prev').onclick=()=>step(-1);
  $('#next').onclick=()=>step(1);
  viewport.onkeydown=e=>{
    if (['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault();viewport.focus({preventScroll:true});step(e.key==='ArrowRight'?1:-1);
    }
  };
  // Reserve the correct aspect ratio before decoding. Load full photographs near
  // the current item and use the already cached thumbnail for long jumps.
  function loadSlide(i) {
    const el=slider.slideNodes()[i];
    const template=$('template',el);
    if(template) el.replaceChildren(template.content);
  }
  function fillWindow(index) {
    const n=list.length;
    for(const delta of [-1,0,1]) loadSlide((index+n+delta)%n);
    slider.slidesInView().forEach(loadSlide);
  }
  function gallery() {
    const start=list.indexOf(active);
    $('.film').innerHTML=list.map((p,i)=>`<button aria-label="Show ${p.title}" data-at="${i}"><img alt="" src="${path(p.photos[0][0]+'-thumb')}"></button>`).join('');
    $$('.film button').forEach((b,i)=>b.onclick=()=>slider.scrollTo(i,isReduced()));
    $('.track').innerHTML=list.map((p,i)=>{
      const [w,h]=dimensions[p.photos[0][0]];
      const ratio=w/h;
      const cover=picture(p.photos[0],`(max-width:760px) 84vw, ${Math.ceil(ratio*38)}vw`,i===start);
      const image=p.id==='shatabdi' ? cover.replace('<picture>','<picture><source media="(max-width:760px)" type="image/avif" srcset="assets/img/cover.avif"><source media="(max-width:760px)" srcset="assets/img/cover.webp">') : cover;
      return `<a href="${link(p)}" draggable="false" style="--ratio:${ratio};--portrait:${p.id==='shatabdi' ? .8 : ratio}" class="slide">${i===start ? image : `<img src="${path(p.photos[0][0]+'-thumb')}" alt="" draggable="false"><template>${image}</template>`}</a>`;
    }).join('');
    slider=EmblaCarousel(viewport,{align:'center',startIndex:start,loop:true,containScroll:false,
      duration:24,watchFocus:false});
    slider.on('slidesInView',()=>slider.slidesInView().forEach(loadSlide));
    slider.on('select',updateCaption).on('reInit',updateCaption);
    slider.slideNodes().forEach((a,i)=>a.onclick=e=>{
      if (slider.selectedScrollSnap()!==i) {e.preventDefault();slider.scrollTo(i,isReduced());}
    });
    updateCaption();
  }
  // Divide the catalogue into rows with similar heights. Fit every image at
  // its own aspect ratio, keeping the reading order intact at every breakpoint.
  function layoutGrid() {
    if(mode!=='grid' || $('#work').hidden)return;
    const style=getComputedStyle(directory);
    const width=directory.getBoundingClientRect().width-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
    const gap=parseFloat(style.columnGap);
    const items=$$('.entry',directory);
    const ratios=list.map(p=>{const [w,h]=dimensions[p.photos[0][0]];return w/h;});
    const target=width<580?1.8:width<960?2.9:4.15;
    const n=items.length, cost=Array(n+1).fill(Infinity), ends=[];
    cost[n]=0;
    for(let i=n-1;i>=0;i--) {
      let sum=0;
      for(let j=i;j<n && j<i+5;j++) {
        sum+=ratios[j];
        const scale=(width-gap*(j-i))/sum;
        if(j>i && scale*Math.min(...ratios.slice(i,j+1))<Math.min(140,width*.3))break;
        const score=(sum-target)**2+cost[j+1];
        if(score<cost[i]){cost[i]=score;ends[i]=j+1;}
      }
    }
    for(let i=0;i<n;i=ends[i]){
      const end=ends[i],sum=ratios.slice(i,end).reduce((a,b)=>a+b);
      const height=(width-gap*(end-i-1)-.5)/sum;
      for(let j=i;j<end;j++) {
        const w=height*ratios[j];
        items[j].style.width=w+'px';
        items[j].querySelector('source').sizes=Math.ceil(w)+'px';
      }
    }
  }
  let gridWidth;
  new ResizeObserver(entries=>{
    const width=entries[0].contentRect.width;
    if(width!==gridWidth){gridWidth=width;layoutGrid();}
  }).observe(directory);
  function displayWork() {
    slider?.destroy();slider=null;
    list=projects.filter(p=>category==='All work'||p.kind===category);
    if(!list.includes(active)) active=list[0];
    modes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    filter.firstElementChild.textContent=category;
    $$('#choices button').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===category)));
    $('#exhibit').hidden=mode!=='gallery';
    directory.hidden=mode==='gallery';
    if(mode==='gallery') {gallery();return;}
    directory.className=mode;
    directory.innerHTML=list.map(p=>`<a class="entry" href="${link(p)}" ${p===active?'aria-current="true"':''}>
      ${mode==='index'?`<img width="82" height="56" alt="" src="${path(p.photos[0][0]+'-thumb')}">`:picture(p.photos[0],'(max-width:760px) 45vw, 30vw')}
      <span>${p.title}</span><small>${p.kind}</small></a>`).join('');
    layoutGrid();
  }
  modes.forEach(b=>b.onclick=()=>{
    if (mode===b.dataset.mode) return;
    mode=b.dataset.mode; displayWork();
    if(!isReduced()) (mode==='gallery'?$('#exhibit'):directory).animate([{opacity:.3,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:210,easing:'cubic-bezier(.22,1,.36,1)'});
  });
  function pop(open) {
    choices.hidden=!open;filter.setAttribute('aria-expanded',String(open));
    if(open) $('button[aria-pressed=true]',choices).focus();
  }
  for(const kind of ['All work',...new Set(projects.map(p=>p.kind))]) {
    const b=document.createElement('button');b.textContent=kind;choices.append(b);
    b.onclick=()=>{category=kind;pop(false);filter.focus();displayWork();};
  }
  filter.onclick=()=>pop(choices.hidden);
  document.addEventListener('click',e=>{if(!e.target.closest('.selector')) pop(false);});
  $('.selector').onfocusout=e=>{if(!$('.selector').contains(e.relatedTarget))pop(false);};
  choices.onkeydown=e=>{
    if(e.key==='Escape') {pop(false);filter.focus();}
    if(['ArrowUp','ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const bs=$$('button',choices);
      bs[(bs.indexOf(e.target)+(e.key==='ArrowUp'?-1:1)+bs.length)%bs.length].focus();
    }
  };


  function project(p) {
    active=p;
    if(!list.includes(p)) category='All work';
    const nextList=list.includes(p)?list:projects;
    const next=nextList[(nextList.indexOf(p)+1)%nextList.length];
    const gateway=p.id==='mahakumbh';
    $('#project').innerHTML=`
      <a class="line-btn back" href="#work"><svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg>Back to work</a>
      <div class="lead ${gateway?'gateway':''}"><div><p class="eyebrow">${p.kind}</p><h1>${p.title}</h1>
      ${gateway?'<p class="deva" lang="hi">महाकुंभ</p>':''}</div><p>${p.description}</p></div>
      <div id="frames"></div>
      <div class="tail"><a class="action" href="${link(next)}">Next project</a><a href="#contact" class="line-btn">Discuss a project</a></div>`;
    mountPhotos($('#frames'),p.photos);
  }
  function studio() {
    if($('#making').children.length)return;
    for(const [title,copy,photos] of making) {
      const row=document.createElement('article');
      row.innerHTML=`<div><h2>${title}</h2><p>${copy}</p></div><div class="pair"></div>`;
      $('#making').append(row);
      mountPhotos($('.pair',row),photos);
    }
  }
  function contact() {
    if($('#numbers').children.length)return;
    const phones=['+91 91490 87019','+91 89795 06800'];
    $('#numbers').innerHTML=phones.map(phone=>{
      const digits=phone.replace(/\D/g,'');
      return `<div class="phone"><a href="tel:+${digits}">${phone}</a>
      <div class="tail"><a class="action" href="https://wa.me/${digits}" rel="noopener" target="_blank">WhatsApp</a><a class="line-btn" href="tel:+${digits}">Call</a>
      <button class="line-btn" data-copy="${phone}">Copy number</button></div></div>`;
    }).join('')+'<a class="line-btn" href="https://www.instagram.com/abhinavcreations/" target="_blank" rel="noopener">@abhinavcreations</a>';
    mountPhotos($('#art'),[['contact-art','Cow and calf beneath a tree, sculptural relief']]);
    let timer;
    $$('[data-copy]').forEach(btn=>btn.onclick=async()=>{
      const note=$('#notice');
      try{await navigator.clipboard.writeText(btn.dataset.copy);note.textContent='Number copied';}
      catch{note.textContent=btn.dataset.copy;}
      clearTimeout(timer);timer=setTimeout(()=>note.textContent='',2400);
    });
  }
  let previous, lastScroll=0;
  document.addEventListener('click',e=>{
    if(previous==='work'&&e.target.closest('a[href^="#project/"]'))lastScroll=scrollY;
  });
  function route() {
    if(viewer) viewer.close();
    pop(false);
    const [page,id]=location.hash.slice(1).split('/');
    const item=page==='project'&&projects.find(p=>p.id===id);
    const key=item?'project':['studio','contact','system'].includes(page)?page:'work';

    if(key!=='work'){slider?.destroy();slider=null;}
    $$('main>section').forEach(el=>el.hidden=el.id!==key);
    $$('nav a').forEach(a=>{
      if(a.hash==='#'+(item?'work':key))a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    if(item) project(item);
    if(key==='work') displayWork();
    if(key==='studio')studio();
    if(key==='contact')contact();
    if(key==='system'){
      mountPhotos($('#sample-photo'),projects[3].photos);
      $('#sample-theme').onclick=()=>themeBtn.click();
      $('.swatches').innerHTML=['paper','ink','secondary','rule','accent'].map(token=>`<span><b style="background:var(--${token})"></b>${token}<small data-value="${token}"></small></span>`).join('');
      updateSwatches();
    }
    document.title=(item?item.title:key[0].toUpperCase()+key.slice(1))+' | Abhinav Creations';
    if(previous){
      $('#content').focus({preventScroll:true});
      if(!isReduced()) $('#'+key).animate([{opacity:.25},{opacity:1}],{duration:180,easing:'ease-out'});
    }
    window.scrollTo(0,key==='work'&&previous==='project'?lastScroll:0);
    previous=key;
  }
  history.scrollRestoration='manual';
  $('header nav').addEventListener('click',e=>{
    if (e.target.hash===location.hash) {e.preventDefault();window.scrollTo(0,0);}
  });
  document.querySelector('.skip').onclick=e=>{e.preventDefault();$('#content').focus();};
  $('#top').onclick=()=>window.scrollTo({top:0,behavior:isReduced()?'instant':'smooth'});
  addEventListener('hashchange',route);
  route();
})();
