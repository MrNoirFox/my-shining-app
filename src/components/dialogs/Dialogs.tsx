import { useEffect, useState, type CSSProperties } from 'react';
import {
  useDB,
  useUI,
  ui,
  login,
  go,
  admin,
  toast,
  ask,
  update,
  confirmYes,
  dbNow,
  live,
  commit,
  preferences,
} from '@/store';
import { privacy, notices } from '@/constants';
import { Modal } from '@/components/shared';
import type { Role, Media } from '@/types';
import QRCode from 'qrcode';
import { siteDraft } from '@/store/storage';
import { remove, Asset, upload, inUse, mediaKeys, mediaBlob } from '@/components/media';
import './Dialogs.css';
function Content() {
  const db = useDB(),
    s = useUI(),
    { modal } = s;
  const [account, selectAccount] = useState(10);
  const [role, setRole] = useState<Role>('超级管理员'),
    [register, toggle] = useState(false),
    [code, setCode] = useState(''),
    [qq, setQQ] = useState(''),
    [reason, choose] = useState('不友善行为'),
    [description, describe] = useState(''),
    [media, setMedia] = useState<Media[]>([]),
    [size, setSize] = useState([0, 0]),
    [qr, setQr] = useState('');
  function close() {
    ui({ modal: '', redirect: '' });
  }
  async function enter() {
    if (live) {
      if (!(await commit('SignIn', register ? { invite: code, qq } : { account }))) return;
      close();
      ui({ category: '综合' });
      go(s.redirect || '/');
      toast('登录成功');
      return;
    }
    if (register && (code !== 'SHINING' || !/^\d{5,12}$/.test(qq))) return toast('请检查邀请码和 QQ 号');
    if (register)
      update((d) => {
        d.people[0].qq = qq;
      });
    login(register ? '社团成员' : role);
    close();
    if (s.redirect) go(s.redirect);
    else if (location.pathname === '/management' && !admin()) go('/');
  }
  async function submit() {
    if (live) {
      if (
        !(await commit('Report', {
          kind: s.kind,
          target: s.target,
          post: s.post,
          reason,
          description,
          evidence: media,
        }))
      )
        return;
    } else
      update((d) => {
        d.reports.unshift({
          id: Date.now(),
          kind: s.kind,
          target: s.target,
          post: s.post,
          reason,
          description,
          evidence: media,
          status: '待处理',
        });
      });
    close();
    toast('举报已提交');
  }
  async function storage(clear = false) {
    let total = 0,
      free = 0;
    const data = JSON.stringify(dbNow()) + (siteDraft() || '');
    for (const k of await mediaKeys()) {
      if (typeof k !== 'string' || !k.startsWith('local:')) continue;
      const bytes = (await mediaBlob(k))?.size || 0;
      if (!data.includes(k) && !inUse(k)) {
        if (clear) {
          await remove(k);
          continue;
        }
        free += bytes;
      }
      total += bytes;
    }
    setSize([total, free]);
    if (clear) toast('已清理未使用的媒体缓存');
  }
  useEffect(() => {
    if (modal === '存储空间') void storage();
    if (modal === '下载客户端') QRCode.toDataURL(location.origin).then(setQr);
  }, [modal]);
  return (
    <Modal
      wide={modal !== '登录'}
      title={modal === '登录' ? '登录 Shining!' : modal === '举报' ? '举报' + s.kind : modal}
      close={close}
    >
      {modal === '登录' ? (
        <>
          <p className="center meta">
            {live ? '本地开发环境 · 选择独立测试账号' : '本地模拟 QQ 登录，无需真实账号。'}
          </p>
          {register ? (
            <>
              <input
                placeholder="邀请码 SHINING"
                maxLength={12}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
              <input
                placeholder="模拟 QQ 号"
                maxLength={12}
                value={qq}
                onChange={(e) => setQQ(e.target.value)}
              />
            </>
          ) : live ? (
            <select
              aria-label="开发账号"
              value={account}
              onChange={(e) => selectAccount(Number(e.target.value))}
            >
              {db.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.role}
                </option>
              ))}
            </select>
          ) : (
            <select aria-label="模拟身份" value={role} onChange={(e) => setRole(e.target.value as Role)}>
              {['超级管理员', '管理员', '社团成员'].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          )}
          <button className="primary" onClick={enter}>
            {live ? (register ? '注册并登录' : '本地登录') : 'QQ 一键登录'}
          </button>
          <button className="link" onClick={() => toggle(!register)}>
            {register ? '返回登录' : '首次加入社团'}
          </button>
        </>
      ) : modal === '举报' ? (
        <>
          <select aria-label="举报原因" value={reason} onChange={(e) => choose(e.target.value)}>
            {['不友善行为', '广告营销', '冒充他人', '色情低俗', '侵犯权益', '其他'].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <textarea
            placeholder="补充说明"
            maxLength={200}
            value={description}
            onChange={(e) => describe(e.target.value)}
          />
          <label className="stack">
            辅助图片 {media.length}/3
            <input
              type="file"
              multiple
              accept="image/*"
              onChange={async (e) => {
                try {
                  setMedia([...media, ...(await upload(e.target.files, 3 - media.length))]);
                } catch (err) {
                  toast(String(err));
                }
              }}
            />
          </label>
          <div className="row">
            {media.map((m) => (
              <button key={m.src} className="large" onClick={() => setMedia(media.filter((a) => a !== m))}>
                <Asset media={m} />
              </button>
            ))}
          </div>
          <button
            className="primary"
            disabled={s.kind === '用户' && !description.trim()}
            onClick={() => ask('确定提交举报？', submit)}
          >
            提交举报
          </button>
        </>
      ) : modal === '通知设置' ? (
        ['', '互动通知', '社区内容通知', '管理通知'].slice(0, admin() ? 4 : 3).map((title, i) => (
          <div key={title}>
            {title && <small>{title}</small>}
            <div className="settings">
              {notices.slice([0, 2, 7, 8][i], [2, 7, 8, 10][i]).map((n) => (
                <label key={n} className="between">
                  {n}
                  <input
                    type="checkbox"
                    role="switch"
                    disabled={n === notices[1]}
                    checked={n !== notices[1] && db.settings[n]}
                    onChange={(e) =>
                      preferences((d) => {
                        d.settings[n] = e.target.checked;
                      })
                    }
                  />
                </label>
              ))}
            </div>
          </div>
        ))
      ) : modal === '隐私设置' ? (
        <div className="settings">
          {privacy.map((n) => (
            <label key={n} className="between">
              {n}
              <select
                value={db.privacy[n]}
                onChange={(e) =>
                  preferences((d) => {
                    d.privacy[n] = e.target.value;
                  })
                }
              >
                {(n === '允许私信'
                  ? ['公开', '关注我的', '互相关注', '禁止私信']
                  : ['公开', '关注', '互关', '隐藏']
                ).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      ) : modal === '下载客户端' ? (
        <>
          <div className="center">{qr && <img src={qr} alt="访问网页版二维码" />}</div>
          <p>浏览器菜单中选择“添加到主屏幕”。本地地址仅供本机预览，未提供安装包。</p>
        </>
      ) : (
        <>
          <div className="center">
            <div
              className="ring center"
              style={{ '--percent': (size[0] ? (100 * size[1]) / size[0] : 0) + '%' } as CSSProperties}
            >
              <b>{(size[0] / 1048576).toFixed(2)} MB</b>
            </div>
            <span>本地媒体</span>
          </div>
          <small>可清理 {(size[1] / 1048576).toFixed(2)} MB，保留帖子、草稿和聊天记录。</small>
          <button className="outline" onClick={() => storage(true)}>
            一键清除
          </button>
        </>
      )}
      {s.toast && <small className="accent">{s.toast}</small>}
    </Modal>
  );
}
export default function Dialogs() {
  const s = useUI(),
    close = () => ui({ confirm: '' });
  return (
    <div className="viewDialogs">
      {s.modal && <Content key={s.modal} />}
      {s.confirm && (
        <Modal title="操作确认" close={close}>
          <p className="center">{s.confirm}</p>
          <div className="row decide">
            <button onClick={close}>取消</button>
            <button className="accent" onClick={confirmYes}>
              确定
            </button>
          </div>
        </Modal>
      )}
      {s.toast && !s.modal && (
        <div className="toast" role="status">
          {s.toast}
        </div>
      )}
    </div>
  );
}
