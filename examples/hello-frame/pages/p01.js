ENGINE.visual('p01', (P) => {
  P.lib.pipelineNode(96, 260, 490, 320, {
    step: 'STEP 01 · SEEK(t)',
    title: '输入时间戳 t',
    caption: '外部只传当前秒数，不累积上一帧偏移或 CSS 状态。',
    tone: 'blue',
    at: 0,
  });

  P.arrow(606, 420, 696, 420, { color: 'accent', at: P.c(0, 0.2), dur: 0.4 });

  P.lib.pipelineNode(716, 260, 490, 320, {
    step: 'STEP 02 · EVAL',
    title: '纯函数求值',
    caption: 'clamp((t - at) / dur) 直接决定透明度和位移曲线。',
    tone: 'orange',
    at: P.c(0, 0.3),
  });

  P.arrow(1226, 420, 1316, 420, { color: 'green', at: P.c(1, 0.1), dur: 0.4 });

  P.lib.pipelineNode(1336, 260, 490, 320, {
    step: 'STEP 03 · 1080P',
    title: '幂等像素输出',
    caption: '正文严守 y <= 905 上方安全区，底部留给字幕条。',
    tone: 'green',
    at: P.c(1, 0.2),
  });

  P.lib.progressBar(96, 730, 1730, {
    label: 'PAGE 01 TIMELINE EVAL',
    tone: 'accent',
    at: 0.1,
    ratio: (lt) => lt / P.endT,
  });

  // 镜头先停住 -> 快速推近节点 2 -> 利落地拉回来
  P.cam([P.push(P.c(1), 960, 420, 1.24), P.back(P.ce(1, 0.2), 0.45)]);
});
