export const FLOW_SOURCES = ['بایو', 'استوری', 'ریلز', 'دایرکت'];

export function emptyFlow() {
  return {
    source: 'بایو',
    steps: [
      { id: 'enter', title: 'ورود از پیج اینستاگرام (بایو / استوری / ریلز)', source: 'بایو', count: 0 },
      { id: 'app', title: 'ورود به ویرا', source: 'بایو', count: 0 },
      { id: 'first', title: 'انتخاب گزینه اول (مثلاً استودیو محتوا)', source: 'بایو', count: 0 },
      { id: 'next', title: 'رفتن به بخش بعدی (مثلاً قیمت‌گذاری یا تحلیل پیج)', source: 'بایو', count: 0 },
      { id: 'pay', title: 'تبدیل / فعال‌سازی اشتراک', source: 'بایو', count: 0 },
    ],
  };
}

export function flowKey(ownerId) {
  return `sellar_flow_${ownerId || 'guest'}`;
}

export function loadFlow(ownerId) {
  try {
    const saved = JSON.parse(localStorage.getItem(flowKey(ownerId)) || 'null');
    if (!saved || !Array.isArray(saved.steps) || !saved.steps.length) return emptyFlow();
    return {
      source: FLOW_SOURCES.includes(saved.source) ? saved.source : 'بایو',
      steps: saved.steps.map((step, index) => ({
        id: String(step.id || `step-${index}`),
        title: String(step.title || 'گام'),
        source: FLOW_SOURCES.includes(step.source) ? step.source : 'بایو',
        count: Math.max(0, Number(step.count) || 0),
      })),
    };
  } catch {
    return emptyFlow();
  }
}

export function saveFlow(ownerId, flow) {
  const next = {
    source: FLOW_SOURCES.includes(flow.source) ? flow.source : 'بایو',
    steps: (flow.steps || []).map((step, index) => ({
      id: String(step.id || `step-${index}`),
      title: String(step.title || 'گام').trim() || 'گام',
      source: FLOW_SOURCES.includes(step.source) ? step.source : (FLOW_SOURCES.includes(flow.source) ? flow.source : 'بایو'),
      count: Math.max(0, Number(step.count) || 0),
    })),
  };
  localStorage.setItem(flowKey(ownerId), JSON.stringify(next));
  return next;
}

export function visibleSteps(flow) {
  const source = flow.source;
  return flow.steps.filter((step) => step.source === source);
}

export function conversionRows(steps) {
  return steps.map((step, index) => {
    if (index === 0) return { ...step, rate: step.count > 0 ? 100 : 0, drop: 0 };
    const prev = Number(steps[index - 1].count) || 0;
    const rate = prev > 0 ? Math.round((Number(step.count) / prev) * 100) : 0;
    return { ...step, rate, drop: Math.max(0, 100 - rate) };
  });
}
