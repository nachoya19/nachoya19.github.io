/* ==========================================================================
   SENTINEL — SPRINT 3 · CONTROLADOR DE PRESENTACIÓN Y PONENTES ARCADE
   ========================================================================== */
(function () {
  'use strict';

  const slides = Array.from(document.querySelectorAll('.slide'));
  const totalSlides = slides.length;
  const MAIN_COUNT = slides.filter((s) => s.dataset.block === 'main').length;

  const hudBlockPill = document.getElementById('hud-block-pill');
  const hudStageDisplay = document.getElementById('hud-stage-display');
  const hudTimeSlot = document.getElementById('hud-time-slot');
  const hudPendingBtn = document.getElementById('btn-open-pending');
  const hudPendingCount = document.getElementById('hud-pending-count');

  const btnTimer = document.getElementById('btn-timer');
  const hudTimerText = document.getElementById('hud-timer-text');

  const hpBar = document.getElementById('hp-bar');
  const btnPrev = document.getElementById('btn-prev');
  const btnNext = document.getElementById('btn-next');
  const btnStageSelect = document.getElementById('btn-stage-select');
  const btnToggleAnnex = document.getElementById('btn-toggle-annex');

  const btnToggleSound = document.getElementById('btn-toggle-sound');
  const btnToggleCrt = document.getElementById('btn-toggle-crt');
  const btnToggleSpeakers = document.getElementById('btn-toggle-speakers');
  const btnToggleFullscreen = document.getElementById('btn-toggle-fullscreen');

  const crtOverlay = document.getElementById('crt-overlay');
  const speakersLayer = document.getElementById('speakers-arcade-layer');

  const stageModal = document.getElementById('stage-modal');
  const stageModalClose = document.getElementById('stage-modal-close');
  const stageGridMain = document.getElementById('stage-grid-main');
  const stageGridAnnex = document.getElementById('stage-grid-annex');

  const pendingModal = document.getElementById('pending-modal');
  const pendingModalClose = document.getElementById('pending-modal-close');
  const pendingListContainer = document.getElementById('pending-list-container');

  const btnStartDeck = document.getElementById('btn-start-deck');
  const btnJumpAnnex = document.getElementById('btn-jump-annex');

  let currentIndex = 0;

  /* ------------------------------------------------------------------------
     1. MOTOR DE AUDIO RETRO LIGERO (SILENCIABLE)
     ------------------------------------------------------------------------ */
  const AudioEngine = {
    ctx: null,
    muted: true, // Silenciado por defecto hasta que el usuario pulse AUDIO o M
    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    },
    playBlip(forward = true) {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(forward ? 520 : 390, now);
      osc.frequency.exponentialRampToValueAtTime(forward ? 740 : 280, now + 0.06);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    },
    playVictory() {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, now + i * 0.07);
        gain.gain.setValueAtTime(0.09, now + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.14);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.14);
      });
    },
    toggle() {
      this.muted = !this.muted;
      if (!this.muted) {
        this.init();
        this.playBlip(true);
      }
      return !this.muted;
    }
  };

  /* ------------------------------------------------------------------------
     2. CRONÓMETRO DE 7 MINUTOS DE DEFENSA
     ------------------------------------------------------------------------ */
  let timerSeconds = 0;
  let timerRunning = false;
  let timerHandle = null;

  function renderTimer() {
    const mins = String(Math.floor(timerSeconds / 60)).padStart(2, '0');
    const secs = String(timerSeconds % 60).padStart(2, '0');
    hudTimerText.textContent = `${mins}:${secs} / 07:00`;

    btnTimer.classList.remove('is-warning', 'is-overtime');
    if (timerSeconds >= 420) {
      btnTimer.classList.add('is-overtime');
    } else if (timerSeconds >= 375) {
      btnTimer.classList.add('is-warning');
    }
  }

  function startTimer() {
    if (timerRunning) return;
    timerRunning = true;
    timerHandle = setInterval(() => {
      timerSeconds++;
      renderTimer();
    }, 1000);
  }

  function toggleTimer() {
    if (timerRunning) {
      timerRunning = false;
      clearInterval(timerHandle);
      timerHandle = null;
    } else {
      startTimer();
    }
  }

  function resetTimer() {
    timerRunning = false;
    clearInterval(timerHandle);
    timerHandle = null;
    timerSeconds = 0;
    renderTimer();
  }

  btnTimer.addEventListener('click', toggleTimer);
  btnTimer.addEventListener('dblclick', resetTimer);

  /* ------------------------------------------------------------------------
     3. MOTOR DE PONENTES ARCADE: NACHO (1P) Y ALBERTO (2P)
     ------------------------------------------------------------------------ */
  const SpeakerEngine = (function () {
    const CONFIG = {
      p1: {
        id: 'p1',
        src: 'assets/speaker_nacho.png',
        fallbackSrc: '../assets/sprites/sprites_p3_clean.png',
        containerId: 'speaker-p1',
        canvasId: 'canvas-p1',
        badgeId: 'badge-p1',
        speakLabel: '1P NACHO · HABLA',
        standbyLabel: '1P NACHO'
      },
      p2: {
        id: 'p2',
        src: 'assets/speaker_alberto.png',
        fallbackSrc: '../assets/sprites/sprites_p6_clean.png',
        containerId: 'speaker-p2',
        canvasId: 'canvas-p2',
        badgeId: 'badge-p2',
        speakLabel: '2P ALBERTO · HABLA',
        standbyLabel: '2P ALBERTO'
      },
      p3: {
        id: 'p3',
        src: 'assets/speaker_mario.png',
        fallbackSrc: '../assets/sprites/sprites_p2_clean.png',
        containerId: 'speaker-p3',
        canvasId: 'canvas-p3',
        badgeId: 'badge-p3',
        speakLabel: '3P MARIO · HABLA',
        standbyLabel: '3P MARIO'
      }
    };

    const speakers = {
      p1: { ...CONFIG.p1, loaded: false, frames: [], width: 0, height: 0, container: null, canvas: null, badge: null },
      p2: { ...CONFIG.p2, loaded: false, frames: [], width: 0, height: 0, container: null, canvas: null, badge: null },
      p3: { ...CONFIG.p3, loaded: false, frames: [], width: 0, height: 0, container: null, canvas: null, badge: null }
    };

    let activeSpeaker = 'p1';
    let bothSpeaking = false;
    let manualOverride = false;
    let talkStep = 0;
    const TALK_FRAMES = [2, 3, 4, 3];

    function processSpriteSheet(speakerObj, callback) {
      const img = new Image();
      let triedFallback = false;

      img.onload = function () {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const sourceHeight = (w / h < 2.2) ? Math.floor(h * 0.58) : h;
        const frameWidth = Math.floor(w / 6);

        const memCanvas = document.createElement('canvas');
        memCanvas.width = w;
        memCanvas.height = sourceHeight;
        const ctx = memCanvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, sourceHeight, 0, 0, w, sourceHeight);

        try {
          const imgData = ctx.getImageData(0, 0, w, sourceHeight);
          const data = imgData.data;
          for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            if (g > 140 && g > r * 1.25 && g > b * 1.25) {
              data[i + 3] = 0;
            }
          }
          ctx.putImageData(imgData, 0, 0);
        } catch (err) {
          // Modo file:// usa los PNG con canal alfa transparente directamente
        }

        const frames = [];
        for (let f = 0; f < 6; f++) {
          const fCanvas = document.createElement('canvas');
          fCanvas.width = frameWidth;
          fCanvas.height = sourceHeight;
          const fCtx = fCanvas.getContext('2d');
          fCtx.drawImage(memCanvas, f * frameWidth, 0, frameWidth, sourceHeight, 0, 0, frameWidth, sourceHeight);
          frames.push(fCanvas);
        }

        callback({ frames, frameWidth, sourceHeight });
      };

      img.onerror = function () {
        if (!triedFallback && speakerObj.fallbackSrc) {
          triedFallback = true;
          img.src = speakerObj.fallbackSrc;
        }
      };

      img.src = speakerObj.src;
    }

    function renderFrame(speakerId, frameIndex) {
      const s = speakers[speakerId];
      if (!s || !s.loaded || !s.canvas) return;
      const ctx = s.canvas.getContext('2d');
      if (s.canvas.width !== s.width || s.canvas.height !== s.height) {
        s.canvas.width = s.width;
        s.canvas.height = s.height;
      }
      ctx.clearRect(0, 0, s.width, s.height);
      const frame = s.frames[frameIndex];
      if (frame) ctx.drawImage(frame, 0, 0);
    }

    function applyState(speakerId, state, frameIndex) {
      const s = speakers[speakerId];
      if (!s || !s.container) return;
      s.container.classList.remove('hidden', 'active', 'inactive', 'reacting');
      s.container.classList.add(state);

      if (s.badge) {
        if (state === 'active') {
          s.badge.textContent = s.speakLabel;
        } else if (state === 'reacting') {
          if (speakerId === 'p1') s.badge.textContent = '★ 1P NACHO ★';
          else if (speakerId === 'p2') s.badge.textContent = '★ 2P ALBERTO ★';
          else s.badge.textContent = '★ 3P MARIO ★';
        } else {
          s.badge.textContent = s.standbyLabel;
        }
      }
      renderFrame(speakerId, frameIndex);
    }

    function update(slideIdx, isSlideChange = false) {
      if (isSlideChange) {
        manualOverride = false;
      }

      // Slide 1 (Portada) y todo el Anexo: sin sprites
      if (slideIdx === 0 || slideIdx >= MAIN_COUNT) {
        bothSpeaking = false;
        applyState('p1', 'hidden', 0);
        applyState('p2', 'hidden', 0);
        applyState('p3', 'hidden', 0);
        return;
      }

      // Slide 8 (Cierre): celebración conjunta
      if (slideIdx === 7) {
        bothSpeaking = false;
        applyState('p1', 'reacting', 5);
        applyState('p2', 'reacting', 5);
        applyState('p3', 'hidden', 0);
        return;
      }

      const rightPartner = (slideIdx === 5) ? 'p3' : 'p2';
      const hiddenRight = (slideIdx === 5) ? 'p2' : 'p3';

      if (!manualOverride) {
        bothSpeaking = false;
        if (slideIdx >= 1 && slideIdx <= 3) {
          // Slides 2, 3, 4: Alberto
          activeSpeaker = 'p2';
        } else if (slideIdx === 5) {
          // Slide 6: Nacho y Mario
          bothSpeaking = true;
          activeSpeaker = 'p1';
        } else {
          // Slides 5 y 7: Nacho (Alberto apagado en standby)
          activeSpeaker = 'p1';
        }
      }

      const talkFrame = TALK_FRAMES[talkStep % TALK_FRAMES.length];
      applyState(hiddenRight, 'hidden', 0);
      if (bothSpeaking) {
        applyState('p1', 'active', talkFrame);
        applyState(rightPartner, 'active', talkFrame);
      } else if (activeSpeaker === 'p1') {
        applyState('p1', 'active', talkFrame);
        applyState(rightPartner, 'inactive', 0);
      } else {
        applyState('p1', 'inactive', 0);
        applyState(rightPartner, 'active', talkFrame);
      }
    }

    function toggle() {
      if (currentIndex === 0 || currentIndex === 7 || currentIndex >= MAIN_COUNT) return;
      const rightPartner = (currentIndex === 5) ? 'p3' : 'p2';
      bothSpeaking = false;
      manualOverride = true;
      activeSpeaker = activeSpeaker === 'p1' ? rightPartner : 'p1';
      update(currentIndex, false);
      AudioEngine.playBlip(true);
    }

    function init() {
      ['p1', 'p2', 'p3'].forEach((id) => {
        const s = speakers[id];
        s.container = document.getElementById(s.containerId);
        s.canvas = document.getElementById(s.canvasId);
        s.badge = document.getElementById(s.badgeId);

        if (s.container) {
          s.container.addEventListener('click', (e) => {
            e.stopPropagation();
            toggle();
          });
        }

        processSpriteSheet(s, (data) => {
          s.frames = data.frames;
          s.width = data.frameWidth;
          s.height = data.sourceHeight;
          s.loaded = true;
          update(currentIndex, false);
        });
      });

      setInterval(() => {
        talkStep++;
        if (currentIndex === 0 || currentIndex === 7 || currentIndex >= MAIN_COUNT) return;
        const talkFrame = TALK_FRAMES[talkStep % TALK_FRAMES.length];
        if (bothSpeaking) {
          const rightPartner = (currentIndex === 5) ? 'p3' : 'p2';
          renderFrame('p1', talkFrame);
          renderFrame(rightPartner, talkFrame);
        } else {
          renderFrame(activeSpeaker, talkFrame);
        }
      }, 190);
    }

    return { init, update, toggle };
  })();

  /* ------------------------------------------------------------------------
     4. ESCÁNER DE PENDIENTES Y BARRA DE PROGRESO
     ------------------------------------------------------------------------ */
  let slideHasPending = new Set();

  function scanPendingItems() {
    const pendingNodes = Array.from(document.querySelectorAll('[data-pending]'));
    slideHasPending = new Set();
    pendingListContainer.innerHTML = '';

    pendingNodes.forEach((node) => {
      const parentSlide = node.closest('.slide');
      const slideIdx = parentSlide ? Number(parentSlide.dataset.idx) : 0;
      slideHasPending.add(slideIdx);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pending-list-item';
      const slideLabel = node.dataset.pendingSlide || `Slide ${slideIdx + 1}`;
      const summary = node.dataset.pendingSummary || 'Falta información por completar';

      btn.innerHTML = `
        <div>
          <strong class="text-gold">${slideLabel}</strong>
          <div class="text-soft" style="font-size:0.9rem; margin-top:2px;">${summary}</div>
        </div>
        <span class="text-cyan" style="font-weight:700; white-space:nowrap;">Ir ↗</span>
      `;
      btn.addEventListener('click', () => {
        closeModals();
        goToSlide(slideIdx);
      });
      pendingListContainer.appendChild(btn);
    });

    const count = pendingNodes.length;
    hudPendingCount.textContent = count === 1 ? '1 PENDIENTE' : `${count} PENDIENTES`;
    hudPendingBtn.classList.toggle('is-zero', count === 0);
  }

  function buildHpBar() {
    hpBar.innerHTML = '';
    slides.forEach((slide, idx) => {
      if (idx === MAIN_COUNT) {
        const div = document.createElement('span');
        div.className = 'hp-divider';
        hpBar.appendChild(div);
      }
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'hp-cell';
      if (slide.dataset.block === 'annex') cell.classList.add('is-annex');
      cell.title = `${slide.dataset.code} · ${slide.dataset.title}`;
      cell.setAttribute('aria-label', `Ir a ${slide.dataset.title}`);
      cell.addEventListener('click', () => goToSlide(idx));
      hpBar.appendChild(cell);
    });
  }

  function buildStageMap() {
    stageGridMain.innerHTML = '';
    stageGridAnnex.innerHTML = '';

    slides.forEach((slide, idx) => {
      const isAnnex = slide.dataset.block === 'annex';
      const hasPend = slideHasPending.has(idx);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'stage-card-btn';
      if (isAnnex) card.classList.add('is-annex');
      if (idx === currentIndex) card.classList.add('is-current');

      card.innerHTML = `
        <span class="stage-card-num">
          <span>${slide.dataset.code}</span>
          <span>${hasPend ? '⚠' : '✓'}</span>
        </span>
        <span class="stage-card-title">${slide.dataset.title}</span>
      `;
      card.addEventListener('click', () => {
        closeModals();
        goToSlide(idx);
      });

      if (isAnnex) {
        stageGridAnnex.appendChild(card);
      } else {
        stageGridMain.appendChild(card);
      }
    });
  }

  /* ------------------------------------------------------------------------
     4B. ANIMACIONES DE TEXTO (LETTER FLIP) Y NUMBER COUNT-UP
     ------------------------------------------------------------------------ */
  const prefersReducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activeCountRafs = [];

  function initFlipWords() {
    document.querySelectorAll('.fx-flip').forEach((el) => {
      if (el.dataset.flipReady === '1') return;
      const raw = (el.textContent || '').trim();
      if (!el.getAttribute('aria-label')) {
        el.setAttribute('aria-label', raw);
      }
      el.textContent = '';
      Array.from(raw).forEach((ch, idx) => {
        const span = document.createElement('span');
        span.className = 'fx-flip-char';
        span.style.setProperty('--i', String(idx));
        span.setAttribute('aria-hidden', 'true');
        span.textContent = ch === ' ' ? '\u00A0' : ch;
        el.appendChild(span);
      });
      el.dataset.flipReady = '1';
    });
  }

  function formatSpanishNumber(value, decimals, useThousands) {
    if (useThousands) {
      return Math.round(value).toLocaleString('es-ES');
    }
    if (decimals > 0) {
      return value.toFixed(decimals).replace('.', ',');
    }
    return String(Math.round(value));
  }

  function cancelActiveCounts() {
    activeCountRafs.forEach((id) => cancelAnimationFrame(id));
    activeCountRafs = [];
  }

  function runSlideAnimations(slideEl) {
    cancelActiveCounts();
    if (!slideEl || prefersReducedMotion) return;

    const DURATION = 850;
    const singles = slideEl.querySelectorAll('[data-countup]');
    singles.forEach((el) => {
      const target = parseFloat(el.dataset.countup);
      if (Number.isNaN(target)) return;
      const decimals = Number(el.dataset.decimals || 0);
      const useThousands = el.dataset.thousands === 'true';
      const prefix = el.dataset.prefix || '';
      const suffix = el.dataset.suffix || '';
      const start = performance.now();

      function tick(now) {
        const p = Math.min(1, (now - start) / DURATION);
        const eased = 1 - Math.pow(1 - p, 3);
        const current = target * eased;
        el.textContent = prefix + formatSpanishNumber(current, decimals, useThousands) + suffix;
        if (p < 1) {
          activeCountRafs.push(requestAnimationFrame(tick));
        } else {
          el.textContent = prefix + formatSpanishNumber(target, decimals, useThousands) + suffix;
        }
      }
      activeCountRafs.push(requestAnimationFrame(tick));
    });

    const ranges = slideEl.querySelectorAll('[data-countup-range]');
    ranges.forEach((el) => {
      const parts = (el.dataset.countupRange || '').split(',').map(Number);
      if (parts.length !== 2 || parts.some(Number.isNaN)) return;
      const [tA, tB] = parts;
      const suffix = el.dataset.rangeSuffix || '';
      const start = performance.now();

      function tick(now) {
        const p = Math.min(1, (now - start) / DURATION);
        const eased = 1 - Math.pow(1 - p, 3);
        const a = Math.round(tA * eased);
        const b = Math.round(tB * eased);
        el.textContent = `${a}k-${b}k` + suffix.replace(/^k/, '');
        if (p < 1) {
          activeCountRafs.push(requestAnimationFrame(tick));
        } else {
          el.textContent = `${tA}k-${tB}${suffix}`;
        }
      }
      activeCountRafs.push(requestAnimationFrame(tick));
    });
  }

  /* ------------------------------------------------------------------------
     5. NAVEGACIÓN PRINCIPAL
     ------------------------------------------------------------------------ */
  function updateHUD() {
    const activeSlide = slides[currentIndex];
    const isAnnex = activeSlide.dataset.block === 'annex';

    hudBlockPill.textContent = isAnnex ? 'ANEXO Q&A' : 'PRINCIPAL';
    hudBlockPill.classList.toggle('is-annex', isAnnex);

    hudStageDisplay.textContent = isAnnex
      ? activeSlide.dataset.code
      : `SLIDE ${activeSlide.dataset.code}`;
    hudTimeSlot.textContent = activeSlide.dataset.slot || '';

    btnPrev.disabled = currentIndex === 0;
    btnNext.disabled = currentIndex === totalSlides - 1;
    btnToggleAnnex.textContent = isAnnex ? 'PRINCIPAL' : 'ANEXO';

    const cells = hpBar.querySelectorAll('.hp-cell');
    cells.forEach((cell, idx) => {
      cell.classList.toggle('is-filled', idx <= currentIndex);
      cell.classList.toggle('is-current', idx === currentIndex);
    });

    buildStageMap();
  }

  function goToSlide(newIdx) {
    const target = Math.max(0, Math.min(totalSlides - 1, newIdx));
    if (target === currentIndex) return;

    const forward = target > currentIndex;
    slides[currentIndex].classList.remove('active');
    currentIndex = target;
    slides[currentIndex].classList.add('active');

    if (currentIndex > 0 && !timerRunning && timerSeconds === 0) {
      startTimer();
    }

    if (currentIndex === 7) {
      AudioEngine.playVictory();
    } else {
      AudioEngine.playBlip(forward);
    }

    updateHUD();
    SpeakerEngine.update(currentIndex, true);
    runSlideAnimations(slides[currentIndex]);
    slides[currentIndex].scrollTop = 0;
  }

  /* ------------------------------------------------------------------------
     6. MODALES Y CONTROLES HUD
     ------------------------------------------------------------------------ */
  function closeModals() {
    stageModal.classList.remove('open');
    pendingModal.classList.remove('open');
  }

  btnPrev.addEventListener('click', () => goToSlide(currentIndex - 1));
  btnNext.addEventListener('click', () => goToSlide(currentIndex + 1));

  if (btnStartDeck) {
    btnStartDeck.addEventListener('click', () => goToSlide(1));
  }
  if (btnJumpAnnex) {
    btnJumpAnnex.addEventListener('click', () => goToSlide(MAIN_COUNT));
  }

  btnToggleAnnex.addEventListener('click', () => {
    const isAnnex = slides[currentIndex].dataset.block === 'annex';
    goToSlide(isAnnex ? 0 : MAIN_COUNT);
  });

  btnStageSelect.addEventListener('click', () => {
    closeModals();
    buildStageMap();
    stageModal.classList.add('open');
  });
  stageModalClose.addEventListener('click', closeModals);
  stageModal.addEventListener('click', (e) => {
    if (e.target === stageModal) closeModals();
  });

  hudPendingBtn.addEventListener('click', () => {
    closeModals();
    pendingModal.classList.add('open');
  });
  pendingModalClose.addEventListener('click', closeModals);
  pendingModal.addEventListener('click', (e) => {
    if (e.target === pendingModal) closeModals();
  });

  btnToggleSound.addEventListener('click', () => {
    const isOn = AudioEngine.toggle();
    btnToggleSound.classList.toggle('active', isOn);
    btnToggleSound.textContent = isOn ? '🔊 AUDIO ON' : '🔇 AUDIO';
  });

  btnToggleCrt.addEventListener('click', () => {
    const isDisabled = crtOverlay.classList.toggle('disabled');
    btnToggleCrt.classList.toggle('active', !isDisabled);
  });

  btnToggleSpeakers.addEventListener('click', () => {
    const isHidden = speakersLayer.classList.toggle('is-user-hidden');
    btnToggleSpeakers.classList.toggle('active', !isHidden);
  });

  btnToggleFullscreen.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  });

  /* ------------------------------------------------------------------------
     7. ATAJOS DE TECLADO
     ------------------------------------------------------------------------ */
  window.addEventListener('keydown', (e) => {
    const modalOpen = stageModal.classList.contains('open') || pendingModal.classList.contains('open');

    if (e.key === 'Escape') {
      closeModals();
      return;
    }

    if (modalOpen) return;

    if (e.key === 'ArrowRight' || e.key === 'PageDown') {
      e.preventDefault();
      goToSlide(currentIndex + 1);
    } else if (e.key === ' ') {
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag !== 'A' && tag !== 'BUTTON') {
        e.preventDefault();
        goToSlide(currentIndex + 1);
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault();
      goToSlide(currentIndex - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      goToSlide(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      goToSlide(totalSlides - 1);
    } else if (e.key.toLowerCase() === 's') {
      btnStageSelect.click();
    } else if (e.key.toLowerCase() === 'p') {
      hudPendingBtn.click();
    } else if (e.key.toLowerCase() === 'a') {
      btnToggleAnnex.click();
    } else if (e.key.toLowerCase() === 'c') {
      SpeakerEngine.toggle();
    } else if (e.key.toLowerCase() === 'h') {
      btnToggleSpeakers.click();
    } else if (e.key.toLowerCase() === 't') {
      btnToggleCrt.click();
    } else if (e.key.toLowerCase() === 'm') {
      btnToggleSound.click();
    } else if (e.key.toLowerCase() === 'f') {
      btnToggleFullscreen.click();
    }
  });

  /* ------------------------------------------------------------------------
     8. INICIALIZACIÓN
     ------------------------------------------------------------------------ */
  scanPendingItems();
  buildHpBar();
  initFlipWords();
  updateHUD();
  renderTimer();
  SpeakerEngine.init();
  runSlideAnimations(slides[currentIndex]);
})();
