/**
 * 预览区域外壳
 *
 * 职责：渲染中间预览区的滚动容器、内容列与可选底部区域。
 * 边界：只管布局与预览钩子，不解释预览内容。
 */
import type { ReactNode } from 'react';

/** 预览钩子：保留旧执行器的两种定位方式 */
export type PreviewHook = 'none' | 'lab' | 'template';

/** 预览外壳入参 */
export interface PreviewFrameProps {
  /** 预览钩子 */
  readonly hook?: PreviewHook | undefined;
  /** 预览内容 */
  readonly children: ReactNode;
  /** 预览区底部，例如输入区或其他操作栏；省略即不渲染 */
  readonly footer?: ReactNode | undefined;
  /** 附加类名 */
  readonly className?: string | undefined;
}

/** 页面中间的预览区域：内容灵活，位置固定 */
export function PreviewFrame({
  hook = 'none',
  children,
  footer,
  className
}: PreviewFrameProps): ReactNode {
  return (
    <div className={className === undefined ? 'testPreview' : 'testPreview ' + className}>
      <div className="testPreviewScroll">
        <div className="testPreviewFlow">
          <div className="testPreviewColumn">
            <div className="testPreviewTurn">
              <div
                className="testPreviewBody"
                data-lab-preview={hook === 'lab' ? '' : undefined}
                data-template-preview={hook === 'template' ? '' : undefined}
              >
                {children}
              </div>
            </div>
          </div>
        </div>
      </div>
      {footer}
    </div>
  );
}
