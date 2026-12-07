import {
  computeAutoLayout,
  type AutoLayoutResult,
  type AutoLayoutScheme,
} from '@/engine/layout';
import type { Board } from '@/schemas/board';
import type { IAILayoutService } from './aiInterfaces';

export class LocalAILayoutService implements IAILayoutService {
  readonly mode = 'local-simulation' as const;
  readonly providerLabel = '本地规则布局与碰撞引擎（确定性几何计算）';

  async generateLayout(
    board: Board,
    scheme: AutoLayoutScheme,
    focusModuleId?: string,
  ): Promise<AutoLayoutResult> {
    return computeAutoLayout(board, { scheme, focusModuleId, gapMm: 5 });
  }
}

export const aiLayoutService: IAILayoutService = new LocalAILayoutService();
