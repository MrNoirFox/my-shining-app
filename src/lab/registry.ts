import { createElement, useRef, useLayoutEffect } from 'react';
import type { Preview, PreviewProps, Snapshot } from './test-page';
import type { ParamType } from './test-page/types/param-schema';
const options: Record<string, string[]> = {
  分区: ['综合', '绘画', '摄影', '关注', '用户'],
  栏目: ['评论和 @', '赞和收藏', '新增关注', '晒你通知'],
  操作: ['修改昵称', '编辑个人链接', '申请身份认证'],
  设置项: ['通知设置', '隐私设置'],
  对象: ['用户', '帖子'],
  当前身份: ['超级管理员', '管理员'],
};
const limits: Record<string, [number, number]> = {
  图片数量: [1, 9],
  起始图片: [1, 9],
  图片编号: [1, 9],
  帖子数: [0, 18],
  帖子编号: [1, 18],
  素材数: [0, 20],
  部门数: [0, 4],
  分区数量: [1, 12],
  活动数: [0, 2],
  会话编号: [0, 9],
  最大字数: [1, 10000],
  用户编号: [0, 99],
};
function Frame({ scene, args, environment }: PreviewProps) {
  const ref = useRef<HTMLIFrameElement>(null);
  useLayoutEffect(() => {
    function ready(e: MessageEvent) {
      if (
        e.origin === location.origin &&
        e.source === ref.current?.contentWindow &&
        e.data?.ready === scene.objectId
      )
        ref.current?.contentWindow?.postMessage(
          { sample: scene.objectId, args, environment },
          location.origin,
        );
    }
    window.addEventListener('message', ready);
    return () => window.removeEventListener('message', ready);
  }, [scene, args, environment]);
  const params = new URLSearchParams({ sample: scene.objectId, scene: scene.id });
  return createElement('iframe', {
    className: 'shPreview',
    title: '功能预览 · ' + scene.label,
    src: '/?' + params,
    ref,
    key: JSON.stringify([args, environment]),
  });
}
export const previews: Record<string, Preview> = {};
export function register(data: Snapshot) {
  for (const o of data.objects) {
    if (o.noPreviewReason) continue;
    const args = data.scenarios.find((s) => s.objectId === o.id)?.args;
    if (!args) continue;
    const fields = Object.entries(args).map(([name, v]) => {
      const values = options[name];
      const type: ParamType =
        values && !(o.id === 'editor' && name === '分区')
          ? { kind: 'enum', values }
          : { kind: typeof v === 'boolean' ? 'boolean' : typeof v === 'number' ? 'number' : 'string' };
      return { name, required: true, type };
    });
    previews[o.id] = {
      Render: Frame,
      schema: { interface: o.id, fields },
      widths: [390, 768, 1024, 1440],
      options: o.id === 'menu' ? [] : [{ id: 'theme', label: '主题', values: ['浅色', '深色'] }],
      validate(values) {
        for (const [key, value] of Object.entries(values)) {
          const [min, max] = limits[key] ?? [0, Number.MAX_SAFE_INTEGER];
          if (typeof value === 'number' && (!Number.isSafeInteger(value) || value < min || value > max))
            return key + ' 需为 ' + min + ' 至 ' + max + ' 的整数';
        }
        if (Number(values.起始图片) > Number(values.图片数量)) return '起始图片不能超过图片数量';
      },
    };
  }
}
