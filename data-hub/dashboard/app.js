/* 그룹 데이터 허브 조회 화면.
   자료는 window.__HUB_DATA__(파일 하나짜리 사본) 또는 data.json(웹 게시)에서 읽는다.
   시간은 '월 번호'(2000년 1월=0)로 다룬다. 분기는 분기 말월, 연간은 12월 자리에 놓는다. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  function el(tag, attrs) {
    var n = document.createElement(tag), i, k;
    if (attrs) for (k in attrs) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'on') for (i in attrs.on) n.addEventListener(i, attrs.on[i]);
      else if (k === 'style') n.style.cssText = attrs[k];
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) n.setAttribute(k, attrs[k]);
    }
    for (i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined || c === false) continue;
      n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return n;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); return n; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem('hub.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('hub.' + k, JSON.stringify(v)); } catch (e) { /* 저장 불가 환경 */ } }
  };

  var D, IND = {}, BYNO = {}, charts = {}, cache = {};
  var SEGS = ['공통', '의류OEM', '패션', '콘텐츠', '출판', '자동차부품', '지주·재무', '생산국'];
  var BOARDS = [['exec', '경영진 요약'], ['공통', '거시·금융'], ['의류OEM', '의류OEM'], ['패션', '패션'], ['콘텐츠', '콘텐츠'], ['출판', '출판'], ['자동차부품', '자동차부품'], ['지주·재무', '지주·재무']];
  var ST_LABEL = { ok: '수집됨', fail: '수집 실패', blocked: '출처 접속 불가', key: '키 필요', manual: '수동 입력 대기', skip: '2단계 예정' };
  var TF_LABEL = { raw: '원래 값', idx: '지수화(시작=100)', yoy: '전년 같은 기간 대비', mom: '직전 기간 대비', ydiff: '전년 같은 기간 대비 차이' };
  /* 추천 비교. 한 칸에 여러 id를 적으면 앞에서부터 수집된 것을 쓴다(공식 통계 우선, 없으면 대체 소스). */
  var PRESETS = [
    { name: '원/달러 환율과 달러 가치', alt: [['FX_USDKRW_ECOS', 'FX_USDKRW', 'FX_USDKRW_Y'], ['FX_DXY_BROAD', 'FX_DXY']], tf: 'idx', range: '5y' },
    { name: '한미 금리', alt: [['KR_BASE_RATE', 'KR_POLICY_BIS', 'KR_CALL_OECD'], ['US_FFR_UPPER', 'US_FFR', 'US_CALL_OECD'], ['KR_KTB10Y', 'KR_10Y_OECD'], ['US_T10Y', 'US_10Y_OECD', 'US_T10Y_Y']], tf: 'raw', range: '5y' },
    { name: '의류 원가: 면화·유가', alt: [['CM_COTTON', 'CM_COTTON_FUT'], ['CM_DUBAI', 'CM_BRENT_FUT'], ['D_COTTON_KRW']], tf: 'idx', range: '5y' },
    { name: '미국 의류 수요와 재고', alt: [['US_RETAIL_CLOTHING'], ['US_RETAIL'], ['US_CLOTHING_INV_RATIO']], tf: 'yoy', range: '5y' },
    { name: '미국 소비와 물가', alt: [['US_REAL_RETAIL', 'US_RETAIL_OECD'], ['US_CPI', 'US_CPI_OECD'], ['US_INDPRO', 'US_IP_OECD']], tf: 'yoy', range: '5y' },
    { name: '의류 바이어 주가', alt: [['STK_TGT'], ['STK_WMT'], ['STK_GAP'], ['STK_NKE'], ['STK_LULU'], ['STK_RL']], tf: 'idx', range: '3y' },
    { name: '생산국 통화 (달러 대비)', alt: [['FX_USDVND'], ['FX_USDIDR'], ['FX_USDGTQ'], ['FX_USDKRW_ECOS', 'FX_USDKRW', 'FX_USDKRW_Y']], tf: 'idx', range: '5y' },
    { name: '미국 신용 스프레드와 변동성', alt: [['US_IG_OAS'], ['US_HY_OAS'], ['VIX', 'VIX_Y']], tf: 'raw', range: '10y' },
    { name: '자동차·금속: 완성차 주가와 알루미늄·구리', alt: [['STK_005380_KS'], ['STK_GM'], ['CM_ALUMINUM', 'CM_ALUMINUM_FUT'], ['CM_COPPER', 'CM_COPPER_FUT']], tf: 'idx', range: '5y' },
    { name: '제지 원가: 펄프·종이', alt: [['CM_PULP_PPI'], ['CM_PAPER_PPI']], tf: 'idx', range: '10y' },
    { name: '한국 물가·소비·수출', alt: [['KR_CPI', 'KR_CPI_OECD'], ['KR_RETAIL_IDX', 'KR_RETAIL_OECD'], ['KR_EXPORTS', 'KR_EXPORT_OECD']], tf: 'yoy', range: '5y' },
    { name: '주요국 경기선행지수', alt: [['KR_CLI_OECD'], ['US_CLI_OECD'], ['CN_CLI_OECD'], ['JP_CLI_OECD'], ['DE_CLI_OECD']], tf: 'raw', range: '10y' },
    { name: '주요 주가지수', alt: [['EQ_KOSPI_ECOS', 'EQ_KOSPI'], ['EQ_SP500', 'EQ_SP500_Y'], ['EQ_NIKKEI', 'EQ_NIKKEI_Y'], ['EQ_SHANGHAI']], tf: 'idx', range: '5y' },
    { name: '주요국·생산국 성장률 전망', alt: [['IMF_NGDP_RPCH_KOR', 'EO_GDPV_ANNPCT_KOR'], ['IMF_NGDP_RPCH_USA', 'EO_GDPV_ANNPCT_USA'], ['IMF_NGDP_RPCH_CHN', 'EO_GDPV_ANNPCT_CHN'], ['IMF_NGDP_RPCH_VNM', 'GEP_NYGDPMKTPKDZ_VNM'], ['IMF_NGDP_RPCH_IDN', 'GEP_NYGDPMKTPKDZ_IDN']], tf: 'raw', range: '10y' }
  ];
  function resolvePresets() {
    PRESETS.forEach(function (p) {
      p.ids = p.alt.map(function (a) { for (var i = 0; i < a.length; i++) if (D.s[a[i]]) return a[i]; return a[0]; });
    });
  }
  var state = {
    tab: 'overview', sel: [], tf: 'raw', range: '5y', from: null, to: null, kind: 'line', split: 'unit', agg: 'd',
    board: 'exec', table: false,
    rel: { x: null, y: null, tf: 'yoy', lag: 0 },
    cty: { fam: null, year: null, on: ['KOR', 'USA', 'CHN', 'VNM', 'IDN', 'GTM'] },
    cat: { q: '', c: '', seg: '', st: '', core: false },
    pick: { q: '', seg: '', all: false, open: {} }
  };

  /* ── 시간·숫자 ─────────────────────────────────────────── */
  function mod(a, b) { return ((a % b) + b) % b; }
  function mi(ym) { return (+ym.slice(0, 4) - 2000) * 12 + (+ym.slice(5, 7) - 1); }
  function ym(i) { var y = 2000 + Math.floor(i / 12), m = mod(i, 12) + 1; return y + '-' + (m < 10 ? '0' : '') + m; }
  function label(i, step) {
    var y = 2000 + Math.floor(i / 12), m = mod(i, 12) + 1;
    if (step === 12) return String(y);
    if (step === 3) return y + ' ' + Math.ceil(m / 3) + '분기';
    return y + '.' + (m < 10 ? '0' : '') + m;
  }
  var nfCompact = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 });
  function fmt(v) {
    if (v === null || v === undefined || isNaN(v)) return '–';
    var a = Math.abs(v), d = a >= 10000 ? 0 : a >= 100 ? 1 : a >= 1 ? 2 : 4;
    return v.toLocaleString('ko-KR', { maximumFractionDigits: d, minimumFractionDigits: a >= 1 && a < 100 ? Math.min(d, 2) : 0 });
  }
  function fmtAxis(v) { return Math.abs(v) >= 10000 ? nfCompact.format(v) : v.toLocaleString('ko-KR', { maximumFractionDigits: 2 }); }
  function signed(v, digits) { return (v > 0 ? '+' : '') + v.toFixed(digits === undefined ? 1 : digits); }
  function isRate(u) { return u === '%' || u === '%p' || u === 'p'; }
  function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  function slotColor(slot) { return css('--s' + (slot + 1)); }

  /* ── 계열 꺼내기·변환 ───────────────────────────────────── */
  function series(id, agg) {
    var key = id + '|' + (agg || 'd');
    if (cache[key]) return cache[key];
    var s = D.s[id];
    if (!s) return null;
    var which = s.e ? ((agg || 'd') === 'd' ? s.d : agg) : 'v';
    var x0, step;
    if (s.f === 'M') { x0 = mi(s.s); step = 1; }
    else if (s.f === 'Q') { x0 = (+s.s.slice(0, 4) - 2000) * 12 + (+s.s.slice(-1)) * 3 - 1; step = 3; }
    else { x0 = (+s.s - 2000) * 12 + 11; step = 12; }
    var out = { f: s.f, x0: x0, step: step, y: s[which] || s.v, fc: s.fc ? (s.fc - 2000) * 12 + 11 : null, hasAgg: !!s.e, ld: s.ld };
    out.x1 = x0 + (out.y.length - 1) * step;
    return (cache[key] = out);
  }
  function at(sr, x) {
    var k = (x - sr.x0) / sr.step;
    return k >= 0 && k < sr.y.length && k === Math.floor(k) ? sr.y[k] : null;
  }
  /* 마지막 실제 값의 위치(전망치 제외) */
  function lastIdx(sr) {
    for (var i = sr.y.length - 1; i >= 0; i--) {
      if (sr.y[i] !== null && (sr.fc === null || sr.x0 + i * sr.step < sr.fc)) return i;
    }
    return -1;
  }
  /* 변환: {y, unit}. 금리·비율(%)은 '대비'를 %p 차이로 계산한다. */
  function transform(sr, tf, unit, fromX) {
    var y = sr.y, n = y.length, out = new Array(n), i, lag, rate = isRate(unit);
    if (tf === 'raw') return { y: y, unit: unit };
    if (tf === 'idx') {
      var base = null;
      for (i = 0; i < n; i++) if (sr.x0 + i * sr.step >= fromX && y[i] !== null) { base = y[i]; break; }
      for (i = 0; i < n; i++) out[i] = (base !== null && base > 0 && y[i] !== null) ? y[i] / base * 100 : null;
      return { y: out, unit: '지수(시작=100)', bad: !(base > 0) };
    }
    lag = tf === 'mom' ? 1 : 12 / sr.step;
    for (i = 0; i < n; i++) {
      var a = y[i], b = i >= lag ? y[i - lag] : null;
      if (a === null || b === null) out[i] = null;
      else if (tf === 'ydiff' || rate) out[i] = a - b;
      else out[i] = b > 0 ? (a / b - 1) * 100 : null;
    }
    if (tf === 'ydiff') return { y: out, unit: unit === '%' ? '%p' : unit };
    return { y: out, unit: rate ? (unit === 'p' ? 'p' : '%p') : '%' };
  }
  function withY(sr, y) { return { f: sr.f, x0: sr.x0, step: sr.step, y: y, fc: sr.fc, x1: sr.x1 }; }

  /* ── 선택(담기) ─────────────────────────────────────────── */
  function isSel(id) { return state.sel.some(function (s) { return s.id === id; }); }
  function freeSlot(list) {
    for (var k = 0; k < 8; k++) if (!list.some(function (s) { return s.slot === k; })) return k;
    return -1;
  }
  function toggleSel(id, quiet) {
    if (isSel(id)) state.sel = state.sel.filter(function (s) { return s.id !== id; });
    else {
      if (!D.s[id]) { toast('아직 수집되지 않은 지표다: ' + ST_LABEL[IND[id].st]); return false; }
      var slot = freeSlot(state.sel);
      if (slot < 0) { toast('최대 8개까지 담을 수 있다. 하나를 빼고 다시 고른다.'); return false; }
      state.sel.push({ id: id, slot: slot });
    }
    if (!quiet) { syncHash(); renderPicker(); renderActive(); }
    return true;
  }
  function setSel(ids) {
    state.sel = [];
    ids.forEach(function (id) { if (D.s[id] && state.sel.length < 8) state.sel.push({ id: id, slot: state.sel.length }); });
  }

  /* ── 차트 공통 ──────────────────────────────────────────── */
  function chart(id) {
    var node = document.getElementById(id);
    if (!charts[id]) charts[id] = echarts.init(node, null, { renderer: 'canvas' });
    return charts[id];
  }
  function theme() {
    return { ink: css('--ink'), ink2: css('--ink-2'), line: css('--line'), axis: css('--axis'), surface: css('--surface') };
  }
  function tipBase(t) {
    return { confine: true, backgroundColor: t.surface, borderColor: t.line, borderWidth: 1, padding: [8, 10],
      textStyle: { color: t.ink, fontSize: 12 }, extraCssText: 'box-shadow:0 4px 16px rgba(0,0,0,.12);border-radius:8px;' };
  }
  function tipRow(color, value, name) {
    return '<div style="display:flex;gap:8px;align-items:center;white-space:nowrap">' +
      '<span style="width:14px;height:3px;border-radius:2px;background:' + color + ';flex:none"></span>' +
      '<b style="min-width:56px;text-align:right">' + esc(value) + '</b><span style="opacity:.75">' + esc(name) + '</span></div>';
  }

  /* 시간축 차트 옵션. items: [{name, color, sr(변환 후), unit, panel}] */
  function timeOption(items, o) {
    var t = theme(), step = Math.min.apply(null, items.map(function (it) { return it.sr.step; }));
    var cats = [], x;
    for (x = o.from; x <= o.to; x++) if (mod(x, step) === step - 1) cats.push(x);
    var labels = cats.map(function (c) { return label(c, step); });
    var panels = [], pIndex = {};
    items.forEach(function (it) {
      if (!(it.panel in pIndex)) { pIndex[it.panel] = panels.length; panels.push({ key: it.panel, title: it.panelTitle }); }
    });
    var n = panels.length, h = o.panelH || (n === 1 ? 360 : n === 2 ? 220 : 170), gap = 46;
    var top0 = (o.export ? (items.length > 4 ? 124 : 104) : 30), tops = panels.map(function (_, i) { return top0 + i * (h + gap); });
    var total = top0 + n * h + (n - 1) * gap + 36 + (o.export ? 26 : 0);
    var ser = [];
    items.forEach(function (it) {
      var p = pIndex[it.panel], vals = cats.map(function (c) { return at(it.sr, c); });
      var fcAt = it.sr.fc === null || it.sr.fc === undefined ? -1 : cats.findIndex(function (c) { return c >= it.sr.fc; });
      var last = -1, i;
      for (i = vals.length - 1; i >= 0; i--) if (vals[i] !== null && (fcAt < 0 || i < fcAt)) { last = i; break; }
      function mk(name, data, dashed) {
        var isBar = o.kind === 'bar';
        var s = { name: name, type: isBar ? 'bar' : 'line', xAxisIndex: p, yAxisIndex: p, data: data, connectNulls: true,
          itemStyle: { color: it.color, opacity: dashed && isBar ? 0.45 : 1, borderRadius: isBar ? [3, 3, 0, 0] : 0 }, _base: it.name, _fc: dashed };
        if (isBar) { s.barMaxWidth = 24; s.barGap = '10%'; }
        else {
          s.lineStyle = { width: 2, color: it.color, type: dashed ? [6, 4] : 'solid' };
          s.symbol = 'none'; s.showSymbol = true; s.emphasis = { disabled: true };
          if (o.kind === 'area' && !dashed) s.areaStyle = { color: it.color, opacity: 0.1 };
        }
        return s;
      }
      var actual = vals.map(function (v, i) {
        if (fcAt >= 0 && i >= fcAt) return null;
        if (i === last && o.kind !== 'bar') return { value: v, symbol: 'circle', symbolSize: 8, itemStyle: { color: it.color, borderColor: t.surface, borderWidth: 2 } };
        return v;
      });
      ser.push(mk(it.name, actual, false));
      if (fcAt >= 0) {
        var fc = vals.map(function (v, i) { return i >= fcAt || (i === last && o.kind !== 'bar') ? v : null; });
        if (fc.some(function (v) { return v !== null; })) ser.push(mk(it.name + ' (전망)', fc, true));
      }
    });
    var opt = {
      animation: false, backgroundColor: o.export ? t.surface : 'transparent',
      textStyle: { fontFamily: css('--font') },
      title: panels.map(function (p, i) {
        return { text: p.title, left: 8, top: tops[i] - 24, textStyle: { fontSize: 12, fontWeight: 500, color: t.ink2 } };
      }),
      grid: panels.map(function (_, i) { return { left: 66, right: 26, top: tops[i], height: h }; }),
      xAxis: panels.map(function (_, i) {
        return { type: 'category', gridIndex: i, data: labels, boundaryGap: o.kind === 'bar',
          axisLine: { lineStyle: { color: t.axis } }, axisTick: { show: false },
          axisLabel: { show: i === n - 1, color: t.ink2, hideOverlap: true, fontSize: 11 },
          axisPointer: { label: { show: false } } };
      }),
      yAxis: panels.map(function (_, i) {
        return { type: 'value', gridIndex: i, scale: o.kind !== 'bar', splitNumber: n > 2 ? 3 : 5,
          axisLabel: { color: t.ink2, fontSize: 11, formatter: fmtAxis }, splitLine: { lineStyle: { color: t.line } } };
      }),
      axisPointer: { link: [{ xAxisIndex: 'all' }], lineStyle: { color: t.axis, type: 'solid' } },
      tooltip: Object.assign(tipBase(t), {
        trigger: 'axis', axisPointer: { type: o.kind === 'bar' ? 'shadow' : 'line' },
        formatter: function (ps) {
          if (!ps.length) return '';
          var rows = '', seen = {};
          ps.forEach(function (p) {
            var v = p.value;
            if (v === null || v === undefined || v === '' || seen[p.seriesName]) return;
            var base = p.seriesName.replace(' (전망)', '');
            if (seen[base] && p.seriesName !== base) return;   /* 실제와 전망이 겹치는 이음점은 한 번만 */
            seen[p.seriesName] = seen[base] = 1;
            var it = items.find(function (q) { return q.name === base; });
            rows += tipRow(p.color, fmt(v) + (it ? ' ' + it.unit : ''), p.seriesName);
          });
          return '<div style="font-weight:600;margin-bottom:4px">' + esc(ps[0].axisValueLabel || ps[0].name) + '</div>' + rows;
        }
      }),
      series: ser
    };
    if (o.export) {
      opt.title.push({ text: o.title, subtext: o.subtitle, left: 8, top: 8, textStyle: { fontSize: 16, color: t.ink }, subtextStyle: { fontSize: 11, color: t.ink2 } });
      opt.title.push({ text: o.footer, left: 8, bottom: 6, textStyle: { fontSize: 10, fontWeight: 400, color: t.ink2 } });
      opt.legend = { top: 52, left: 8, itemWidth: 16, itemHeight: 3, icon: 'roundRect', textStyle: { color: t.ink, fontSize: 11 },
        data: ser.filter(function (s) { return !s._fc; }).map(function (s) { return s.name; }) };
    }
    return { option: opt, height: total, cats: cats, step: step };
  }

  /* ── 비교 차트 ──────────────────────────────────────────── */
  function rangeOf(firstX, lastX) {
    var n = { '1y': 12, '3y': 36, '5y': 60, '10y': 120 }[state.range];
    if (state.range === 'custom' && state.from !== null && state.to !== null) return [Math.max(firstX, Math.min(state.from, state.to)), Math.min(lastX, Math.max(state.from, state.to))];
    if (!n) return [firstX, lastX];
    return [Math.max(firstX, lastX - n + 1), lastX];
  }
  function compareItems() {
    var sel = state.sel.filter(function (s) { return D.s[s.id]; });
    if (!sel.length) return null;
    var raw = sel.map(function (s) { return { id: s.id, slot: s.slot, meta: IND[s.id], sr: series(s.id, state.agg) }; });
    var firstX = Math.min.apply(null, raw.map(function (r) { return r.sr.x0; }));
    var lastX = Math.max.apply(null, raw.map(function (r) { return r.sr.x1; }));
    /* 기본 기간의 끝은 실제 값이 있는 마지막 시점 + 전망 구간 */
    var rg = rangeOf(firstX, lastX), bad = [];
    var items = raw.map(function (r) {
      var tr = transform(r.sr, state.tf, r.meta.unit, rg[0]);
      if (tr.bad) bad.push(r.meta.name);
      var panel = state.split === 'each' ? r.id : tr.unit;
      return { id: r.id, name: r.meta.name, color: slotColor(r.slot), sr: withY(r.sr, tr.y), unit: tr.unit, meta: r.meta,
        panel: panel, panelTitle: state.split === 'each' ? r.meta.name + ' · ' + tr.unit : '단위: ' + tr.unit };
    });
    return { items: items, from: rg[0], to: rg[1], firstX: firstX, lastX: lastX, bad: bad };
  }
  function renderLegend(box, sel, onRemove) {
    clear(box);
    sel.forEach(function (s) {
      var m = IND[s.id];
      box.appendChild(el('span', { class: 'lg', style: '--c:' + slotColor(s.slot) },
        el('i'), el('span', { text: m.name }), el('span', { class: 'u', text: m.unit }),
        el('button', { type: 'button', 'aria-label': m.name + ' 빼기', title: '빼기', text: '×', on: { click: function () { onRemove(s.id); } } })));
    });
  }
  function renderCompare() {
    var c = compareItems(), node = $('#cmpChart');
    renderLegend($('#legend'), state.sel, function (id) { toggleSel(id); });
    $('#cmpEmpty').hidden = !!c;
    node.style.display = c ? '' : 'none';
    $('#statCard').hidden = !c;
    $('#tblCard').hidden = !c || !state.table;
    document.querySelectorAll('#v-compare .chart-foot button').forEach(function (b) { b.disabled = !c; });
    $('#aggSel').disabled = !state.sel.some(function (s) { var r = series(s.id); return r && r.hasAgg; });
    if (!c) {
      $('#cmpSrc').textContent = '';
      var st = clear($('#starter'));
      PRESETS.filter(function (p) { return p.ids.filter(function (id) { return D.s[id]; }).length >= 2; }).slice(0, 8).forEach(function (p) {
        st.appendChild(el('button', { type: 'button', class: 'chip', text: p.name, on: { click: function () { applyView({ ids: p.ids, tf: p.tf, range: p.range, kind: 'line', split: 'unit', agg: 'd' }); } } }));
      });
      return;
    }
    var built = timeOption(c.items, { from: c.from, to: c.to, kind: state.kind });
    node.style.height = built.height + 'px';
    var ch = chart('cmpChart');
    ch.resize();
    ch.setOption(built.option, true);
    $('#fromM').value = ym(c.from); $('#toM').value = ym(c.to);
    var srcs = [];
    c.items.forEach(function (it) { if (srcs.indexOf(it.meta.src) < 0) srcs.push(it.meta.src); });
    $('#cmpSrc').textContent = '출처: ' + srcs.join(', ') + (c.items.some(function (it) { return it.sr.fc !== null && it.sr.fc !== undefined && it.sr.fc <= c.to; }) ? ' · 점선은 전망치' : '') + (c.bad.length ? ' · 지수화 불가(시작 값이 0 이하): ' + c.bad.join(', ') : '');
    renderStats(c, built);
    if (state.table) renderTable(c, built);
  }
  function renderStats(c, built) {
    var tb = clear($('#statTbl'));
    $('#statRange').textContent = label(c.from, built.step) + ' ~ ' + label(c.to, built.step) + ' · ' + TF_LABEL[state.tf] + ' 기준';
    tb.appendChild(el('thead', null, el('tr', null, el('th', { text: '지표' }), el('th', { text: '단위' }), el('th', { text: '최근 값' }), el('th', { text: '시점' }),
      el('th', { text: '최고' }), el('th', { text: '최저' }), el('th', { text: '평균' }), el('th', { text: '표준편차' }), el('th', { text: '현재 위치', title: '기간 안에서 최근 값보다 낮은 값의 비율' }))));
    var body = el('tbody');
    c.items.forEach(function (it) {
      var pts = [], x;
      for (x = Math.max(c.from, it.sr.x0); x <= c.to; x += 1) {
        var v = at(it.sr, x);
        if (v !== null && (it.sr.fc === null || x < it.sr.fc)) pts.push([x, v]);
      }
      if (!pts.length) { body.appendChild(el('tr', null, el('td', { text: it.name }), el('td', { text: it.unit, class: 'l' }), el('td', { colspan: 7, class: 'l', text: '이 기간에 값이 없다' }))); return; }
      var vs = pts.map(function (p) { return p[1]; }), last = pts[pts.length - 1];
      var mx = pts.reduce(function (a, b) { return b[1] > a[1] ? b : a; }), mn = pts.reduce(function (a, b) { return b[1] < a[1] ? b : a; });
      var mean = vs.reduce(function (a, b) { return a + b; }, 0) / vs.length;
      var sd = Math.sqrt(vs.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / vs.length);
      var pct = Math.round(vs.filter(function (v) { return v < last[1]; }).length / Math.max(vs.length - 1, 1) * 100);
      body.appendChild(el('tr', null,
        el('td', null, el('span', { class: 'key', style: '--c:' + it.color }), it.name), el('td', { class: 'l', text: it.unit }),
        el('td', null, el('b', { text: fmt(last[1]) })), el('td', { text: label(last[0], it.sr.step) }),
        el('td', { text: fmt(mx[1]) + ' (' + label(mx[0], it.sr.step) + ')' }), el('td', { text: fmt(mn[1]) + ' (' + label(mn[0], it.sr.step) + ')' }),
        el('td', { text: fmt(mean) }), el('td', { text: fmt(sd) }), el('td', { text: '하위 ' + pct + '%' })));
    });
    tb.appendChild(body);
  }
  function tableMatrix(c, built) {
    var head = ['기간'].concat(c.items.map(function (it) { return it.name + ' (' + it.unit + ')'; }));
    var rows = built.cats.map(function (x) {
      return [label(x, built.step)].concat(c.items.map(function (it) { return at(it.sr, x); }));
    }).filter(function (r) { return r.slice(1).some(function (v) { return v !== null; }); });
    return { head: head, rows: rows };
  }
  function renderTable(c, built) {
    var m = tableMatrix(c, built), tb = clear($('#cmpTbl'));
    tb.appendChild(el('thead', null, el.apply(null, ['tr', null].concat(m.head.map(function (h) { return el('th', { text: h }); })))));
    var body = el('tbody');
    m.rows.slice().reverse().forEach(function (r) {
      body.appendChild(el.apply(null, ['tr', null].concat(r.map(function (v, i) { return el('td', { text: i ? fmt(v) : v }); }))));
    });
    tb.appendChild(body);
  }
  function toDelimited(head, rows, sep) {
    function cell(v) {
      if (v === null || v === undefined) return '';
      var s = String(v);
      return sep === ',' && /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s.replace(/\t/g, ' ');
    }
    return [head].concat(rows).map(function (r) { return r.map(cell).join(sep); }).join('\n');
  }
  function copyText(text, okMsg) {
    var done = function () { toast(okMsg); };
    var fallback = function () {
      var ta = el('textarea', { style: 'position:fixed;left:-9999px' }); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { showText('복사가 막혀 있다. 아래 내용을 직접 선택해 복사한다.', text); }
      ta.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  }
  function download(name, href) {
    var a = el('a', { href: href, download: name }); document.body.appendChild(a); a.click(); a.remove();
  }
  function exportPng() {
    var c = compareItems();
    if (!c) return;
    var names = c.items.map(function (it) { return it.name; });
    var title = names.length === 1 ? names[0] : names.length <= 3 ? names.join(' · ') : names[0] + ' 외 ' + (names.length - 1) + '개';
    var srcs = [];
    c.items.forEach(function (it) { if (srcs.indexOf(it.meta.src) < 0) srcs.push(it.meta.src); });
    var probe = timeOption(c.items, { from: c.from, to: c.to, kind: state.kind, export: true });
    var built = timeOption(c.items, { from: c.from, to: c.to, kind: state.kind, export: true, title: title,
      subtitle: TF_LABEL[state.tf] + ' · ' + label(c.from, probe.step) + ' ~ ' + label(c.to, probe.step),
      footer: '출처: ' + srcs.join(', ') + ' · 그룹 데이터 허브 ' + D.meta.built });
    var box = el('div', { style: 'position:fixed;left:-9999px;top:0;width:1100px;height:' + built.height + 'px' });
    document.body.appendChild(box);
    var ch = echarts.init(box, null, { renderer: 'canvas' });
    ch.setOption(built.option);
    var url = ch.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: css('--surface') });
    ch.dispose(); box.remove();
    var file = '데이터허브_' + D.meta.built + '.png';
    var body = el('div', { style: 'display:flex;flex-direction:column;gap:10px' },
      el('div', { class: 'row wrap' },
        el('button', { type: 'button', class: 'ghost', text: '그림 복사', on: { click: function () {
          fetch(url).then(function (r) { return r.blob(); }).then(function (b) {
            return navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]);
          }).then(function () { toast('그림을 복사했다. 보고서나 메신저에 붙여넣는다.'); },
            function () { toast('이 환경에서는 그림 복사가 막혀 있다. 그림을 우클릭하거나 길게 눌러 저장한다.'); });
        } } }),
        el('button', { type: 'button', class: 'ghost', text: '파일로 내려받기', on: { click: function () { download(file, url); } } }),
        el('span', { class: 'muted small', text: '내려받기가 안 되면 그림을 우클릭하거나 길게 눌러 저장한다.' })),
      el('img', { src: url, alt: title + ' 차트' }));
    showModal('그림으로 저장', body);
  }

  /* ── 한눈에 ─────────────────────────────────────────────── */
  function boardList() {
    /* 경영진 요약은 경영진 핵심(E)만, 부문 화면은 그 부문의 핵심(E·S) 전부.
       같은 내용의 공식 원본(pref)이 수집돼 있으면 대체 소스는 숨긴다. */
    return D.ind.filter(function (m) {
      if (m.pref && m.pref.split(';').some(function (p) { return D.s[p]; })) return false;
      return state.board === 'exec' ? m.core === 'E' : (m.core && m.seg.indexOf(state.board) >= 0);
    });
  }
  function change(sr, unit, i, lag) {
    var a = sr.y[i], b = i - lag >= 0 ? sr.y[i - lag] : null;
    if (a === null || b === null) return null;
    if (isRate(unit)) return { v: a - b, u: unit === 'p' ? 'p' : '%p' };
    return b > 0 ? { v: (a / b - 1) * 100, u: '%' } : null;
  }
  function changeText(ch) { return ch ? signed(ch.v, Math.abs(ch.v) < 10 ? 2 : 1) + ch.u : '–'; }
  function spark(sr, i) {
    var n = sr.step === 1 ? 36 : sr.step === 3 ? 16 : 12, pts = [], k;
    for (k = Math.max(0, i - n + 1); k <= i; k++) if (sr.y[k] !== null) pts.push([k, sr.y[k]]);
    if (pts.length < 3) return null;
    var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
    var x0 = xs[0], x1 = xs[xs.length - 1], lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys), W = 200, Hh = 34, pad = 5;
    var px = function (x) { return pad + (x - x0) / Math.max(x1 - x0, 1) * (W - 2 * pad); };
    var py = function (y) { return hi === lo ? Hh / 2 : Hh - pad - (y - lo) / (hi - lo) * (Hh - 2 * pad); };
    var d = pts.map(function (p, j) { return (j ? 'L' : 'M') + px(p[0]).toFixed(1) + ' ' + py(p[1]).toFixed(1); }).join(' ');
    var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + Hh); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
    var area = document.createElementNS(ns, 'path');
    area.setAttribute('d', d + ' L' + px(x1).toFixed(1) + ' ' + Hh + ' L' + px(x0).toFixed(1) + ' ' + Hh + ' Z');
    area.setAttribute('fill', css('--ink-2')); area.setAttribute('opacity', '0.08');
    var path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d); path.setAttribute('fill', 'none'); path.setAttribute('stroke', css('--ink-2')); path.setAttribute('stroke-width', '1.5');
    path.setAttribute('vector-effect', 'non-scaling-stroke'); path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(area); svg.appendChild(path);
    return el('span', { class: 'spark' }, svg, el('i', { style: 'left:' + (px(x1) / W * 100).toFixed(1) + '%;top:' + (py(ys[ys.length - 1]) / Hh * 100).toFixed(1) + '%' }));
  }
  function zOfLast(sr, unit, i) {
    /* 최근 변화가 지난 10년 월간 변화 분포에서 얼마나 벗어났는지 */
    var ds = [], k;
    for (k = Math.max(1, i - 120); k <= i; k++) { var c = change(sr, unit, k, 1); if (c) ds.push(c.v); }
    if (ds.length < 36) return null;
    var last = ds[ds.length - 1], hist = ds.slice(0, -1);
    var mu = hist.reduce(function (a, b) { return a + b; }, 0) / hist.length;
    var sd = Math.sqrt(hist.reduce(function (a, b) { return a + (b - mu) * (b - mu); }, 0) / hist.length);
    return sd > 0 ? (last - mu) / sd : null;
  }
  function openInCompare(id) {
    if (!isSel(id)) { if (!toggleSel(id, true)) return; }
    go('compare');
  }
  function renderOverview() {
    var chips = clear($('#boardChips'));
    BOARDS.forEach(function (b) {
      chips.appendChild(el('button', { type: 'button', class: 'chip', 'aria-pressed': String(state.board === b[0]), text: b[1],
        on: { click: function () { state.board = b[0]; LS.set('board', b[0]); renderOverview(); } } }));
    });
    var list = boardList(), have = list.filter(function (m) { return D.s[m.id]; });
    /* 같은 개념의 공식·대체 지표는 하나로 센다 */
    var concept = {}, got = {};
    D.ind.forEach(function (m) {
      if (!(state.board === 'exec' ? m.core === 'E' : (m.core && m.seg.indexOf(state.board) >= 0))) return;
      var k = m.pref ? m.pref.split(';')[0] : m.id;
      concept[k] = 1; if (D.s[m.id]) got[k] = 1;
    });
    var asof = mi(D.meta.this_month) - 1;
    $('#ovSub').textContent = '기준: ' + label(asof, 1) + '까지 확정된 월 자료 · 핵심 지표 ' + Object.keys(concept).length + '개 중 ' + Object.keys(got).length + '개 조회 가능 · 갱신 ' + D.meta.built;

    /* 크게 움직인 지표 */
    var mv = [];
    have.forEach(function (m) {
      var sr = series(m.id), i = lastIdx(sr);
      if (sr.step !== 1 || i < 0 || sr.x0 + i < asof - 2) return;
      var z = zOfLast(sr, m.unit, i);
      if (z !== null && Math.abs(z) >= 1.5) mv.push({ m: m, z: z, ch: change(sr, m.unit, i, 1), x: sr.x0 + i, v: sr.y[i] });
    });
    mv.sort(function (a, b) { return Math.abs(b.z) - Math.abs(a.z); });
    var box = clear($('#movers'));
    if (!mv.length) box.appendChild(el('p', { class: 'muted', text: '이번 달은 평소 범위(표준편차 1.5배)를 벗어난 지표가 없다.' }));
    mv.slice(0, 8).forEach(function (o) {
      box.appendChild(el('button', { type: 'button', class: 'mover', on: { click: function () { openInCompare(o.m.id); } } },
        el('span', { class: 'arrow ' + (o.z > 0 ? 'up' : 'down'), text: o.z > 0 ? '▲' : '▼', 'aria-hidden': 'true' }),
        el('span', { class: 'nm', text: o.m.name }),
        el('span', { class: 'ds', text: label(o.x, 1) + ' ' + fmt(o.v) + ' ' + o.m.unit + ' · 전월 대비 ' + changeText(o.ch) + ' · 평소 변동의 ' + Math.abs(o.z).toFixed(1) + '배' })));
    });

    /* 핵심 지표 타일 */
    var groups = {}, order = [];
    have.forEach(function (m) { var g = D.cats[m.c]; if (!groups[g]) { groups[g] = []; order.push(g); } groups[g].push(m); });
    var tg = clear($('#tileGroups'));
    tg.style.cssText = 'display:flex;flex-direction:column;gap:10px';
    order.sort().forEach(function (g) {
      tg.appendChild(el('div', { class: 'group-title', text: g.replace(/^\d+\s/, '') }));
      var grid = el('div', { class: 'tiles' });
      groups[g].forEach(function (m) {
        var sr = series(m.id), i = lastIdx(sr), lagY = 12 / sr.step;
        var prev = change(sr, m.unit, i, 1), yoy = change(sr, m.unit, i, lagY);
        var per = sr.step === 1 ? '전월' : sr.step === 3 ? '전분기' : '전년';
        /* 지수·수준 계열은 관행대로 '전년 대비'를 큰 숫자로, 수준은 작은 글씨로 */
        var head, sub;
        function diff(lag) { var a = sr.y[i], b = i - lag >= 0 ? sr.y[i - lag] : null; return a === null || b === null ? null : a - b; }
        if (m.view === 'yoy' && yoy) {
          head = el('span', { class: 'val' }, changeText(yoy), el('small', { text: '전년 대비' }));
          sub = el('span', { class: 'dl' }, el('span', null, '수준 ', el('b', { text: fmt(sr.y[i]) }), ' ' + m.unit), el('span', null, per + ' ', el('b', { text: changeText(prev) })));
        } else if ((m.view === 'chg' || m.view === 'ychg') && diff(m.view === 'chg' ? 1 : lagY) !== null) {
          var dv = diff(m.view === 'chg' ? 1 : lagY);
          head = el('span', { class: 'val' }, (dv > 0 ? '+' : '') + fmt(dv), el('small', { text: m.unit + ' · ' + (m.view === 'chg' ? per : '전년') + ' 대비 증감' }));
          sub = el('span', { class: 'dl' }, el('span', null, '수준 ', el('b', { text: fmt(sr.y[i]) }), ' ' + m.unit));
        } else {
          head = el('span', { class: 'val' }, fmt(sr.y[i]), el('small', { text: m.unit }));
          sub = el('span', { class: 'dl' }, el('span', null, per + ' ', el('b', { text: changeText(prev) })), sr.step < 12 ? el('span', null, '전년 ', el('b', { text: changeText(yoy) })) : null);
        }
        var t = el('button', { type: 'button', class: 'tile', title: '비교 차트에 담기 · 출처: ' + m.src, on: { click: function () { openInCompare(m.id); } } },
          el('span', { class: 'nm', text: m.name }), head, sub,
          spark(sr, i),
          el('span', { class: 'when' }, label(sr.x0 + i * sr.step, sr.step) + (sr.hasAgg ? (D.s[m.id].d === 'e' ? ' 월말' : ' 월평균') : ''),
            m.flags && m.flags.length ? el('span', { class: 'flag', style: 'margin-left:6px', title: m.flags.join(', '), text: '확인 필요' }) : null));
        grid.appendChild(t);
      });
      tg.appendChild(grid);
    });
    if (!have.length) tg.appendChild(el('div', { class: 'empty', text: '이 부문의 핵심 지표가 아직 수집되지 않았다. 아래 목록을 참고한다.' }));

    /* 12개월 열지도 */
    var heat = clear($('#heat')), months = [], k;
    for (k = asof - 11; k <= asof; k++) months.push(k);
    var hr = el('tr', null, el('th', { text: '' }));
    months.forEach(function (x) { hr.appendChild(el('th', { text: label(x, 1).slice(2) })); });
    heat.appendChild(el('thead', null, hr));
    var hb = el('tbody');
    have.filter(function (m) { return series(m.id).step === 1; }).slice(0, 30).forEach(function (m) {
      var sr = series(m.id), tr = transform(sr, 'yoy', m.unit, 0), s2 = withY(sr, tr.y), hist = [], x;
      for (x = asof - 131; x <= asof; x++) { var v = at(s2, x); if (v !== null) hist.push(v); }
      var sd = Math.sqrt(hist.reduce(function (a, b) { return a + b * b; }, 0) / Math.max(hist.length, 1)) || 1;
      var row = el('tr', null, el('th', { class: 'rowh', scope: 'row', title: m.name + ' · 눌러서 비교 차트에 담기', text: m.name, on: { click: function () { openInCompare(m.id); } } }));
      months.forEach(function (xm) {
        var v = at(s2, xm), td = el('td', { text: v === null ? '' : signed(v, 1) });
        if (v !== null) {
          var w = Math.round(Math.min(Math.abs(v) / sd / 2, 1) * 55);
          td.style.background = 'color-mix(in srgb, var(' + (v >= 0 ? '--up' : '--down') + ') ' + w + '%, var(--mid))';
          td.title = m.name + ' ' + label(xm, 1) + ': ' + signed(v, 2) + tr.unit;
        }
        row.appendChild(td);
      });
      hb.appendChild(row);
    });
    heat.appendChild(hb);

    /* 수집 대기 */
    var pend = list.filter(function (m) { return !D.s[m.id]; }), ul = clear($('#pending'));
    $('#pendingCard').hidden = !pend.length;
    pend.forEach(function (m) {
      ul.appendChild(el('li', null, el('span', { class: 'pill ' + (m.st === 'fail' ? 'bad' : 'wait'), text: ST_LABEL[m.st] || m.st }), el('span', { text: m.name })));
    });
  }

  /* ── 관계 분석 ──────────────────────────────────────────── */
  function corr(a, b) {
    var n = a.length, i, sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
    if (n < 8) return null;
    for (i = 0; i < n; i++) { sa += a[i]; sb += b[i]; saa += a[i] * a[i]; sbb += b[i] * b[i]; sab += a[i] * b[i]; }
    var den = Math.sqrt((saa - sa * sa / n) * (sbb - sb * sb / n));
    return den > 0 ? (sab - sa * sb / n) / den : null;
  }
  function pairs(sx, sy, lag, from, to) {
    var xs = [], ys = [], ts = [], t;
    for (t = from; t <= to; t++) { var a = at(sx, t - lag), b = at(sy, t); if (a !== null && b !== null) { xs.push(a); ys.push(b); ts.push(t); } }
    return { xs: xs, ys: ys, ts: ts };
  }
  function renderRelation() {
    var cand = state.sel.filter(function (s) { return D.s[s.id] && series(s.id).step === 1; });
    var ok = cand.length >= 2;
    $('#relEmpty').hidden = ok; $('#relBody').style.display = ok ? '' : 'none';
    ['relX', 'relY'].forEach(function (id, k) {
      var sel = clear($('#' + id));
      cand.forEach(function (s) { sel.appendChild(el('option', { value: s.id, text: IND[s.id].name })); });
      var key = k ? 'y' : 'x';
      if (!cand.some(function (s) { return s.id === state.rel[key]; })) state.rel[key] = cand[k] ? cand[k].id : null;
      if (state.rel[key]) sel.value = state.rel[key];
    });
    if (ok && state.rel.x === state.rel.y) { state.rel.y = cand.filter(function (s) { return s.id !== state.rel.x; })[0].id; $('#relY').value = state.rel.y; }
    $('#relTf').value = state.rel.tf; $('#relLag').value = state.rel.lag;
    $('#relLagOut').textContent = (state.rel.lag > 0 ? '+' : '') + state.rel.lag + '개월';
    if (!ok) return;
    var mx = IND[state.rel.x], my = IND[state.rel.y], t = theme();
    var rx = series(state.rel.x, state.agg), ry = series(state.rel.y, state.agg);
    var tx = transform(rx, state.rel.tf, mx.unit, 0), ty = transform(ry, state.rel.tf, my.unit, 0);
    var sx = withY(rx, tx.y), sy = withY(ry, ty.y);
    var from = Math.max(rx.x0, ry.x0), to = Math.min(rx.x1, ry.x1) + 12;
    var n = { '1y': 12, '3y': 36, '5y': 60, '10y': 120 }[state.range];
    if (n) from = Math.max(from, Math.min(rx.x1, ry.x1) - n + 1);
    var p = pairs(sx, sy, state.rel.lag, from, to), r = corr(p.xs, p.ys);
    var pill = $('#relR');
    pill.className = 'pill none';
    pill.textContent = r === null ? '표본 부족' : '상관계수 ' + r.toFixed(2) + ' · ' + p.xs.length + '개월';
    $('#relNote').textContent = (state.rel.lag ? 'X를 ' + Math.abs(state.rel.lag) + '개월 ' + (state.rel.lag > 0 ? '앞선' : '늦은') + ' 값으로 맞춤 · ' : '') +
      (p.ts.length ? label(p.ts[0], 1) + ' ~ ' + label(p.ts[p.ts.length - 1], 1) : '') + ' · ' + { yoy: '전년 같은 달 대비', raw: '원래 값', mom: '전월 대비' }[state.rel.tf] + ' · 기간은 비교 차트의 기간 설정을 따른다';
    var data = p.xs.map(function (x, i) { return [x, p.ys[i], p.ts[i]]; });
    var ser = [{ type: 'scatter', data: data.slice(0, -1), symbolSize: 8, itemStyle: { color: css('--s1'), opacity: 0.55, borderColor: t.surface, borderWidth: 1 } }];
    if (data.length) ser.push({ type: 'scatter', data: [data[data.length - 1]], symbolSize: 13, itemStyle: { color: css('--s2'), borderColor: t.surface, borderWidth: 2 },
      label: { show: true, formatter: '최근', position: 'top', color: t.ink, fontSize: 11 } });
    if (r !== null) {
      var nn = p.xs.length, mxv = p.xs.reduce(function (a, b) { return a + b; }, 0) / nn, myv = p.ys.reduce(function (a, b) { return a + b; }, 0) / nn;
      var sxx = 0, sxy = 0;
      p.xs.forEach(function (x, i) { sxx += (x - mxv) * (x - mxv); sxy += (x - mxv) * (p.ys[i] - myv); });
      var b1 = sxy / sxx, b0 = myv - b1 * mxv, lo = Math.min.apply(null, p.xs), hi = Math.max.apply(null, p.xs);
      ser.push({ type: 'line', data: [[lo, b0 + b1 * lo], [hi, b0 + b1 * hi]], symbol: 'none', silent: true, lineStyle: { color: t.ink2, width: 1.5, type: [6, 4] } });
    }
    chart('relScatter').setOption({
      animation: false, textStyle: { fontFamily: css('--font') }, grid: { left: 64, right: 24, top: 36, bottom: 52 },
      title: { text: '세로(Y): ' + my.name + ' (' + ty.unit + ')', left: 8, top: 6, textStyle: { fontSize: 11, fontWeight: 400, color: t.ink2 } },
      xAxis: { type: 'value', scale: true, name: '가로(X): ' + mx.name + ' (' + tx.unit + ')', nameLocation: 'middle', nameGap: 30, nameTextStyle: { color: t.ink2, fontSize: 11 },
        axisLabel: { color: t.ink2, formatter: fmtAxis }, splitLine: { lineStyle: { color: t.line } }, axisLine: { lineStyle: { color: t.axis } } },
      yAxis: { type: 'value', scale: true,
        axisLabel: { color: t.ink2, formatter: fmtAxis }, splitLine: { lineStyle: { color: t.line } } },
      tooltip: Object.assign(tipBase(t), { trigger: 'item', formatter: function (q) {
        if (!q.value || q.value.length < 3) return '';
        return '<div style="font-weight:600;margin-bottom:4px">' + esc(label(q.value[2], 1)) + '</div>' +
          tipRow(css('--s1'), fmt(q.value[0]) + ' ' + tx.unit, 'X ' + mx.name) + tipRow(css('--s2'), fmt(q.value[1]) + ' ' + ty.unit, 'Y ' + my.name);
      } }),
      series: ser
    }, true);
    var lags = [], rs = [], best = 0, k;
    for (k = -12; k <= 12; k++) {
      var q = pairs(sx, sy, k, from, to), rr = corr(q.xs, q.ys);
      lags.push((k > 0 ? '+' : '') + k); rs.push(rr === null ? null : +rr.toFixed(3));
      if (rr !== null && Math.abs(rr) > Math.abs(rs[best] || 0)) best = k + 12;
    }
    chart('relLagChart').setOption({
      animation: false, textStyle: { fontFamily: css('--font') }, grid: { left: 48, right: 16, top: 20, bottom: 48 },
      xAxis: { type: 'category', data: lags, name: 'X가 앞선 개월 수', nameLocation: 'middle', nameGap: 30, nameTextStyle: { color: t.ink2, fontSize: 11 },
        axisLabel: { color: t.ink2, fontSize: 11 }, axisTick: { show: false }, axisLine: { lineStyle: { color: t.axis } } },
      yAxis: { type: 'value', min: -1, max: 1, axisLabel: { color: t.ink2 }, splitLine: { lineStyle: { color: t.line } } },
      tooltip: Object.assign(tipBase(t), { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: function (ps) {
        return '<div style="font-weight:600;margin-bottom:4px">시차 ' + esc(ps[0].name) + '개월</div>' + tipRow(ps[0].color, ps[0].value === null ? '–' : ps[0].value.toFixed(2), '상관계수');
      } }),
      series: [{ type: 'bar', barMaxWidth: 18, data: rs.map(function (v, i) {
        return { value: v, itemStyle: { color: i === best ? css('--s1') : t.axis, borderRadius: v >= 0 ? [3, 3, 0, 0] : [0, 0, 3, 3] } };
      }), label: { show: true, position: 'top', color: t.ink, fontSize: 11, formatter: function (q) { return q.dataIndex === best && q.value !== null ? q.value.toFixed(2) : ''; } } }]
    }, true);
  }

  /* ── 국가 비교 ──────────────────────────────────────────── */
  var FAMS = null;
  function families() {
    if (FAMS) return FAMS;
    FAMS = []; var by = {};
    D.ind.forEach(function (m) {
      if (!/^(IMF|WB|EO|GEP)_/.test(m.id) || !D.s[m.id]) return;
      var cut = m.id.lastIndexOf('_'), fam = m.id.slice(0, cut), cc = m.id.slice(cut + 1), sp = m.name.indexOf(' ');
      if (!by[fam]) { by[fam] = { key: fam, name: m.name.slice(sp + 1), unit: m.unit, src: m.src, list: [] }; FAMS.push(by[fam]); }
      by[fam].list.push({ cc: cc, cname: m.name.slice(0, sp), id: m.id });
    });
    return FAMS;
  }
  function renderCountries() {
    var fams = families(), fsel = clear($('#ctyInd'));
    if (!fams.length) { $('#ctyBarTitle').textContent = '국가별 연간 자료가 아직 수집되지 않았다'; return; }
    fams.forEach(function (f) { fsel.appendChild(el('option', { value: f.key, text: f.name + ' — ' + f.src })); });
    if (!fams.some(function (f) { return f.key === state.cty.fam; })) state.cty.fam = (fams.find(function (f) { return /^(IMF_NGDP_RPCH|EO_GDPV_ANNPCT)$/.test(f.key); }) || fams[0]).key;
    fsel.value = state.cty.fam;
    var fam = fams.find(function (f) { return f.key === state.cty.fam; });
    var srs = fam.list.map(function (c) { return { c: c, sr: series(c.id) }; });
    var fc = srs[0].sr.fc, y0 = 9999, y1 = 0;
    srs.forEach(function (o) { y0 = Math.min(y0, 2000 + Math.floor(o.sr.x0 / 12)); y1 = Math.max(y1, 2000 + Math.floor(o.sr.x1 / 12)); });
    var fcYear = fc === null ? null : 2000 + Math.floor(fc / 12);
    var lastActual = fcYear ? fcYear - 1 : y1;
    /* 실제 값이 절반 이상 나라에 있는 마지막 해를 기본으로 */
    var def = lastActual, yy;
    for (yy = lastActual; yy >= y0; yy--) {
      var cnt = srs.filter(function (o) { return at(o.sr, (yy - 2000) * 12 + 11) !== null; }).length;
      if (cnt >= srs.length / 2) { def = yy; break; }
    }
    var ysel = clear($('#ctyYear'));
    for (yy = y1; yy >= Math.max(y0, 1990); yy--) ysel.appendChild(el('option', { value: yy, text: yy + (fcYear && yy >= fcYear ? ' (전망)' : '') }));
    if (!state.cty.year || state.cty.year > y1 || state.cty.year < y0) state.cty.year = def;
    ysel.value = state.cty.year;
    var chips = clear($('#ctyChips'));
    fam.list.forEach(function (c) {
      var on = state.cty.on.indexOf(c.cc) >= 0;
      chips.appendChild(el('button', { type: 'button', class: 'chip', 'aria-pressed': String(on), text: c.cname, on: { click: function () {
        if (on) state.cty.on = state.cty.on.filter(function (x) { return x !== c.cc; });
        else if (state.cty.on.length >= 8) { toast('추이는 8개 나라까지 그린다.'); return; }
        else state.cty.on.push(c.cc);
        renderCountries();
      } } }));
    });
    var t = theme(), X = (state.cty.year - 2000) * 12 + 11, isFc = fcYear && state.cty.year >= fcYear;
    var ranked = srs.map(function (o) { return { name: o.c.cname, v: at(o.sr, X) }; }).filter(function (o) { return o.v !== null; })
      .sort(function (a, b) { return a.v - b.v; });
    $('#ctyBarTitle').textContent = fam.name + ' · ' + state.cty.year + (isFc ? ' (전망)' : '') + ' · ' + fam.unit;
    $('#ctyBar').style.height = Math.max(200, ranked.length * 30 + 40) + 'px';
    var cb = chart('ctyBar'); cb.resize();
    cb.setOption({
      animation: false, textStyle: { fontFamily: css('--font') }, grid: { left: 96, right: 70, top: 8, bottom: 24 },
      xAxis: { type: 'value', axisLabel: { color: t.ink2, formatter: fmtAxis }, splitLine: { lineStyle: { color: t.line } } },
      yAxis: { type: 'category', data: ranked.map(function (o) { return o.name; }), axisTick: { show: false }, axisLine: { lineStyle: { color: t.axis } }, axisLabel: { color: t.ink, fontSize: 12 } },
      tooltip: Object.assign(tipBase(t), { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: function (ps) {
        return '<div style="font-weight:600;margin-bottom:4px">' + esc(ps[0].name) + '</div>' + tipRow(ps[0].color, fmt(ps[0].value) + ' ' + fam.unit, state.cty.year + (isFc ? ' 전망' : ''));
      } }),
      series: [{ type: 'bar', barMaxWidth: 18, data: ranked.map(function (o) {
        return { value: o.v, itemStyle: { color: css('--s1'), opacity: isFc ? 0.5 : 1, borderRadius: o.v >= 0 ? [0, 3, 3, 0] : [3, 0, 0, 3] } };
      }), label: { show: true, position: 'right', color: t.ink, fontSize: 11, formatter: function (q) { return Math.abs(q.value) >= 1e6 ? nfCompact.format(q.value) : fmt(q.value); } } }]
    }, true);
    var on = fam.list.filter(function (c) { return state.cty.on.indexOf(c.cc) >= 0; });
    var items = on.map(function (c) {
      var slot = state.cty.on.indexOf(c.cc);
      return { name: c.cname, color: slotColor(slot), sr: series(c.id), unit: fam.unit, panel: 'one', panelTitle: '단위: ' + fam.unit };
    });
    var lg = clear($('#ctyLegend'));
    items.forEach(function (it) { lg.appendChild(el('span', { class: 'lg', style: '--c:' + it.color + ';padding-right:10px' }, el('i'), el('span', { text: it.name }))); });
    if (items.length) {
      var from = Math.max((Math.max(y0, y1 - 24) - 2000) * 12 + 11, Math.min.apply(null, items.map(function (it) { return it.sr.x0; })));
      var built = timeOption(items, { from: from, to: (y1 - 2000) * 12 + 11, kind: 'line', panelH: 300 });
      $('#ctyLine').style.height = built.height + 'px';
      var cl = chart('ctyLine'); cl.resize(); cl.setOption(built.option, true);
    } else if (charts.ctyLine) charts.ctyLine.clear();
    /* 표: 나라 × 최근 12개 연도 */
    var years = [], tb = clear($('#ctyTbl'));
    for (yy = Math.min(y1, state.cty.year + 5); yy > Math.min(y1, state.cty.year + 5) - 12 && yy >= y0; yy--) years.unshift(yy);
    var hr = el('tr', null, el('th', { text: '나라' }));
    years.forEach(function (y) { hr.appendChild(el('th', { text: y + (fcYear && y >= fcYear ? ' 전망' : '') })); });
    tb.appendChild(el('thead', null, hr));
    var body = el('tbody');
    srs.forEach(function (o) {
      var tr = el('tr', null, el('td', { text: o.c.cname }));
      years.forEach(function (y) { tr.appendChild(el('td', { text: fmt(at(o.sr, (y - 2000) * 12 + 11)) })); });
      body.appendChild(tr);
    });
    tb.appendChild(body);
    renderCountries.tsv = function () {
      return toDelimited(['나라'].concat(years.map(String)), srs.map(function (o) {
        return [o.c.cname].concat(years.map(function (y) { return at(o.sr, (y - 2000) * 12 + 11); }));
      }), '\t');
    };
  }

  /* ── 지표 목록 ──────────────────────────────────────────── */
  function statusOf(m) { return m.has && m.st !== 'ok' ? 'stale' : m.st; }
  function statusPill(m) {
    var s = statusOf(m);
    if (s === 'ok') return el('span', { class: 'pill ok', text: '수집됨' });
    if (s === 'stale') return el('span', { class: 'pill bad', title: m.msg || '', text: '이전 자료 (이번 수집 실패)' });
    return el('span', { class: 'pill ' + (s === 'fail' ? 'bad' : 'wait'), title: s === 'blocked' ? '이번 수집 환경에서 출처 서버에 접속하지 못했다. 지표 코드 문제는 아니다.' : (m.msg || ''), text: ST_LABEL[s] || s });
  }
  function latestOf(m) {
    if (!D.s[m.id]) return null;
    var sr = series(m.id), i = lastIdx(sr);
    return i < 0 ? null : { when: label(sr.x0 + i * sr.step, sr.step), v: sr.y[i] };
  }
  function catRows() {
    var f = state.cat, q = f.q.trim().toLowerCase();
    return D.ind.filter(function (m) {
      if (f.c !== '' && m.c !== +f.c) return false;
      if (f.seg && m.seg.indexOf(f.seg) < 0) return false;
      if (f.core && !m.core) return false;
      if (f.st && (f.st === 'has' ? !m.has : statusOf(m) !== f.st)) return false;
      return !q || (m.name + ' ' + m.id + ' ' + m.src + ' ' + m.sub + ' ' + m.note).toLowerCase().indexOf(q) >= 0;
    });
  }
  function renderCatalog() {
    var cnt = { ok: 0, key: 0, manual: 0, skip: 0, blocked: 0, fail: 0 };
    D.ind.forEach(function (m) { cnt[m.has ? 'ok' : (m.st in cnt ? m.st : 'skip')]++; });
    $('#catSub').textContent = '정의한 지표 ' + D.ind.length.toLocaleString('ko-KR') + '개 · 자료 있음 ' + cnt.ok.toLocaleString('ko-KR') + '개 · 갱신 ' + D.meta.built;
    var meter = clear($('#catMeter')), bar = el('div', { class: 'meter', role: 'img', 'aria-label': '수집 현황' });
    [['ok', '--ok', '자료 있음'], ['key', '--s1', '키 필요'], ['manual', '--axis', '수동 입력 대기'], ['skip', '--line', '2단계 예정'], ['blocked', '--warn', '출처 접속 불가'], ['fail', '--bad', '수집 실패']].forEach(function (a) {
      if (!cnt[a[0]]) return;
      bar.appendChild(el('i', { style: 'width:' + (cnt[a[0]] / D.ind.length * 100) + '%;background:var(' + a[1] + ')' }));
      meter.appendChild(el('span', null, el('span', { style: 'display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:5px;background:var(' + a[1] + ')' }), a[2] + ' ' + cnt[a[0]].toLocaleString('ko-KR')));
    });
    meter.insertBefore(bar, meter.firstChild);
    var rows = catRows(), tb = clear($('#catTbl'));
    tb.appendChild(el('thead', null, el.apply(null, ['tr', null].concat(['지표', '대분류', '부문', '주기', '단위', '출처', '자동화', '공유 범위', '상태', '최근 시점', '최근 값', '비고'].map(function (h, i) {
      return el('th', { text: h, class: i < 9 || i === 11 ? 'l' : '' });
    })))));
    var body = el('tbody'), FQ = { D: '일', W: '주', M: '월', Q: '분기', A: '연' }, GR = { A: '자동', B: '자동(키 필요)', C: '수동' };
    rows.forEach(function (m) {
      var lt = latestOf(m);
      body.appendChild(el('tr', { on: { click: function () { if (m.has) openInCompare(m.id); else toast('아직 수집되지 않은 지표다: ' + (ST_LABEL[m.st] || m.st) + (m.msg ? ' — ' + m.msg : '')); } } },
        el('td', { class: 'wrap' }, m.core ? el('span', { title: m.core === 'E' ? '경영진 핵심 지표' : '부문 핵심 지표', text: '★ ', style: 'color:var(--accent)' }) : null, m.name,
          m.flags && m.flags.length ? el('span', { class: 'flag', style: 'margin-left:6px', text: m.flags.join(', ') }) : null,
          m.x && m.x.ok === false ? el('span', { class: 'flag', style: 'margin-left:6px', text: '교차검증 차이 ' + m.x.worst }) : null),
        el('td', { class: 'l', text: D.cats[m.c].replace(/^\d+\s/, '') }), el('td', { class: 'l', text: m.seg.join(', ') }), el('td', { class: 'l', text: FQ[m.f] || m.f }),
        el('td', { class: 'l', text: m.unit }), el('td', { class: 'l', text: m.src }), el('td', { class: 'l', text: GR[m.g] || m.g }), el('td', { class: 'l', text: m.lic }),
        el('td', { class: 'l' }, statusPill(m)), el('td', { text: lt ? lt.when : '' }), el('td', { text: lt ? fmt(lt.v) : '' }), el('td', { class: 'l wrap muted', text: m.note })));
    });
    if (!rows.length) body.appendChild(el('tr', null, el('td', { colspan: 12, class: 'l', text: '조건에 맞는 지표가 없다. 검색어나 필터를 바꿔 본다.' })));
    tb.appendChild(body);
  }

  /* ── 지표 찾기(왼쪽) ────────────────────────────────────── */
  function renderPicker() {
    var p = state.pick, q = p.q.trim().toLowerCase(), tree = clear($('#pickTree')), shown = 0;
    var byCat = D.cats.map(function () { return []; });
    D.ind.forEach(function (m) {
      if (!p.all && !m.has) return;
      if (p.seg && m.seg.indexOf(p.seg) < 0) return;
      if (q && (m.name + ' ' + m.id + ' ' + m.src + ' ' + m.sub).toLowerCase().indexOf(q) < 0) return;
      byCat[m.c].push(m); shown++;
    });
    $('#pickCount').textContent = shown.toLocaleString('ko-KR') + '개 표시 · 담은 지표 ' + state.sel.length + '/8';
    D.cats.forEach(function (c, ci) {
      var list = byCat[ci];
      if (!list.length) return;
      var open = q ? true : !!p.open[ci];
      tree.appendChild(el('button', { type: 'button', class: 'cat-head', 'aria-expanded': String(open), on: { click: function () { p.open[ci] = !open; renderPicker(); } } },
        el('span', { text: c.replace(/^\d+\s/, '') }), el('span', { class: 'n', text: String(list.length) })));
      if (!open) return;
      var sub = null;
      list.slice(0, q ? 60 : 400).forEach(function (m) {
        if (m.sub !== sub) { sub = m.sub; tree.appendChild(el('div', { class: 'sub-head', text: sub })); }
        var on = isSel(m.id), s = on ? state.sel.find(function (x) { return x.id === m.id; }) : null;
        tree.appendChild(el('button', { type: 'button', class: 'item' + (on ? ' on' : '') + (m.has ? '' : ' off'), 'aria-pressed': String(on),
          style: on ? '--c:' + slotColor(s.slot) : null, title: m.src + ' · ' + m.unit + (m.has ? '' : ' · ' + (ST_LABEL[m.st] || '')),
          on: { click: function () {
            if (!m.has) { toast('아직 수집되지 않은 지표다: ' + (ST_LABEL[m.st] || m.st)); return; }
            var was = isSel(m.id);
            if (!toggleSel(m.id, true)) return;
            syncHash();
            if (!was && state.tab !== 'compare' && state.tab !== 'relation') go('compare'); else { renderPicker(); renderActive(); }
          } } },
          el('span', { class: 'mark' }), el('span', null, m.core ? el('span', { class: 'star', text: '★ ', title: '핵심 지표' }) : null, m.name),
          el('span', { class: 'f', text: m.has ? ({ D: '일', W: '주', M: '월', Q: '분기', A: '연' }[m.f] || '') : (ST_LABEL[m.st] || '') })));
      });
    });
    if (!shown) tree.appendChild(el('p', { class: 'muted', style: 'padding:12px', text: '찾는 지표가 없다. "수집 전 지표도"를 켜거나 검색어를 바꿔 본다.' }));
  }

  /* ── 사용법 ─────────────────────────────────────────────── */
  function renderHelp() {
    var b = $('#helpBody');
    if (b.firstChild) return;
    var H = [
      ['1분 안에 쓰는 법', ['왼쪽 목록에서 지표를 누르면 비교 차트에 담긴다. 한 번 더 누르면 빠진다. 최대 8개.', '단위가 다른 지표는 칸을 나눠 그린다. 한 칸에서 겹쳐 보려면 보기를 "지수화"나 "전년 같은 기간 대비"로 바꾼다.', '차트 아래 "그림으로 저장"으로 보고서용 그림을, "표 복사"로 엑셀에 붙일 표를 만든다.']],
      ['화면별 쓰임', ['한눈에: 부문별 핵심 지표의 최근 값, 전월·전년 대비 변화, 평소보다 크게 움직인 지표.', '비교 차트: 지표를 겹쳐 보고 기간·보기·모양을 바꾼다. 자주 쓰는 조합은 "이 보기 저장".', '관계 분석: 두 지표의 상관과 선행·후행 관계(월 단위 지표만).', '국가 비교: 연간 지표를 나라끼리 견준다. 전망치(OECD·세계은행·IMF)는 점선과 (전망)으로 표시.', '지표 목록: 정의한 모든 지표와 수집 상태, 출처.']],
      ['숫자 읽는 법', ['일별 자료(환율·금리·주가)는 월평균과 월말 값을 함께 싣는다. 손익(평균 환율)과 재무상태(기말 환율)에 맞춰 "일별 자료"에서 고른다.', '진행 중인 달은 평균이 왜곡되므로 싣지 않는다. 화면의 기준월은 직전 달까지다.', '금리·비율(%) 지표의 "대비"는 변화율이 아니라 %p 차이로 계산한다.', '"확인 필요" 표시는 값이 평소 범위를 크게 벗어났거나 발표가 늦어진 지표다. 값은 그대로 싣고 사람이 확인한다.']],
      ['자료 범위와 한계', ['자료는 매달 정해진 날에 한 번 갱신한다. 실시간 시세가 아니다.', '"키 필요" 지표는 무료 인증키를 등록하면, "수동 입력 대기" 지표는 담당자가 값을 입력하면 다음 갱신부터 보인다.', 'Yahoo Finance 자료는 비공식 경로라 참고용이다. 결산·공시에는 한국은행 등 공식 출처 값을 쓴다.']]
    ];
    H.forEach(function (sec) {
      b.appendChild(el('h3', { text: sec[0] }));
      var ul = el('ul');
      sec[1].forEach(function (s) { ul.appendChild(el('li', { text: s })); });
      b.appendChild(ul);
    });
  }

  /* ── 모달·알림·저장한 보기 ──────────────────────────────── */
  var toastT;
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 3200); }
  function showModal(title, body) { $('#modalTitle').textContent = title; var b = clear($('#modalBody')); b.appendChild(body); $('#modal').hidden = false; $('#modalClose').focus(); }
  function showText(title, text) { var ta = el('textarea', { style: 'width:min(720px,80vw);height:50vh;font:12px/1.4 monospace', readonly: 'readonly' }); ta.value = text; showModal(title, ta); ta.select(); }
  function viewState() { return { ids: state.sel.map(function (s) { return s.id; }), tf: state.tf, range: state.range, from: state.from, to: state.to, kind: state.kind, split: state.split, agg: state.agg }; }
  function applyView(v) {
    setSel(v.ids || []);
    ['tf', 'range', 'kind', 'split', 'agg', 'from', 'to'].forEach(function (k) { if (v[k] !== undefined) state[k] = v[k]; });
    syncControls(); syncHash(); renderPicker(); renderActive();
  }
  function renderPresets() {
    var sel = clear($('#presetSel'));
    sel.appendChild(el('option', { value: '', text: '추천 비교 고르기' }));
    var g1 = el('optgroup', { label: '추천 비교' });
    PRESETS.forEach(function (p, i) {
      var okIds = p.ids.filter(function (id) { return D.s[id]; });
      if (okIds.length >= 2) g1.appendChild(el('option', { value: 'p' + i, text: p.name }));
    });
    sel.appendChild(g1);
    var mine = LS.get('views', []);
    if (mine.length) {
      var g2 = el('optgroup', { label: '내가 저장한 보기' });
      mine.forEach(function (v, i) { g2.appendChild(el('option', { value: 'm' + i, text: v.name })); });
      sel.appendChild(g2);
    }
  }
  function saveViewDialog() {
    var mine = LS.get('views', []), input = el('input', { type: 'search', id: 'viewName', placeholder: '보기 이름 (예: 월간보고 환율)', style: 'min-width:260px' });
    var list = el('div', { style: 'display:flex;flex-direction:column;gap:6px' });
    function draw() {
      clear(list);
      if (!mine.length) list.appendChild(el('p', { class: 'muted small', text: '저장한 보기가 없다.' }));
      mine.forEach(function (v, i) {
        list.appendChild(el('div', { class: 'row' }, el('span', { text: v.name, style: 'flex:1' }),
          el('button', { type: 'button', class: 'ghost', text: '삭제', on: { click: function () { mine.splice(i, 1); LS.set('views', mine); draw(); renderPresets(); } } })));
      });
    }
    draw();
    var body = el('div', { style: 'display:flex;flex-direction:column;gap:12px;min-width:min(420px,80vw)' },
      el('p', { class: 'muted small', text: '지금 담은 지표와 기간·보기 설정을 이 브라우저에 저장한다. 다른 사람과 나누려면 "링크 복사"를 쓴다.' }),
      el('div', { class: 'row wrap' }, input, el('button', { type: 'button', class: 'ghost', text: '저장', on: { click: function () {
        var name = input.value.trim();
        if (!name) { toast('보기 이름을 적는다.'); return; }
        if (!state.sel.length) { toast('담긴 지표가 없다.'); return; }
        mine = mine.filter(function (v) { return v.name !== name; });
        mine.push(Object.assign({ name: name }, viewState())); LS.set('views', mine); input.value = ''; draw(); renderPresets(); toast('저장했다. 추천 비교 목록 아래에서 불러온다.');
      } } })), list);
    showModal('보기 저장', body);
  }

  /* ── 화면 전환·주소 ─────────────────────────────────────── */
  var TABS = ['overview', 'compare', 'relation', 'countries', 'catalog', 'help'];
  function hashFor() {
    if (state.tab !== 'compare' || !state.sel.length) return state.tab;
    return 'compare-' + state.sel.map(function (s) { return 'n' + IND[s.id].no; }).join('-') + '-t' + state.tf + '-r' + state.range + '-k' + state.kind;
  }
  function syncHash() { try { history.replaceState(null, '', '#' + hashFor()); } catch (e) { try { location.hash = hashFor(); } catch (e2) { /* 주소 변경 불가 환경 */ } } }
  function readHash() {
    var h = (location.hash || '').replace(/^#/, '');
    if (!h) return false;
    var parts = h.split('-'), tab = parts[0];
    if (TABS.indexOf(tab) < 0) return false;
    state.tab = tab;
    if (tab === 'compare' && parts.length > 1) {
      var ids = [];
      parts.slice(1).forEach(function (p) {
        if (/^n\d+$/.test(p) && BYNO[+p.slice(1)]) ids.push(BYNO[+p.slice(1)].id);
        else if (p[0] === 't' && TF_LABEL[p.slice(1)]) state.tf = p.slice(1);
        else if (p[0] === 'r' && /^(1y|3y|5y|10y|all)$/.test(p.slice(1))) state.range = p.slice(1);
        else if (p[0] === 'k' && /^(line|bar|area)$/.test(p.slice(1))) state.kind = p.slice(1);
      });
      if (ids.length) setSel(ids);
    }
    return true;
  }
  function go(tab) { state.tab = tab; LS.set('tab', tab); syncHash(); renderTabs(); renderPicker(); renderActive(); $('main').scrollTop = 0; $('#picker').classList.remove('open'); }
  function renderTabs() {
    document.querySelectorAll('#tabs button').forEach(function (b) { if (b.dataset.tab === state.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    TABS.forEach(function (t) { $('#v-' + t).classList.toggle('on', t === state.tab); });
  }
  function renderActive() {
    ({ overview: renderOverview, compare: renderCompare, relation: renderRelation, countries: renderCountries, catalog: renderCatalog, help: renderHelp })[state.tab]();
  }
  function syncControls() {
    $('#tfSel').value = state.tf; $('#kindSel').value = state.kind; $('#splitSel').value = state.split; $('#aggSel').value = state.agg;
    document.querySelectorAll('#rangeSeg button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.r === state.range)); });
    $('#tblBtn').setAttribute('aria-expanded', String(state.table)); $('#tblBtn').textContent = state.table ? '표 숨기기' : '표 보기';
  }

  /* ── 시작 ──────────────────────────────────────────────── */
  function wire() {
    document.querySelectorAll('#tabs button').forEach(function (b) { b.addEventListener('click', function () { go(b.dataset.tab); }); });
    $('#pickerToggle').addEventListener('click', function () { $('#picker').classList.toggle('open'); });
    $('#pickQ').addEventListener('input', function (e) { state.pick.q = e.target.value; renderPicker(); });
    $('#pickAll').addEventListener('change', function (e) { state.pick.all = e.target.checked; renderPicker(); });
    function fillSeg(sel, first) { sel.appendChild(el('option', { value: '', text: first })); SEGS.forEach(function (s) { sel.appendChild(el('option', { value: s, text: s })); }); }
    fillSeg($('#pickSeg'), '모든 부문'); fillSeg($('#catSeg'), '전체');
    $('#pickSeg').addEventListener('change', function (e) { state.pick.seg = e.target.value; renderPicker(); });
    var rs = $('#rangeSeg');
    [['1y', '1년'], ['3y', '3년'], ['5y', '5년'], ['10y', '10년'], ['all', '전체']].forEach(function (r) {
      rs.appendChild(el('button', { type: 'button', 'data-r': r[0], text: r[1], on: { click: function () { state.range = r[0]; syncControls(); syncHash(); renderActive(); } } }));
    });
    function onMonth() {
      var f = $('#fromM').value, t = $('#toM').value;
      if (!f || !t) return;
      state.range = 'custom'; state.from = mi(f); state.to = mi(t); syncControls(); renderCompare();
    }
    $('#fromM').addEventListener('change', onMonth); $('#toM').addEventListener('change', onMonth);
    [['tfSel', 'tf'], ['kindSel', 'kind'], ['splitSel', 'split'], ['aggSel', 'agg']].forEach(function (p) {
      $('#' + p[0]).addEventListener('change', function (e) { state[p[1]] = e.target.value; syncHash(); renderCompare(); });
    });
    $('#presetSel').addEventListener('change', function (e) {
      var v = e.target.value; e.target.value = '';
      if (!v) return;
      if (v[0] === 'p') { var p = PRESETS[+v.slice(1)]; applyView({ ids: p.ids, tf: p.tf, range: p.range, kind: 'line', split: 'unit', agg: 'd' }); }
      else applyView(LS.get('views', [])[+v.slice(1)] || {});
    });
    $('#saveView').addEventListener('click', saveViewDialog);
    $('#copyLink').addEventListener('click', function () { syncHash(); copyText(location.href, '이 보기의 링크를 복사했다.'); });
    $('#pngBtn').addEventListener('click', exportPng);
    $('#tblBtn').addEventListener('click', function () { state.table = !state.table; syncControls(); renderCompare(); });
    function matrixNow() { var c = compareItems(); return c ? tableMatrix(c, timeOption(c.items, { from: c.from, to: c.to, kind: state.kind })) : null; }
    $('#tsvBtn').addEventListener('click', function () { var m = matrixNow(); if (m) copyText(toDelimited(m.head, m.rows, '\t'), '표를 복사했다. 엑셀에 붙여넣는다.'); });
    $('#csvBtn').addEventListener('click', function () {
      var m = matrixNow(); if (!m) return;
      download('데이터허브_' + D.meta.built + '.csv', 'data:text/csv;charset=utf-8,' + encodeURIComponent('\ufeff' + toDelimited(m.head, m.rows, ',')));
      toast('내려받기를 시작했다. 반응이 없으면 "표 복사"를 쓴다.');
    });
    ['relX', 'relY', 'relTf'].forEach(function (id, k) {
      $('#' + id).addEventListener('change', function (e) { state.rel[['x', 'y', 'tf'][k]] = e.target.value; renderRelation(); });
    });
    $('#relLag').addEventListener('input', function (e) { state.rel.lag = +e.target.value; renderRelation(); });
    $('#ctyInd').addEventListener('change', function (e) { state.cty.fam = e.target.value; state.cty.year = null; renderCountries(); });
    $('#ctyYear').addEventListener('change', function (e) { state.cty.year = +e.target.value; renderCountries(); });
    $('#ctyTsv').addEventListener('click', function () { if (renderCountries.tsv) copyText(renderCountries.tsv(), '표를 복사했다. 엑셀에 붙여넣는다.'); });
    var cc = $('#catC'); cc.appendChild(el('option', { value: '', text: '전체' }));
    D.cats.forEach(function (c, i) { cc.appendChild(el('option', { value: i, text: c.replace(/^\d+\s/, '') })); });
    var cs = $('#catSt');
    [['', '전체'], ['has', '자료 있음'], ['key', '키 필요'], ['manual', '수동 입력 대기'], ['skip', '2단계 예정'], ['blocked', '출처 접속 불가'], ['fail', '수집 실패']].forEach(function (o) { cs.appendChild(el('option', { value: o[0], text: o[1] })); });
    [['catQ', 'q', 'input'], ['catC', 'c', 'change'], ['catSeg', 'seg', 'change'], ['catSt', 'st', 'change']].forEach(function (p) {
      $('#' + p[0]).addEventListener(p[2], function (e) { state.cat[p[1]] = e.target.value; renderCatalog(); });
    });
    $('#catCore').addEventListener('change', function (e) { state.cat.core = e.target.checked; renderCatalog(); });
    $('#catTsv').addEventListener('click', function () {
      var rows = catRows().map(function (m) { var lt = latestOf(m); return [m.no, m.id, D.cats[m.c], m.sub, m.name, m.unit, m.f, m.src, m.g, m.seg.join(';'), m.core ? 'Y' : '', ST_LABEL[statusOf(m)] || '이전 자료', lt ? lt.when : '', lt ? lt.v : '', m.note]; });
      copyText(toDelimited(['no', 'id', '대분류', '중분류', '지표명', '단위', '주기', '출처', '등급', '부문', '핵심', '상태', '최근 시점', '최근 값', '비고'], rows, '\t'), '목록 ' + rows.length + '건을 복사했다. 엑셀에 붙여넣는다.');
    });
    $('#modalClose').addEventListener('click', function () { $('#modal').hidden = true; });
    $('#modal').addEventListener('click', function (e) { if (e.target.id === 'modal') $('#modal').hidden = true; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { $('#modal').hidden = true; $('#picker').classList.remove('open'); } });
    window.addEventListener('hashchange', function () { if (readHash()) { syncControls(); renderTabs(); renderPicker(); renderActive(); } });
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { Object.keys(charts).forEach(function (k) { charts[k].resize(); }); }, 120); });
    var redraw = function () { renderPicker(); renderActive(); };
    if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redraw);
    new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  function start(saved) {
    D.ind.forEach(function (m) { IND[m.id] = m; BYNO[m.no] = m; });
    state.board = LS.get('board', 'exec');
    resolvePresets();
    if (!BOARDS.some(function (b) { return b[0] === state.board; })) state.board = 'exec';
    state.tab = LS.get('tab', 'overview');
    if (TABS.indexOf(state.tab) < 0) state.tab = 'overview';
    if (saved && saved.sel) { ['tab', 'tf', 'range', 'kind', 'split', 'agg', 'board', 'from', 'to'].forEach(function (k) { if (saved[k] !== undefined) state[k] = saved[k]; }); setSel(saved.sel); }
    else if (!readHash()) { /* 처음 열면 한눈에 */ }
    if (!state.sel.length && state.tab !== 'overview') {
      var first = PRESETS.find(function (p) { return p.ids.filter(function (id) { return D.s[id]; }).length >= 2; });
      if (first) { setSel(first.ids); state.tf = first.tf; state.range = first.range; }
    }
    $('#asof').textContent = '갱신 ' + D.meta.built + ' · 지표 ' + D.meta.with_data.toLocaleString('ko-KR') + '개 조회 가능';
    wire(); renderPresets(); syncControls(); renderTabs(); renderPicker(); renderActive();
    var hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(function () { return Object.assign({ tab: state.tab, board: state.board, sel: state.sel.map(function (s) { return s.id; }) }, viewState()); });
  }
  function boot(data) {
    D = data;
    var hot = window.claude && window.claude.hot;
    if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
  }
  function fail(msg) { document.querySelector('main').appendChild(el('div', { class: 'empty', text: msg })); }
  if (typeof echarts === 'undefined') { fail('차트 라이브러리를 불러오지 못했다. 인터넷 연결을 확인하거나 파일 하나짜리 사본(data-hub-offline.html)을 연다.'); return; }
  if (window.__HUB_DATA__) boot(window.__HUB_DATA__);
  else fetch('data.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(boot, function (e) { fail('자료 파일(data.json)을 읽지 못했다: ' + e.message); });
})();
