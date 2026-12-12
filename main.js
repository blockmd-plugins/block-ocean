import { callHost, serve } from '/runtime/block-sdk.js';

const COAST = 'ocean-coast';
const COLORS = ['ocean-blue', 'ocean-green', 'ocean-clay'];
const copy = {
  zh: {
    title: '海洋', style: '主题样式', coast: '搭配海景', plain: '纯色海洋',
    accent: '强调色', colors: ['海洋蓝', '青野绿', '陶土橙'],
    appearance: '外观与字体', choose: '界面主题选「海洋」',
    sidebar: '侧栏装饰动画', motion: '简约或舒缓',
    apply: '应用海洋', failed: '无法切换主题，请重试。',
  },
  en: {
    title: 'Ocean', style: 'Style', coast: 'With scenery', plain: 'Colors only',
    accent: 'Accent color', colors: ['Ocean', 'Meadow', 'Clay'],
    appearance: 'Appearance & Fonts', choose: 'Set Theme to Ocean',
    sidebar: 'Sidebar Decoration', motion: 'Minimal or Calm',
    apply: 'Apply Ocean', failed: 'Could not apply Ocean. Please try again.',
  },
};
let t = copy.zh;
let color = COLORS[0];

function setLocale(locale) {
  t = String(locale).toLowerCase().startsWith('en') ? copy.en : copy.zh;
}

function currentSkin() {
  const skin = callHost('host.ui.theme_skin_state', {});
  if (COLORS.includes(skin.id)) color = skin.id;
  return skin;
}

function apply(id) {
  const skin = callHost('host.ui.set_theme_skin', { id, enabled: true });
  if (COLORS.includes(skin.id)) color = skin.id;
  return skin;
}

function settings(skin, status = '') {
  const scenic = skin.id === COAST;
  const style = scenic ? 'coast' : 'plain';
  const items = [{
    kind: 'segmented', id: 'style', label: t.style, value: style,
    options: [{ value: 'coast', label: t.coast }, { value: 'plain', label: t.plain }],
  }];
  if (scenic) {
    items.push({ kind: 'kv', rows: [
      { label: t.appearance, value: t.choose },
      { label: t.sidebar, value: t.motion },
    ] });
  } else {
    items.push({
      kind: 'segmented', id: 'color', label: t.accent, value: color,
      options: COLORS.map((value, i) => ({ value, label: t.colors[i] })),
    });
  }
  return {
    page: {
      title: t.title, status, cards: [{ id: 'ocean', items }],
      header_actions: skin.enabled ? [] : [{ id: 'apply', label: t.apply, variant: 'primary' }],
    },
    values: scenic ? { style } : { style, color },
  };
}

serve((method, params = {}) => {
  switch (method) {
    case 'plugin.initialize': {
      setLocale(params.locale);
      const skin = currentSkin();
      // Block restores the active skin at startup. Leave another plugin's choice alone.
      if (!skin.enabled && !skin.skin_id) apply(COAST);
      return { ready: true };
    }
    case 'plugin.render': {
      const skin = currentSkin();
      const values = params.values || {};
      // Block can send just the edited control, including after a page reload.
      const plain = values.style === 'plain' || (values.style === undefined && skin.id !== COAST);
      const next = plain ? (COLORS.includes(values.color) ? values.color : color) : COAST;
      if (next === skin.id) return settings(skin);
      try {
        return settings(apply(next));
      } catch {
        return settings(skin, t.failed);
      }
    }
    case 'plugin.action': {
      const skin = currentSkin();
      if (params.action_id === 'apply') {
        try {
          return { ok: true, ...settings(apply(skin.id)) };
        } catch {
          return { ok: false, status: t.failed, ...settings(skin, t.failed) };
        }
      }
      return { ok: false, ...settings(skin) };
    }
    case 'plugin.event':
      if (params.event === 'locale.changed') setLocale(params.locale);
      return { handled: params.event === 'locale.changed' };
    case 'plugin.shutdown':
      return { ok: true };
    default:
      throw new Error(t.failed);
  }
});
