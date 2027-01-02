globalThis.SCRIPT = {
  META: {
    course: 'Frametell Engine',
    style: 'warm-story',
    gap: 1.0,
    fade: 0.5,
  },
  PAGES: [
    {
      id: 'p01',
      section: '01 · 确定性求值',
      title: '同一时刻，必须算出同一帧',
      cues: [
        '时间轴只认参数 t，不依赖上一帧的残留状态',
        '镜头脉冲推近核心函数，随后迅速拉回全景',
      ],
    },
    {
      id: 'p02',
      section: '02 · 双渲与换肤',
      title: '同一份剧本，切换样式包零改动',
      cues: [
        '从开头正跳与从结尾倒跳到同一秒，像素完全一致',
        '底层全部用语义色板，样式包一换整片自动重绘',
      ],
    },
  ],
};
