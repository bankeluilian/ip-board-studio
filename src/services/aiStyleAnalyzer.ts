import { createId } from '@/utils/id';
import { analyzeImagePaletteAndWhitespace } from '@/utils/image';
import { isRemoteAIActive } from './aiConfig';
import type { IAIStyleAnalyzerService, StyleAnalysisResult } from './aiInterfaces';

export class LocalAIStyleAnalyzerService implements IAIStyleAnalyzerService {
  get mode() {
    return isRemoteAIActive() ? ('remote-api' as const) : ('local-simulation' as const);
  }

  get providerLabel() {
    return '本地像素色板提取 + 风格启发引擎（Canvas 实时像素聚类）';
  }

  async analyzeReferenceBoard(
    imageDataUrl: string,
    fileName = '参考展板',
  ): Promise<StyleAnalysisResult> {
    const metrics = await analyzeImagePaletteAndWhitespace(imageDataUrl);
    const isWarm =
      parseInt(metrics.accentHex.slice(1, 3), 16) >
      parseInt(metrics.accentHex.slice(5, 7), 16) + 20;
    const isHighWhitespace = metrics.estimatedWhitespaceRatio >= 0.45;
    const isLandscape = metrics.aspectRatio > 1.1;

    const decorativeStyle = isHighWhitespace
      ? 'editorial-lines'
      : isWarm
        ? 'guochao-frame'
        : 'tech-grid';

    const titleStyle = isHighWhitespace ? 'bar' : isWarm ? 'underline' : 'pill';

    return {
      mode: 'local-simulation',
      providerLabel: this.providerLabel,
      dominantColor: metrics.dominantHex,
      backgroundColor: metrics.backgroundHex,
      accentColor: metrics.accentHex,
      secondaryColor: metrics.secondaryHex,
      textColor: metrics.textHex,
      fontStyleSummary: isHighWhitespace
        ? '克制现代无衬线标题 + 清晰正文字阶（建议 PingFang SC / Inter）'
        : '高对比标题字重 + 紧凑注释角标',
      titleStyleSummary:
        titleStyle === 'bar'
          ? '左侧竖向强调色条抬头'
          : titleStyle === 'underline'
            ? '底线分割式标题栏'
            : '胶囊角标式模块标题',
      layoutSummary: isLandscape
        ? `横版宽幅构图（比例 ${metrics.aspectRatio}:1），适合左右分区与多列产品陈列`
        : `竖版纵深构图（比例 ${metrics.aspectRatio}:1），适合主视觉置顶/左侧锚定搭配网格卡片`,
      imageRatioSummary: `参考图宽高比 ${metrics.aspectRatio}:1，主体视觉模块建议维持 3:4 至 4:5 比例`,
      whitespaceRatio: metrics.estimatedWhitespaceRatio,
      decorationSummary:
        decorativeStyle === 'editorial-lines'
          ? '细发丝线边框 + 杂志分页角标'
          : decorativeStyle === 'guochao-frame'
            ? '细框线搭配东方文脉角饰'
            : '细网格辅助线 + 科技标尺',
      suggestedTheme: {
        id: createId('theme'),
        name: `提取风格 · ${fileName.replace(/\.[^.]+$/, '').slice(0, 14)}`,
        backgroundColor: metrics.backgroundHex,
        surfaceColor: '#FFFFFF',
        borderColor: '#DDDAD2',
        primaryColor: metrics.textHex,
        accentColor: metrics.accentHex,
        textColor: metrics.textHex,
        mutedTextColor: '#6E7178',
        titleFont: isWarm ? 'PingFang SC' : 'Inter',
        bodyFont: 'PingFang SC',
        titleStyle,
        decorativeStyle,
        borderRadiusMm: isHighWhitespace ? 2 : 1.5,
        borderWidthMm: 0.35,
      },
    };
  }
}

export const aiStyleAnalyzerService: IAIStyleAnalyzerService =
  new LocalAIStyleAnalyzerService();
