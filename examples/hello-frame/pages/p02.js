ENGINE.visual('p02', (P) => {
  P.lib.metricCard(96, 250, 540, 290, {
    label: 'DOUBLE-RENDER DIFF',
    value: '0.0000%',
    caption: '冷启动正跳与尾帧倒跳到同一秒，像素比对零差异。',
    tone: 'green',
    at: 0,
  });

  P.lib.metricCard(690, 250, 540, 290, {
    label: 'SEEK ORDER',
    value: 'seek(t)',
    caption: '跳到任意秒重渲染局部片段，彻底摆脱帧历史束缚。',
    tone: 'blue',
    at: P.c(0, 0.25),
  });

  P.lib.metricCard(1284, 250, 540, 290, {
    label: 'STYLE PACK TOKENS',
    value: P.style.id,
    caption: '只引用 ink / paper / accent 语义名，剧本零硬编码颜色。',
    tone: 'orange',
    at: P.c(1, 0.1),
  });

  P.lib.progressBar(96, 680, 1728, {
    label: 'STYLE-PORTABLE SAFE ZONE CHECK (MAX Y <= 905)',
    tone: 'blue',
    at: 0.1,
    ratio: (lt) => lt / P.endT,
  });

  P.cam([P.slam(P.c(1, 0.1), 1554, 395, 1.16), P.back(P.ce(1, -0.45), 0.35)]);
});
