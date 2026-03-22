// AI小人 — pixi-live2d-display 版本

const _LIVE2D_SCRIPTS = [
  'https://cubism.live2d.com/sdk-web/cubismcore/live2dcubismcore.min.js',
  'https://cdn.jsdelivr.net/gh/dylanNew/live2d/webgl/Live2D/lib/live2d.min.js',
  'https://cdn.jsdelivr.net/npm/pixi.js@6/dist/browser/pixi.min.js',
  'https://cdn.jsdelivr.net/npm/pixi-live2d-display/dist/index.min.js',
];

const _LIVE2D_MODELS = {
  chitose: 'https://cdn.jsdelivr.net/npm/live2d-widget-model-chitose@1.0.5/assets/chitose.model.json',
  nico:    'https://cdn.jsdelivr.net/npm/live2d-widget-model-nico@1.0.5/assets/nico.model.json',
  miku:    'https://cdn.jsdelivr.net/npm/live2d-widget-model-miku@1.0.5/assets/miku.model.json',
  wanko:   'https://cdn.jsdelivr.net/npm/live2d-widget-model-wanko@1.0.5/assets/wanko.model.json',
  tororo:  'https://cdn.jsdelivr.net/npm/live2d-widget-model-tororo@1.0.5/assets/tororo.model.json',
  hijiki:  'https://cdn.jsdelivr.net/npm/live2d-widget-model-hijiki@1.0.5/assets/hijiki.model.json',
};

const _GREETINGS = [
  '你好！今天准备学习什么呢？',
  '加油！你是最棒的学习者！',
  '有什么我可以帮助你的吗？',
  '学习时间到啦！',
  '保持专注，你会取得进步的！',
  '今天的学习计划完成了吗？',
  '有问题随时问我哦！',
];

// 全局脚本加载状态，避免重复注入
window._live2dScriptsReady = window._live2dScriptsReady || false;
window._live2dScriptCallbacks = window._live2dScriptCallbacks || [];

function _loadLive2DScripts(cb) {
  if (window._live2dScriptsReady) { cb(); return; }
  window._live2dScriptCallbacks.push(cb);
  if (window._live2dScriptCallbacks.length > 1) return; // 已在加载中
  const scripts = _LIVE2D_SCRIPTS;
  let i = 0;
  const next = () => {
    if (i >= scripts.length) {
      window._live2dScriptsReady = true;
      window._live2dScriptCallbacks.forEach(fn => fn());
      window._live2dScriptCallbacks = [];
      return;
    }
    // 跳过已存在的 script
    const existing = [...document.querySelectorAll('script')].find(s => s.src === scripts[i]);
    if (existing) { i++; next(); return; }
    const s = document.createElement('script');
    s.src = scripts[i++];
    s.onload = next;
    s.onerror = next;
    document.head.appendChild(s);
  };
  next();
}

function _getLive2DSettings() {
  try {
    const u = JSON.parse(localStorage.getItem('zhibanUser') || '{}');
    return u.live2d || {};
  } catch { return {}; }
}

class AICharacter {
  constructor() {
    this.greetings = _GREETINGS;
    this.timer = null;
    _loadLive2DScripts(() => this._init());
  }

  _init() {
    const cfg = _getLive2DSettings();
    if (cfg.visible === false) return; // 用户关闭了小人

    const pos = cfg.pos || 'right';
    const modelId = cfg.modelId || 'haru';
    const modelUrl = _LIVE2D_MODELS[modelId] || _LIVE2D_MODELS.haru;

    // 容器
    const wrap = document.createElement('div');
    wrap.id = 'ai-character';
    Object.assign(wrap.style, {
      position: 'fixed', bottom: '0',
      [pos === 'left' ? 'left' : 'right']: '20px',
      zIndex: '1000', cursor: 'pointer', width: '180px', height: '280px',
    });

    // 气泡
    const bubble = document.createElement('div');
    bubble.id = 'ai-speech-bubble';
    Object.assign(bubble.style, {
      position: 'absolute', bottom: '270px',
      [pos === 'left' ? 'left' : 'right']: '0',
      background: 'white', border: '1px solid #ddd',
      borderRadius: '10px', padding: '10px',
      maxWidth: '200px', fontSize: '13px', lineHeight: '1.5',
      boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
      display: 'none', zIndex: '1001', pointerEvents: 'none',
    });
    bubble.innerHTML = '<span id="ai-bubble-text"></span>';
    wrap.appendChild(bubble);

    // Canvas
    const canvas = document.createElement('canvas');
    canvas.width = 180; canvas.height = 280;
    canvas.style.display = 'block';
    wrap.appendChild(canvas);
    document.body.appendChild(wrap);

    wrap.addEventListener('click', () => { this._showGreeting(); this._randomMotion(); });

    if (typeof PIXI === 'undefined' || typeof PIXI.live2d === 'undefined') {
      this._fallback(wrap, canvas); return;
    }

    const app = new PIXI.Application({ view: canvas, width: 180, height: 280, transparent: true, backgroundAlpha: 0 });

    PIXI.live2d.Live2DModel.from(modelUrl).then(model => {
      app.stage.addChild(model);
      model.x = 90; model.y = 280; model.anchor.set(0.5, 1);
      const scale = Math.min(180 / model.internalModel.originalWidth, 280 / model.internalModel.originalHeight) * 1.1;
      model.scale.set(scale);
      this._model = model;
      this.timer = setInterval(() => {
        if (Math.random() > 0.6) this._randomMotion();
        if (Math.random() > 0.75) this._showGreeting();
      }, 10000);
      setTimeout(() => this._showGreeting(), 2000);
    }).catch(() => this._fallback(wrap, canvas));
  }

  _randomMotion() {
    if (!this._model) return;
    try { this._model.motion('tap_body'); } catch (_) {}
  }

  _showGreeting(text) {
    const bubble = document.getElementById('ai-speech-bubble');
    const span = document.getElementById('ai-bubble-text');
    if (!bubble || !span) return;
    span.textContent = text || this.greetings[Math.floor(Math.random() * this.greetings.length)];
    bubble.style.display = 'block';
    clearTimeout(this._bubbleTimer);
    this._bubbleTimer = setTimeout(() => { bubble.style.display = 'none'; }, 3500);
  }

  _fallback(wrap, canvas) {
    canvas.style.display = 'none';
    const img = document.createElement('div');
    img.id = 'ai-character-image';
    img.innerHTML = `<svg viewBox="0 0 100 100" width="120" height="120" xmlns="http://www.w3.org/2000/svg">
      <circle cx="50" cy="50" r="45" fill="#e3f2fd"/>
      <circle cx="35" cy="40" r="5" fill="#1976d2"/>
      <circle cx="65" cy="40" r="5" fill="#1976d2"/>
      <path d="M35 60 Q50 70 65 60" stroke="#1976d2" stroke-width="3" fill="none"/>
      <rect x="30" y="70" width="40" height="15" rx="5" fill="#2196f3"/>
    </svg>`;
    wrap.appendChild(img);
    this.timer = setInterval(() => { if (Math.random() > 0.75) this._showGreeting(); }, 10000);
    setTimeout(() => this._showGreeting(), 2000);
  }

  // 兼容旧接口
  showGreeting(text) { this._showGreeting(text); }
  triggerAction() { this._randomMotion(); }
  getCharacterOptions() { return []; }
  saveCharacter() {}
  stopAutoActions() { clearInterval(this.timer); }
}

let aiCharacter;
document.addEventListener('DOMContentLoaded', () => {
  aiCharacter = new AICharacter();
  window.aiCharacter = aiCharacter;
});

if (typeof window !== 'undefined') {
  window.AICharacter = AICharacter;
}
