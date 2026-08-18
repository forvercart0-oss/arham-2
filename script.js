/* ============================================
   AYESHA'S BIRTHDAY QUEST - GAME ENGINE
   ============================================ */

// ---- CENTRALIZED GAME STATE ----
const GS = {
    // Progress
    currentSection: 'intro',
    completedStages: [],

    // Intro
    heartClickCount: 0,

    // Candle game
    candlesCompleted: false,
    candlesBlown: 0,

    // Heart game
    heartGameCompleted: false,
    heartScore: 0,
    heartCombo: 0,
    heartBestCombo: 0,
    heartTimerVal: 30,
    heartTimerInterval: null,
    heartSpawnTimer: null,
    heartGameActive: false,
    heartLastPosition: null,

    // Memory game
    memoryGameCompleted: false,
    memoryMoves: 0,
    memoryPairsFound: 0,
    memoryFlipped: [],
    memoryLocked: false,
    memoryTimerVal: 60,
    memoryTimerInterval: null,
    memoryGameActive: false,

    // Gift game
    giftGameCompleted: false,
    giftCorrectIndex: -1,
    giftAttempts: 0,
    giftFound: false,

    // Final question
    noAttempts: 0,
    finalAnswer: null,

    // Easter egg
    secretFound: false,

    // Music
    musicPlaying: false,
    audioCtx: null,
    musicLoopTimer: null,
};

// ---- UTILITIES ----
const $ = (id) => document.getElementById(id);
const $$ = (sel) => document.querySelectorAll(sel);

function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function lerp(a, b, t) { return a + (b - a) * t; }

function clamp(val, min, max) { return Math.max(min, Math.min(max, val)); }

// ---- SOUND ENGINE (Web Audio API) ----
function ensureAudioCtx() {
    if (!GS.audioCtx) {
        GS.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (GS.audioCtx.state === 'suspended') GS.audioCtx.resume();
    return GS.audioCtx;
}

function playTone(freq, duration, vol, type) {
    try {
        const ctx = ensureAudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type || 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(vol || 0.06, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + duration);
    } catch(e) {}
}

function sfxClick() { playTone(800, 0.08, 0.04, 'sine'); }
function sfxPop() { playTone(600, 0.1, 0.05, 'sine'); playTone(900, 0.08, 0.03, 'sine'); }
function sfxMatch() { playTone(523, 0.15, 0.06, 'sine'); setTimeout(() => playTone(659, 0.15, 0.06, 'sine'), 100); setTimeout(() => playTone(784, 0.2, 0.06, 'sine'), 200); }
function sfxWrong() { playTone(300, 0.2, 0.05, 'triangle'); }
function sfxHeartCatch() { playTone(700 + GS.heartCombo * 40, 0.1, 0.05, 'sine'); }
function sfxWin() { playTone(523, 0.15, 0.07, 'sine'); setTimeout(() => playTone(659, 0.15, 0.07, 'sine'), 120); setTimeout(() => playTone(784, 0.15, 0.07, 'sine'), 240); setTimeout(() => playTone(1047, 0.3, 0.07, 'sine'), 360); }
function sfxCandle() { playTone(1200, 0.06, 0.03, 'sine'); playTone(800, 0.08, 0.02, 'triangle'); }
function sfxGiftOpen() { playTone(400, 0.15, 0.05, 'triangle'); playTone(600, 0.15, 0.05, 'triangle'); }
function sfxGiftWin() { playTone(523, 0.2, 0.06, 'sine'); setTimeout(() => playTone(784, 0.2, 0.06, 'sine'), 150); setTimeout(() => playTone(1047, 0.3, 0.07, 'sine'), 300); }

function playHappyBirthday() {
    try {
        const ctx = ensureAudioCtx();
        const melody = [
            [262, 0.25], [262, 0.25], [294, 0.45], [262, 0.45], [349, 0.45], [330, 0.85],
            [262, 0.25], [262, 0.25], [294, 0.45], [262, 0.45], [392, 0.45], [349, 0.85],
            [262, 0.25], [262, 0.25], [523, 0.45], [440, 0.45], [349, 0.45], [330, 0.45], [294, 0.85],
            [466, 0.25], [466, 0.25], [440, 0.45], [349, 0.45], [392, 0.45], [349, 0.85]
        ];
        let t = ctx.currentTime + 0.05;
        melody.forEach(([f, d]) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = f;
            g.gain.setValueAtTime(0.05, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + d * 0.85);
            osc.connect(g);
            g.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + d * 0.9);
            t += d;
        });
    } catch(e) {}
}

function toggleMusic() {
    ensureAudioCtx();
    GS.musicPlaying = !GS.musicPlaying;
    $('musicBtn').classList.toggle('muted', !GS.musicPlaying);
    if (GS.musicPlaying) {
        playHappyBirthday();
        GS.musicLoopTimer = setInterval(() => {
            if (GS.musicPlaying) playHappyBirthday();
        }, 17000);
    } else {
        clearInterval(GS.musicLoopTimer);
    }
}

$('musicBtn').addEventListener('click', toggleMusic);

// ---- PROGRESS BAR ----
function updateProgress(sectionId) {
    const steps = $$('.progress-step');
    const order = ['intro', 'secretCode', 'birthdayReveal', 'candleGame', 'loveLetter',
                   'heartGame', 'memoryGame', 'mysteryGifts', 'finalQuestion', 'grandCelebration'];
    const currentIdx = order.indexOf(sectionId);

    steps.forEach((step, i) => {
        step.classList.remove('active', 'completed');
        if (i < currentIdx || GS.completedStages.includes(step.dataset.step)) {
            step.classList.add('completed');
        } else if (i === currentIdx) {
            step.classList.add('active');
        }
    });
}

function completeStage(sectionId) {
    if (!GS.completedStages.includes(sectionId)) {
        GS.completedStages.push(sectionId);
    }
    updateProgress(sectionId);
}

// ---- CONFETTI ----
function spawnConfetti(container, count) {
    if (!container) return;
    const colors = ['#C2185B', '#D4A843', '#F8BBD0', '#6B1D3A', '#FFF', '#FF5722', '#FFD54F', '#81C784', '#64B5F6'];
    for (let i = 0; i < count; i++) {
        const piece = document.createElement('div');
        piece.className = 'confetti-piece';
        piece.style.left = Math.random() * 100 + '%';
        piece.style.background = colors[Math.floor(Math.random() * colors.length)];
        piece.style.width = (6 + Math.random() * 10) + 'px';
        piece.style.height = (6 + Math.random() * 10) + 'px';
        piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
        piece.style.animationDuration = (2 + Math.random() * 3) + 's';
        piece.style.animationDelay = Math.random() * 1.5 + 's';
        container.appendChild(piece);
    }
    setTimeout(() => { if (container) container.innerHTML = ''; }, 6000);
}

// ---- PARTICLE BURST ----
function spawnBurst(x, y, color, count, container) {
    const burst = document.createElement('div');
    burst.className = 'heart-burst';
    burst.style.left = x + 'px';
    burst.style.top = y + 'px';
    for (let i = 0; i < count; i++) {
        const p = document.createElement('div');
        p.className = 'burst-particle';
        const angle = (Math.PI * 2 / count) * i + Math.random() * 0.5;
        const dist = 15 + Math.random() * 25;
        p.style.setProperty('--bx', Math.cos(angle) * dist + 'px');
        p.style.setProperty('--by', Math.sin(angle) * dist + 'px');
        p.style.background = color;
        p.style.animationDelay = (Math.random() * 0.1) + 's';
        burst.appendChild(p);
    }
    (container || document.body).appendChild(burst);
    setTimeout(() => burst.remove(), 600);
}

function spawnFloatScore(x, y, text, container) {
    const el = document.createElement('div');
    el.className = 'float-score';
    el.textContent = text;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    (container || document.body).appendChild(el);
    setTimeout(() => el.remove(), 900);
}

// ---- FIREWORKS ----
let fwCanvas, fwCtx, fwActive = false;
function initFireworks() {
    fwCanvas = $('fireworksCanvas');
    if (!fwCanvas) return;
    fwCtx = fwCanvas.getContext('2d');
    fwCanvas.width = window.innerWidth;
    fwCanvas.height = window.innerHeight;
    fwActive = true;
}

function drawFirework(x, y, color) {
    if (!fwCtx) return;
    const particles = [];
    for (let i = 0; i < 36; i++) {
        const angle = (Math.PI * 2 / 36) * i;
        const speed = 1.5 + Math.random() * 2.5;
        particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, color, size: 2 + Math.random() * 2 });
    }
    function animate() {
        if (!fwCtx || !fwActive) return;
        fwCtx.globalCompositeOperation = 'destination-out';
        fwCtx.fillStyle = 'rgba(0,0,0,0.12)';
        fwCtx.fillRect(0, 0, fwCanvas.width, fwCanvas.height);
        fwCtx.globalCompositeOperation = 'lighter';
        let alive = false;
        particles.forEach(p => {
            if (p.life <= 0) return;
            alive = true;
            p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.life -= 0.012;
            fwCtx.globalAlpha = p.life;
            fwCtx.fillStyle = p.color;
            fwCtx.beginPath();
            fwCtx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
            fwCtx.fill();
        });
        fwCtx.globalAlpha = 1;
        fwCtx.globalCompositeOperation = 'source-over';
        if (alive) requestAnimationFrame(animate);
    }
    animate();
}

function launchFireworks() {
    const colors = ['#FF6B6B', '#FFD93D', '#6BCB77', '#4D96FF', '#FF8FB1', '#D4A843'];
    let count = 0;
    const id = setInterval(() => {
        drawFirework(100 + Math.random() * (window.innerWidth - 200), 80 + Math.random() * (window.innerHeight * 0.5), colors[count % colors.length]);
        count++;
        if (count > 10) clearInterval(id);
    }, 500);
}

// ---- BACKGROUND EFFECTS ----
function createStars() {
    const starsBg = document.querySelector('.stars-bg');
    if (!starsBg) return;
    starsBg.innerHTML = '';
    for (let i = 0; i < 100; i++) {
        const star = document.createElement('div');
        star.className = 'star';
        const size = Math.random() * 3 + 1;
        star.style.width = size + 'px';
        star.style.height = size + 'px';
        star.style.left = Math.random() * 100 + '%';
        star.style.top = Math.random() * 100 + '%';
        star.style.setProperty('--dur', (2 + Math.random() * 3) + 's');
        star.style.animationDelay = Math.random() * 3 + 's';
        starsBg.appendChild(star);
    }
}

function createBgEffects() {
    const container = $('bgEffects');
    if (!container) return;
    container.innerHTML = '';
    for (let i = 0; i < 8; i++) {
        const heart = document.createElement('div');
        heart.className = 'bg-heart';
        heart.textContent = '\u2764';
        heart.style.left = Math.random() * 100 + '%';
        heart.style.animationDuration = (12 + Math.random() * 18) + 's';
        heart.style.animationDelay = Math.random() * 15 + 's';
        heart.style.fontSize = (10 + Math.random() * 14) + 'px';
        container.appendChild(heart);
    }
    for (let i = 0; i < 12; i++) {
        const p = document.createElement('div');
        p.className = 'bg-particle';
        p.style.left = Math.random() * 100 + '%';
        p.style.animationDuration = (8 + Math.random() * 12) + 's';
        p.style.animationDelay = Math.random() * 10 + 's';
        const s = (2 + Math.random() * 2) + 'px';
        p.style.width = s; p.style.height = s;
        container.appendChild(p);
    }
}

// ---- SECTION NAVIGATION ----
function showSection(id) {
    $$('.section').forEach(s => s.classList.remove('active'));
    const section = $(id);
    if (section) {
        section.classList.add('active');
        GS.currentSection = id;
        updateProgress(id);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

// ============================================
// INTRO
// ============================================
function initIntro() {
    createStars();
    createBgEffects();
    GS.heartClickCount = 0;

    const t1 = $('introText1');
    const t2 = $('introText2');
    const btn = $('introBtn');
    const welcome = $('introWelcome');

    [t1, t2].forEach(el => { if (el) { el.classList.add('hidden'); el.classList.remove('visible'); } });
    if (btn) btn.classList.add('hidden');
    if (welcome) welcome.classList.add('hidden');

    setTimeout(() => { if (t1) { t1.classList.remove('hidden'); t1.classList.add('visible'); } }, 1200);
    setTimeout(() => { if (t2) { t2.classList.remove('hidden'); t2.classList.add('visible'); } }, 3200);
    setTimeout(() => { if (btn) btn.classList.remove('hidden'); }, 4800);
}

function handleIntro() {
    sfxPop();
    ['introText1', 'introText2', 'introBtn'].forEach(id => { const el = $(id); if (el) el.classList.add('hidden'); });
    const welcome = $('introWelcome');
    if (welcome) welcome.classList.remove('hidden');
}

function startQuest() {
    sfxPop();
    completeStage('intro');
    showSection('secretCode');
    setTimeout(() => { const f = document.querySelector('.code-box'); if (f) f.focus(); }, 600);
}

// ---- SECRET CODE ----
function checkCode() {
    const boxes = $$('.code-box');
    const code = Array.from(boxes).map(b => b.value.trim()).join('');
    const msg = $('codeMessage');

    if (code === '2009') {
        sfxWin();
        boxes.forEach(b => b.classList.add('correct'));
        msg.textContent = 'Correct! \uD83D\uDD13';
        msg.className = 'code-message success';
        completeStage('secretCode');

        const flash = document.createElement('div');
        flash.className = 'unlock-flash';
        document.body.appendChild(flash);
        setTimeout(() => flash.remove(), 1500);

        setTimeout(() => {
            showSection('birthdayReveal');
            startBirthdayReveal();
        }, 1200);
    } else {
        sfxWrong();
        boxes.forEach(b => b.classList.add('incorrect'));
        msg.textContent = 'Almost... think about your birthday \uD83D\uDE09';
        msg.className = 'code-message error';
        setTimeout(() => {
            boxes.forEach(b => { b.classList.remove('incorrect'); b.value = ''; });
            boxes[0].focus();
        }, 1000);
    }
}

$$('.code-box').forEach((box, i, all) => {
    box.addEventListener('input', (e) => {
        e.target.value = e.target.value.replace(/[^0-9]/g, '');
        if (e.target.value && i < all.length - 1) all[i + 1].focus();
    });
    box.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !e.target.value && i > 0) all[i - 1].focus();
        if (e.key === 'Enter') checkCode();
    });
});

// ---- BIRTHDAY REVEAL ----
function startBirthdayReveal() {
    const count3 = $('count3'), count2 = $('count2'), count1 = $('count1'), reveal = $('revealContent');
    [count3, count2, count1].forEach(el => { if (el) { el.style.animation = 'none'; el.style.opacity = '0'; } });
    if (reveal) reveal.classList.add('hidden');

    function showCount(el, delay) {
        setTimeout(() => { if (el) { el.style.animation = 'none'; el.offsetHeight; el.style.animation = 'countAnim 1s ease forwards'; } }, delay);
    }
    showCount(count3, 0);
    showCount(count2, 1000);
    showCount(count1, 2000);

    setTimeout(() => {
        [count3, count2, count1].forEach(el => { if (el) el.style.display = 'none'; });
        if (reveal) reveal.classList.remove('hidden');
        completeStage('birthdayReveal');
        spawnConfetti($('confettiCanvas'), 60);
        initFireworks();
        launchFireworks();
        sfxWin();
    }, 3200);
}

function unlockCandles() {
    sfxPop();
    completeStage('birthdayReveal');
    showSection('candleGame');
    initCandles();
}

// ============================================
// CANDLE GAME
// ============================================
function initCandles() {
    const container = $('candlesContainer');
    if (!container) return;
    container.innerHTML = '';
    GS.candlesCompleted = false;
    GS.candlesBlown = 0;
    $('candleCount').textContent = '7';
    const msg = $('candleMessage');
    if (msg) msg.classList.add('hidden');

    for (let i = 0; i < 7; i++) {
        const candle = document.createElement('div');
        candle.className = 'candle';
        candle.setAttribute('role', 'button');
        candle.setAttribute('aria-label', 'Candle ' + (i + 1));
        candle.tabIndex = 0;
        candle.innerHTML =
            '<div class="candle-flame"></div>' +
            '<div class="candle-smoke"></div>' +
            '<div class="candle-stick"></div>';
        const handler = () => blowCandle(candle);
        candle.addEventListener('click', handler);
        candle.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handler(); }
        });
        container.appendChild(candle);
    }
}

function blowCandle(candle) {
    if (candle.classList.contains('blown')) return;
    candle.classList.add('blown');
    sfxCandle();

    const sparkle = document.createElement('div');
    sparkle.className = 'candle-sparkle';
    candle.appendChild(sparkle);
    setTimeout(() => sparkle.remove(), 500);

    GS.candlesBlown++;
    $('candleCount').textContent = 7 - GS.candlesBlown;

    if (GS.candlesBlown === 7 && !GS.candlesCompleted) {
        GS.candlesCompleted = true;
        completeStage('candleGame');
        sfxWin();
        setTimeout(() => {
            const msg = $('candleMessage');
            if (msg) msg.classList.remove('hidden');
        }, 600);
    }
}

function unlockLetter() {
    sfxPop();
    showSection('loveLetter');
}

// ---- LOVE LETTER ----
function openLetter() {
    const envelope = document.querySelector('.envelope');
    const letterBtn = $('letterBtn');
    const envelopeContainer = $('envelopeContainer');
    sfxPop();

    if (envelope) envelope.classList.add('opened');
    if (letterBtn) letterBtn.classList.add('hidden');

    setTimeout(() => {
        if (envelopeContainer) envelopeContainer.classList.add('hidden');
        const letterContent = $('letterContent');
        if (letterContent) letterContent.classList.remove('hidden');
        typewriterEffect();
    }, 700);
}

function typewriterEffect() {
    const body = $('letterBody');
    if (!body) return;
    const paragraphs = [
        "Today is your day, and I hope it brings you the kind of happiness that stays with you long after the candles are gone.",
        "Seventeen is the beginning of another beautiful chapter. I hope this year gives you countless reasons to smile, exciting dreams to chase, wonderful memories to make, and people who always remind you how special you are.",
        "Sometimes the smallest surprises can become the sweetest memories, so I hope this little birthday quest becomes one of them.",
        "Keep smiling, keep being yourself, and have the most amazing birthday."
    ];
    body.innerHTML = '';
    let pIdx = 0, cIdx = 0;
    let p = document.createElement('p');
    p.style.marginBottom = '14px';
    body.appendChild(p);
    const cursor = document.createElement('span');
    cursor.className = 'cursor';
    cursor.textContent = '|';

    function type() {
        if (pIdx >= paragraphs.length) { cursor.remove(); completeStage('loveLetter'); return; }
        if (cIdx < paragraphs[pIdx].length) {
            p.textContent += paragraphs[pIdx][cIdx];
            cIdx++;
            p.appendChild(cursor);
            setTimeout(type, 28 + Math.random() * 32);
        } else {
            cIdx = 0; pIdx++;
            if (pIdx < paragraphs.length) {
                p.appendChild(cursor);
                p = document.createElement('p');
                p.style.marginBottom = '14px';
                body.appendChild(p);
                setTimeout(type, 500);
            } else {
                cursor.remove();
                completeStage('loveLetter');
            }
        }
    }
    setTimeout(type, 400);
}

function unlockHeartGame() {
    sfxPop();
    completeStage('loveLetter');
    showSection('heartGame');
    initHeartGame();
}

// ============================================
// GAME 1 — CATCH THE HEARTS
// ============================================
function initHeartGame() {
    clearInterval(GS.heartTimerInterval);
    clearTimeout(GS.heartSpawnTimer);
    GS.heartScore = 0;
    GS.heartCombo = 0;
    GS.heartBestCombo = 0;
    GS.heartTimerVal = 30;
    GS.heartGameActive = false;
    GS.heartLastPosition = null;
    GS.heartGameCompleted = false;

    $('heartScore').textContent = '0';
    $('heartTimer').textContent = '30';
    $('heartCombo').textContent = '0';
    $('heartArena').innerHTML = '<div class="arena-deco" aria-hidden="true"></div>';

    const msg = $('heartGameMessage');
    if (msg) { msg.classList.add('hidden'); msg.innerHTML = ''; }
    const fb = $('comboFeedback');
    if (fb) { fb.classList.add('hidden'); fb.textContent = ''; }

    const btn = $('heartGameBtn');
    btn.classList.remove('hidden');
    btn.textContent = 'Start \uD83C\uDFAF';
    btn.onclick = startHeartGame;
}

function startHeartGame() {
    GS.heartScore = 0;
    GS.heartCombo = 0;
    GS.heartTimerVal = 30;
    GS.heartGameActive = true;
    GS.heartLastPosition = null;
    $('heartScore').textContent = '0';
    $('heartTimer').textContent = '30';
    $('heartCombo').textContent = '0';
    $('heartGameMessage').classList.add('hidden');
    $('heartGameBtn').classList.add('hidden');
    $('heartArena').innerHTML = '<div class="arena-deco" aria-hidden="true"></div>';

    clearInterval(GS.heartTimerInterval);
    clearTimeout(GS.heartSpawnTimer);

    GS.heartTimerInterval = setInterval(() => {
        GS.heartTimerVal--;
        const timerEl = $('heartTimer');
        timerEl.textContent = GS.heartTimerVal;
        if (GS.heartTimerVal <= 10) {
            timerEl.innerHTML = '<span class="timer-warn">' + GS.heartTimerVal + '</span>';
        }
        if (GS.heartTimerVal <= 0) {
            clearInterval(GS.heartTimerInterval);
            clearTimeout(GS.heartSpawnTimer);
            endHeartGame(false);
        }
    }, 1000);

    spawnArenaHeart();
}

function spawnArenaHeart() {
    if (!GS.heartGameActive || GS.heartScore >= 12) return;
    const arena = $('heartArena');
    if (!arena) return;
    const aw = arena.clientWidth;
    const ah = arena.clientHeight;

    const heart = document.createElement('div');
    heart.className = 'arena-heart spawning';
    const size = 32 + Math.random() * 12;
    heart.style.fontSize = size + 'px';

    // Ensure hearts don't overlap the last one too much
    let x, y, tries = 0;
    do {
        x = 15 + Math.random() * Math.max(aw - size - 30, 30);
        y = 15 + Math.random() * Math.max(ah - size - 30, 30);
        tries++;
    } while (tries < 30 && GS.heartLastPosition &&
        Math.abs(x - GS.heartLastPosition.x) < size &&
        Math.abs(y - GS.heartLastPosition.y) < size);

    heart.style.left = x + 'px';
    heart.style.top = y + 'px';
    heart.style.transform = `rotate(${Math.random() * 24 - 12}deg)`;
    heart.innerHTML = '<span class="heart-icon">\u2764\uFE0F</span>';
    heart.setAttribute('role', 'button');
    heart.setAttribute('aria-label', 'Catch this heart');
    heart.tabIndex = 0;

    GS.heartLastPosition = { x, y };

    function catchHeart(e) {
        if (!GS.heartGameActive || heart.classList.contains('caught')) return;
        heart.classList.add('caught');
        sfxHeartCatch();

        GS.heartScore++;
        GS.heartCombo++;
        if (GS.heartCombo > GS.heartBestCombo) GS.heartBestCombo = GS.heartCombo;

        $('heartScore').textContent = GS.heartScore;
        $('heartCombo').textContent = GS.heartCombo;

        // Burst effect
        const rect = heart.getBoundingClientRect();
        const arenaRect = arena.getBoundingClientRect();
        spawnBurst(
            rect.left - arenaRect.left + rect.width / 2,
            rect.top - arenaRect.top + rect.height / 2,
            '#C2185B', 8, arena
        );

        // Float score
        const comboText = GS.heartCombo >= 3 ? ` +${GS.heartCombo}` : '+1';
        spawnFloatScore(rect.left - arenaRect.left, rect.top - arenaRect.top - 10, comboText, arena);

        // Combo feedback
        updateComboFeedback();

        setTimeout(() => { if (heart.parentElement) heart.remove(); }, 300);

        if (GS.heartScore >= 12) {
            GS.heartGameActive = false;
            clearInterval(GS.heartTimerInterval);
            clearTimeout(GS.heartSpawnTimer);
            setTimeout(() => endHeartGame(true), 400);
        }
    }

    heart.addEventListener('click', catchHeart);
    heart.addEventListener('touchstart', (e) => { e.preventDefault(); catchHeart(e); }, { passive: false });
    heart.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); catchHeart(e); }
    });

    arena.appendChild(heart);

    // Auto-remove after 2.2s if not caught, spawn next
    GS.heartSpawnTimer = setTimeout(() => {
        if (!heart.classList.contains('caught') && heart.parentElement) {
            heart.remove();
            GS.heartCombo = 0;
            $('heartCombo').textContent = '0';
            updateComboFeedback();
        }
        if (GS.heartGameActive && GS.heartScore < 12 && GS.heartTimerVal > 0) {
            spawnArenaHeart();
        }
    }, 2200);
}

function updateComboFeedback() {
    const fb = $('comboFeedback');
    if (!fb) return;
    const c = GS.heartCombo;
    if (c >= 12) { fb.textContent = 'PERFECT! \uD83C\uDF89'; }
    else if (c >= 9) { fb.textContent = 'Almost there! \u2764\uFE0F'; }
    else if (c >= 6) { fb.textContent = "You're getting fast! \uD83D\uDE33"; }
    else if (c >= 3) { fb.textContent = 'Nice! \uD83D\uDD25'; }
    else { fb.textContent = ''; fb.classList.add('hidden'); return; }
    fb.classList.remove('hidden');
    fb.style.animation = 'none';
    fb.offsetHeight;
    fb.style.animation = 'comboPop 0.3s ease';
}

function endHeartGame(won) {
    GS.heartGameActive = false;
    clearInterval(GS.heartTimerInterval);
    clearTimeout(GS.heartSpawnTimer);
    const arena = $('heartArena');
    arena.innerHTML = '<div class="arena-deco" aria-hidden="true"></div>';
    const msg = $('heartGameMessage');
    const btn = $('heartGameBtn');
    const fb = $('comboFeedback');
    if (fb) fb.classList.add('hidden');

    if (won) {
        GS.heartGameCompleted = true;
        completeStage('heartGame');
        sfxWin();
        msg.innerHTML = '<p>YOU CAUGHT THEM ALL! \u2764\uFE0F</p>' +
            '<p class="sub-message">Okay... you\'re officially good at this.</p>' +
            '<p class="sub-message">Best combo: ' + GS.heartBestCombo + ' \uD83D\uDD25</p>';
        msg.classList.remove('hidden');
        btn.textContent = 'Next Challenge \uD83E\uDDE0';
        btn.classList.remove('hidden');
        btn.onclick = () => { sfxPop(); showSection('memoryGame'); initMemoryGame(); };
    } else {
        sfxWrong();
        msg.innerHTML = '<p>Time\'s up! \uD83D\uDE2D</p>' +
            '<p class="sub-message">Caught ' + GS.heartScore + ' / 12 hearts.</p>';
        msg.classList.remove('hidden');
        btn.textContent = 'Try Again \uD83D\uDD04';
        btn.classList.remove('hidden');
        btn.onclick = initHeartGame;
    }
}

// ============================================
// GAME 2 — MEMORY MATCH
// ============================================
function initMemoryGame() {
    clearInterval(GS.memoryTimerInterval);
    GS.memoryPairsFound = 0;
    GS.memoryMoves = 0;
    GS.memoryFlipped = [];
    GS.memoryLocked = false;
    GS.memoryTimerVal = 60;
    GS.memoryGameActive = false;
    GS.memoryGameCompleted = false;

    $('memoryMoves').textContent = '0';
    $('memoryPairs').textContent = '0';
    $('memoryTimer').textContent = '60';
    const msg = $('memoryMessage');
    if (msg) { msg.classList.add('hidden'); msg.innerHTML = ''; }

    const symbols = ['\u2764\uFE0F', '\uD83C\uDF38', '\uD83C\uDF82', '\u2728', '\uD83C\uDF81', '\u2B50', '\uD83D\uDC97', '\uD83E\uDD8B'];
    const deck = shuffle([...symbols, ...symbols]);

    const grid = $('memoryGrid');
    grid.innerHTML = '';

    deck.forEach((sym, i) => {
        const card = document.createElement('div');
        card.className = 'memory-card';
        card.dataset.symbol = sym;
        card.dataset.index = i;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', 'Memory card ' + (i + 1));
        card.tabIndex = 0;

        card.innerHTML = '<div class="card-back"></div><div class="card-front">' + sym + '</div>';

        const handler = () => flipCard(card);
        card.addEventListener('click', handler);
        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handler(); }
        });
        grid.appendChild(card);
    });

    const btn = $('memoryBtn');
    btn.textContent = 'Start \uD83E\uDDE0';
    btn.classList.remove('hidden');
    btn.onclick = startMemoryGame;
}

function startMemoryGame() {
    GS.memoryGameActive = true;
    GS.memoryTimerVal = 60;
    GS.memoryMoves = 0;
    GS.memoryPairsFound = 0;
    GS.memoryFlipped = [];
    GS.memoryLocked = false;
    $('memoryMoves').textContent = '0';
    $('memoryPairs').textContent = '0';
    $('memoryTimer').textContent = '60';
    $('memoryMessage').classList.add('hidden');
    $('memoryBtn').classList.add('hidden');

    clearInterval(GS.memoryTimerInterval);
    GS.memoryTimerInterval = setInterval(() => {
        GS.memoryTimerVal--;
        const timerEl = $('memoryTimer');
        if (GS.memoryTimerVal <= 10) {
            timerEl.innerHTML = '<span class="timer-warn">' + GS.memoryTimerVal + '</span>';
        } else {
            timerEl.textContent = GS.memoryTimerVal;
        }
        if (GS.memoryTimerVal <= 0) {
            clearInterval(GS.memoryTimerInterval);
            endMemoryGame(false);
        }
    }, 1000);
}

function flipCard(card) {
    if (!GS.memoryGameActive || GS.memoryLocked || card.classList.contains('flipped') || card.classList.contains('matched')) return;

    sfxClick();
    card.classList.add('flipped');
    GS.memoryFlipped.push(card);

    if (GS.memoryFlipped.length === 2) {
        GS.memoryMoves++;
        $('memoryMoves').textContent = GS.memoryMoves;
        GS.memoryLocked = true;

        if (GS.memoryFlipped[0].dataset.symbol === GS.memoryFlipped[1].dataset.symbol) {
            // Match!
            GS.memoryFlipped[0].classList.add('matched');
            GS.memoryFlipped[1].classList.add('matched');

            // Sparkle effect
            GS.memoryFlipped.forEach(c => {
                const sparkle = document.createElement('div');
                sparkle.className = 'card-sparkle';
                c.appendChild(sparkle);
                setTimeout(() => sparkle.remove(), 700);
            });

            sfxMatch();
            GS.memoryPairsFound++;
            $('memoryPairs').textContent = GS.memoryPairsFound;
            GS.memoryFlipped = [];
            GS.memoryLocked = false;

            if (GS.memoryPairsFound === 8) {
                clearInterval(GS.memoryTimerInterval);
                GS.memoryGameActive = false;
                GS.memoryGameCompleted = true;
                completeStage('memoryGame');
                setTimeout(() => {
                    sfxWin();
                    const msg = $('memoryMessage');
                    msg.innerHTML = '<p>MEMORY MASTER! \uD83E\uDDE0\u2728</p>' +
                        '<p class="sub-message">Okay... you definitely remembered that.</p>' +
                        '<p class="sub-message">Completed in ' + GS.memoryMoves + ' moves, ' + (60 - GS.memoryTimerVal) + 's</p>';
                    msg.classList.remove('hidden');
                    const btn = $('memoryBtn');
                    btn.textContent = 'Open The Mystery Gifts \uD83C\uDF81';
                    btn.classList.remove('hidden');
                    btn.onclick = () => { sfxPop(); showSection('mysteryGifts'); initGiftGame(); };
                }, 500);
            }
        } else {
            // No match
            setTimeout(() => {
                GS.memoryFlipped.forEach(c => c.classList.remove('flipped'));
                GS.memoryFlipped = [];
                GS.memoryLocked = false;
            }, 700);
        }
    }
}

function endMemoryGame(won) {
    GS.memoryGameActive = false;
    clearInterval(GS.memoryTimerInterval);
    const msg = $('memoryMessage');
    const btn = $('memoryBtn');

    if (won) return; // Already handled by pair-matching logic

    sfxWrong();
    msg.innerHTML = '<p>Your memory needs a little recharge \uD83D\uDE02</p>' +
        '<p class="sub-message">Found ' + GS.memoryPairsFound + ' / 8 pairs in ' + GS.memoryMoves + ' moves.</p>';
    msg.classList.remove('hidden');
    btn.textContent = 'Try Again \uD83D\uDD04';
    btn.classList.remove('hidden');
    btn.onclick = initMemoryGame;
}

// ============================================
// GAME 3 — MYSTERY GIFTS
// ============================================
function initGiftGame() {
    GS.giftCorrectIndex = Math.floor(Math.random() * 3);
    GS.giftAttempts = 0;
    GS.giftFound = false;
    GS.giftGameCompleted = false;

    $$('.gift-box').forEach(g => {
        g.classList.remove('wrong', 'found', 'recovering');
        g.disabled = false;
    });
    const msg = $('giftMessage');
    if (msg) { msg.classList.add('hidden'); msg.innerHTML = ''; }
    const btn = $('giftContinueBtn');
    if (btn) btn.classList.add('hidden');
}

function openGift(index, el) {
    if (GS.giftFound) return;
    GS.giftAttempts++;
    sfxGiftOpen();
    const msg = $('giftMessage');

    if (index === GS.giftCorrectIndex) {
        // FOUND IT!
        GS.giftFound = true;
        GS.giftGameCompleted = true;
        el.classList.add('found');
        el.disabled = true;
        sfxGiftWin();
        completeStage('mysteryGifts');

        // Disable other boxes
        $$('.gift-box').forEach(g => {
            if (g !== el) g.classList.add('wrong');
        });

        msg.innerHTML = '<p>YOU FOUND IT! \u2764\uFE0F</p>' +
            '<p class="sub-message">Your final surprise is waiting...</p>';
        msg.classList.remove('hidden');
        $('giftContinueBtn').classList.remove('hidden');

        // Confetti on the gift
        spawnBurst(
            el.getBoundingClientRect().left + el.offsetWidth / 2,
            el.getBoundingClientRect().top + el.offsetHeight / 2,
            '#FFD54F', 12, document.body
        );
    } else {
        // Wrong gift
        el.classList.add('wrong');
        el.disabled = true;
        sfxWrong();

        const msgs = ['Nice try \uD83D\uDE02', 'Not this one!', 'Almost! \uD83D\uDE08'];
        msg.innerHTML = '<p>' + msgs[Math.floor(Math.random() * msgs.length)] + '</p>';
        msg.classList.remove('hidden');

        // Recover after 1.5s
        setTimeout(() => {
            el.classList.remove('wrong');
            el.classList.add('recovering');
            el.disabled = false;
            // If this was the 2nd wrong, force reveal the correct one
            if (GS.giftAttempts >= 2 && !GS.giftFound) {
                const correctBox = $$('.gift-box')[GS.giftCorrectIndex];
                if (correctBox) {
                    GS.giftFound = true;
                    GS.giftGameCompleted = true;
                    correctBox.classList.add('found');
                    correctBox.disabled = true;
                    $$('.gift-box').forEach(g => {
                        if (g !== correctBox) g.classList.add('wrong');
                    });
                    sfxGiftWin();
                    completeStage('mysteryGifts');
                    msg.innerHTML = '<p>YOU FOUND IT! \u2764\uFE0F</p>' +
                        '<p class="sub-message">Your final surprise is waiting...</p>';
                    msg.classList.remove('hidden');
                    $('giftContinueBtn').classList.remove('hidden');
                }
            }
        }, 1200);
    }
}

function unlockFinalQuestion() {
    sfxPop();
    completeStage('mysteryGifts');
    showSection('finalQuestion');
    initFinalQuestion();
}

// ============================================
// FINAL QUESTION MINI-GAME
// ============================================
function initFinalQuestion() {
    GS.noAttempts = 0;
    GS.finalAnswer = null;

    const t1 = $('finalText1'), t2 = $('finalText2'), t3 = $('finalText3');
    const btns = $('finalButtons'), noMsg = $('noMessage');

    [t1, t2, t3, btns].forEach(el => { if (el) el.classList.add('hidden'); });
    if (noMsg) noMsg.classList.add('hidden');

    // Reset NO button
    const noBtn = $('noBtn');
    if (noBtn) {
        noBtn.style.position = 'relative';
        noBtn.style.left = '0';
        noBtn.style.top = '0';
        noBtn.classList.remove('moving');
    }

    setTimeout(() => { if (t1) t1.classList.remove('hidden'); }, 500);
    setTimeout(() => { if (t2) t2.classList.remove('hidden'); }, 2200);
    setTimeout(() => { if (t3) t3.classList.remove('hidden'); }, 3800);
    setTimeout(() => { if (btns) btns.classList.remove('hidden'); }, 5200);
}

function positionNoButton() {
    const btn = $('noBtn');
    const yesBtn = $('yesBtn');
    const container = $('finalButtons');
    if (!btn || !yesBtn || !container) return;

    const cr = container.getBoundingClientRect();
    const yr = yesBtn.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    const btnW = br.width || 120;
    const btnH = br.height || 48;
    const pad = 8;

    const yesRelX = yr.left - cr.left;
    const yesRelY = yr.top - cr.top;

    // Difficulty scales with attempts
    const speed = Math.min(0.3 + GS.noAttempts * 0.05, 0.5);

    let x, y, tries = 0;
    const minDist = 60 + GS.noAttempts * 10;

    do {
        x = pad + Math.random() * Math.max(cr.width - btnW - pad * 2, 20);
        y = Math.random() * Math.max(cr.height - btnH - pad, 10);
        tries++;
    } while (tries < 80 && (
        Math.abs(x + btnW / 2 - (yesRelX + yr.width / 2)) < minDist &&
        Math.abs(y + btnH / 2 - (yesRelY + yr.height / 2)) < minDist * 0.6
    ));

    // Clamp inside container
    x = clamp(x, 0, cr.width - btnW);
    y = clamp(y, 0, cr.height - btnH);

    btn.classList.add('moving');
    btn.style.left = x + 'px';
    btn.style.top = y + 'px';
}

function handleNo() {
    GS.noAttempts++;
    sfxPop();
    positionNoButton();

    const noMsg = $('noMessage');
    const messages = [
        'Are you sure? \uD83D\uDE7A',
        'Really? \uD83D\uDE2D',
        'Think again!',
        'That button seems suspicious \uD83D\uDE08',
        'Nice try \uD83D\uDE02',
        'NO is running away!',
        'That button really doesn\'t want to be clicked \uD83D\uDE02',
        'Maybe YES is the better option? \uD83D\uDE08',
        'NO is getting nervous \uD83D\uDE2D',
        'Okay, you\'re really chasing it now \uD83D\uDE02'
    ];
    const idx = Math.min(GS.noAttempts - 1, messages.length - 1);
    noMsg.textContent = messages[idx];
    noMsg.classList.remove('hidden');
    clearTimeout(noMsg._hideTimer);
    noMsg._hideTimer = setTimeout(() => noMsg.classList.add('hidden'), 2500);
}

function handleYes() {
    if (GS.finalAnswer) return;
    GS.finalAnswer = 'yes';
    sfxWin();
    completeStage('finalQuestion');
    showSection('grandCelebration');
    initGrandCelebration();
}

function initGrandCelebration() {
    completeStage('grandCelebration');
    const particles = $('celebrationParticles');
    if (!particles) return;
    particles.innerHTML = '';

    spawnConfetti(particles, 120);

    for (let i = 0; i < 25; i++) {
        const heart = document.createElement('div');
        heart.textContent = '\u2764\uFE0F';
        heart.style.cssText = 'position:absolute;pointer-events:none;';
        heart.style.left = Math.random() * 100 + '%';
        heart.style.fontSize = (14 + Math.random() * 18) + 'px';
        heart.style.opacity = '0.5';
        heart.style.animation = `floatHeart ${10 + Math.random() * 15}s linear infinite`;
        heart.style.animationDelay = Math.random() * 8 + 's';
        particles.appendChild(heart);
    }

    const glow = document.createElement('div');
    glow.style.cssText = 'position:fixed;inset:0;background:radial-gradient(circle,rgba(194,24,91,0.15) 0%,transparent 60%);pointer-events:none;z-index:0;animation:glowPulse 2.5s ease-in-out infinite;';
    particles.appendChild(glow);

    initFireworks();
    launchFireworks();

    if (!GS.musicPlaying) toggleMusic();
}

// ---- SECRET EASTER EGG ----
function initEasterEgg() {
    const heart = $('glowingHeart');
    if (!heart) return;
    heart.addEventListener('click', () => {
        GS.heartClickCount++;
        if (GS.heartClickCount >= 5 && !GS.secretFound) {
            GS.secretFound = true;
            $('secretOverlay').classList.remove('hidden');
            GS.heartClickCount = 0;
        }
    });
}

function closeSecretMode() {
    $('secretOverlay').classList.add('hidden');
}

// ---- FULL REPLAY ----
function replayQuest() {
    sfxPop();
    // Clear all timers
    clearInterval(GS.heartTimerInterval);
    clearInterval(GS.memoryTimerInterval);
    clearTimeout(GS.heartSpawnTimer);
    clearTimeout(GS.musicLoopTimer);
    fwActive = false;
    GS.musicPlaying = false;
    $('musicBtn').classList.remove('muted');

    // Reset all state
    Object.assign(GS, {
        completedStages: [],
        heartClickCount: 0,
        candlesCompleted: false,
        candlesBlown: 0,
        heartGameCompleted: false, heartScore: 0, heartCombo: 0, heartBestCombo: 0,
        heartTimerVal: 30, heartGameActive: false, heartLastPosition: null,
        memoryGameCompleted: false, memoryMoves: 0, memoryPairsFound: 0,
        memoryFlipped: [], memoryLocked: false, memoryTimerVal: 60, memoryGameActive: false,
        giftGameCompleted: false, giftCorrectIndex: -1, giftAttempts: 0, giftFound: false,
        noAttempts: 0, finalAnswer: null, secretFound: false,
    });

    // Reset UI elements
    $$('.code-box').forEach(b => { b.value = ''; b.classList.remove('correct', 'incorrect'); });
    $('codeMessage').textContent = '';
    $('codeMessage').className = 'code-message';

    // Reset countdown
    ['count3', 'count2', 'count1'].forEach(id => {
        const el = $(id);
        if (el) { el.style.display = ''; el.style.opacity = '0'; el.style.animation = 'none'; }
    });
    $('revealContent').classList.add('hidden');

    // Reset letter
    const envelope = document.querySelector('.envelope');
    if (envelope) envelope.classList.remove('opened');
    const letterBtn = $('letterBtn');
    if (letterBtn) letterBtn.classList.remove('hidden');
    const envelopeContainer = $('envelopeContainer');
    if (envelopeContainer) envelopeContainer.classList.remove('hidden');
    const letterContent = $('letterContent');
    if (letterContent) letterContent.classList.add('hidden');

    // Reset gifts
    initGiftGame();

    // Reset final question
    $$('.final-text').forEach(el => el.classList.add('hidden'));
    $('finalButtons').classList.add('hidden');
    $('noMessage').classList.add('hidden');
    const noBtn = $('noBtn');
    if (noBtn) { noBtn.style.position = ''; noBtn.style.left = ''; noBtn.style.top = ''; noBtn.classList.remove('moving'); }

    // Reset celebration
    const celeb = $('celebrationParticles');
    if (celeb) celeb.innerHTML = '';

    // Reset secret overlay
    $('secretOverlay').classList.add('hidden');

    // Reset intro
    showSection('intro');
    setTimeout(initIntro, 300);
}

// ---- INIT ----
document.addEventListener('DOMContentLoaded', () => {
    initIntro();
    initEasterEgg();
    updateProgress('intro');
});

window.addEventListener('resize', () => {
    if (fwCanvas && fwCtx) {
        fwCanvas.width = window.innerWidth;
        fwCanvas.height = window.innerHeight;
    }
});
