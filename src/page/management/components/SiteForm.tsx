import { useState } from 'react';
import { createNextState } from '@reduxjs/toolkit';
import { useDB, toast, ask, update, live, commit } from '@/store';
import { siteDraft, saveSiteDraft } from '@/store/storage';
import { Asset, upload } from '@/components/media';
import { date } from '@/utils';
import './SiteForm.css';
const fields = [
  ['heading', '社团名称'],
  ['intro', '社团简介'],
  ['about', '关于晒你'],
  ['history', '发展历程'],
  ['contact', '联系方式'],
  ['sponsors', '赞助感谢'],
  ['staff', '网站成员'],
] as const;
export default function SiteForm() {
  const db = useDB(),
    copy = () => ({ site: db.site, departments: db.departments, activities: db.activities });
  type Form = ReturnType<typeof copy>;
  const [form, set] = useState<Form>(() =>
    live ? ((db.siteDraft as Form | null) ?? copy()) : JSON.parse(siteDraft() || 'null') || copy(),
  );
  function change(fn: (f: Form) => void) {
    set((prev) => createNextState(prev, fn));
  }
  async function reset() {
    if (live && !(await commit('EditSite', { reset: true }))) return;
    set(copy());
    if (!live) saveSiteDraft(null);
  }
  function publish() {
    if (!form.site.heading.trim()) return toast('请填写名称');
    ask('确认更新官网内容？', async () => {
      if (live) {
        if (!(await commit('EditSite', form))) return;
      } else
        update((d) => {
          d.site = form.site;
          d.activities = form.activities;
          for (const dep of d.departments)
            Object.assign(
              dep,
              form.departments.find((x) => x.name === dep.name),
            );
        });
      if (!live) saveSiteDraft(null);
      toast('官网已更新');
    });
  }
  function image(src: string, assign: (f: Form, s: string) => void, video = false) {
    return (
      <label className="row">
        <span>{src && <Asset media={{ src, video }} />}</span>
        {video ? '宣传视频' : '更换图片'}
        <input
          type="file"
          accept={video ? 'video/*' : 'image/*'}
          onChange={async (e) => {
            try {
              const [m] = await upload(e.target.files, 1);
              if (m)
                change((f) => {
                  assign(f, m.src);
                });
            } catch (e) {
              toast(String(e));
            }
          }}
        />
      </label>
    );
  }
  return (
    <div className="viewSiteForm">
      <div className="stack form">
        <h2>基础信息</h2>
        {image(form.site.banner, (f, s) => (f.site.banner = s))}
        {image(form.site.video, (f, s) => (f.site.video = s), true)}
        {fields.map(([key, title]) => (
          <label key={key} className="stack">
            {title}
            <input
              maxLength={1000}
              value={form.site[key]}
              onChange={(e) => {
                const v = e.target.value;
                change((f) => {
                  f.site[key] = v;
                });
              }}
            />
          </label>
        ))}
        <h2>部门信息与部长宣言</h2>
        {form.departments.map((d, i) => (
          <div key={i} className="box stack">
            <b>{d.name}</b>
            {image(d.image, (f, s) => (f.departments[i].image = s))}
            {(['leader', 'intro', 'statement'] as const).map((k, j) => (
              <input
                key={k}
                placeholder={['部长', '部门介绍', '部长宣言'][j]}
                maxLength={j ? 1000 : 12}
                value={d[k]}
                onChange={(e) => {
                  const v = e.target.value;
                  change((f) => {
                    f.departments[i][k] = v;
                  });
                }}
              />
            ))}
          </div>
        ))}
        <h2>活动信息</h2>
        {form.activities.map((a, i) => (
          <div key={i} className="box stack">
            {image(a.image, (f, s) => (f.activities[i].image = s))}
            {(['title', 'date', 'body'] as const).map((k, j) => (
              <input
                key={k}
                type={j === 1 ? 'date' : 'text'}
                placeholder={['活动标题', '活动日期', '活动介绍'][j]}
                maxLength={1000}
                value={a[k]}
                onChange={(e) => {
                  const v = e.target.value;
                  change((f) => {
                    f.activities[i][k] = v;
                  });
                }}
              />
            ))}
            <button
              className="accent"
              onClick={() =>
                change((f) => {
                  f.activities.splice(i, 1);
                })
              }
            >
              删除活动
            </button>
          </div>
        ))}
        <button
          className="pill"
          onClick={() =>
            change((f) => {
              f.activities.push({ title: '', date: date(Date.now()), body: '', image: f.site.banner });
            })
          }
        >
          新增活动
        </button>
        <div className="wrap tools">
          <button className="outline" onClick={() => ask('确认重置官网编辑？', reset)}>
            重置
          </button>
          <button
            className="pill"
            onClick={async () => {
              if (live) {
                if (!(await commit('EditSite', { ...form, draft: true }))) return;
              } else saveSiteDraft(JSON.stringify(form));
              toast('草稿已保存');
            }}
          >
            保存草稿
          </button>
          <button className="primary" onClick={publish}>
            更新官网
          </button>
        </div>
      </div>
    </div>
  );
}
