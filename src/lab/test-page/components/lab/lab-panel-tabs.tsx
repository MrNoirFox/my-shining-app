/**
 * 参数面板标题行
 *
 * 职责：渲染「参数」标题与收起入口。
 * 边界：只做标题与收起，不渲染面板内容。
 */
import type { ReactNode } from 'react';

import { PanelIcon } from '../panel-icon';
import { LabIcon } from './lab-icon';

/** 标题行入参 */
export interface LabPanelTabsProps {
  /** 参数字段数 */
  readonly count: number;
  /** 收起回调 */
  onCollapse(): void;
}

/** 参数面板标题行 */
export function LabPanelTabs({ count, onCollapse }: LabPanelTabsProps): ReactNode {
  return (
    <div className="testLabTabs" aria-label="右侧面板">
      <span className="testLabTab">
        <LabIcon name="tuning" /> 参数
      </span>
      <span className="testLabTabCount">{count} 个字段</span>
      <button
        type="button"
        className="testLabCollapse"
        onClick={onCollapse}
        title="收起参数面板"
        aria-label="收起参数面板"
      >
        <PanelIcon />
      </button>
    </div>
  );
}

