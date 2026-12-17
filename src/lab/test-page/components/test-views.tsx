/**
 * 测试视图导航
 *
 * 职责：显示三个图文入口并支持键盘切换。
 * 边界：选中值由页面路由提供。
 */
import type { KeyboardEvent, ReactNode } from 'react';

/** 定义视图顺序、名称和图形 */
const VIEWS = [
  {
    value: 'preview',
    label: '功能预览',
    icon: (
      <>
        <g transform="rotate(-12 15 14)">
          <rect x="4" y="4" width="21" height="20" rx="4" fill="var(--tint)" />
        </g>
        <rect x="8.5" y="8.5" width="20" height="18" rx="3.5" fill="var(--test-surface)" />
        <path d="M9 14h19M16 14v12" />
        <path stroke="var(--accent)" d="M12 11.4h1.6M20 18h4M20 21.5h2" />
      </>
    )
  },
  {
    value: 'regression',
    label: '回归测试',
    icon: (
      <>
        <circle cx="16" cy="16.5" r="8.4" fill="var(--tint)" stroke="none" />
        <path d="M5.4 11.5a11.7 11.7 0 1 1-.3 9M4.6 5.2v7h7" />
        <path stroke="var(--accent)" strokeWidth="2.6" d="m11.3 16.2 3.3 3.4 6.5-6.5" />
      </>
    )
  },
  {
    value: 'coverage',
    label: '覆盖分析',
    icon: (
      <>
        <rect x="4" y="5.5" width="9.3" height="9.3" rx="2.6" fill="var(--test-surface)" />
        <rect x="4" y="18.5" width="9.3" height="9.3" rx="2.6" fill="var(--tint)" />
        <rect x="17.4" y="18.5" width="9.3" height="9.3" rx="2.6" fill="var(--test-surface)" />
        <g stroke="var(--accent)" transform="rotate(28 23 9)">
          <rect x="18.2" y="4.2" width="9.6" height="9.6" rx="2.6" fill="var(--tint)" />
        </g>
      </>
    )
  }
];

/** 视图切换入参 */
interface TestViewsProps {
  /** 当前视图 */
  readonly value: string;
  /** 切换回调 */
  onChange(value: string): void;
}

/** 渲染侧栏测试视图入口 */
export function TestViews({ value, onChange }: TestViewsProps): ReactNode {
  const current = VIEWS.findIndex(view => view.value === value);
  const navigate = (event: KeyboardEvent<HTMLDivElement>): void => {
    const count = VIEWS.length;
    let target: number;
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowUp':
        target = (current + count - 1) % count;
        break;
      case 'ArrowRight':
      case 'ArrowDown':
        target = (current + 1) % count;
        break;
      case 'Home':
        target = 0;
        break;
      case 'End':
        target = count - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    event.currentTarget.querySelectorAll('button')[target]?.focus();
    const next = VIEWS[target];
    if (next !== undefined && target !== current) onChange(next.value);
  };
  return (
    <div
      className="testSideViews"
      role="radiogroup"
      tabIndex={-1}
      aria-label="测试视图"
      onKeyDown={navigate}
    >
      {VIEWS.map(view => (
        <button
          key={view.value}
          type="button"
          role="radio"
          aria-checked={value === view.value}
          tabIndex={value === view.value ? 0 : -1}
          onClick={() => {
            if (view.value !== value) onChange(view.value);
          }}
        >
          <svg
            viewBox="0 0 32 32"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.9"
            aria-hidden="true"
          >
            {view.icon}
          </svg>
          {view.label}
        </button>
      ))}
    </div>
  );
}
