import { useLayoutEffect, useRef, useState, useEffect } from 'react';
import { Heart, Play } from 'lucide-react';
import type { Post } from '@/types';
import { go, useDB, nameOf, person, react } from '@/store';
import { count } from '@/utils';
import { Asset } from '@/components/media';
import './Feed.css';
export function Card({ post }: { post: Post }) {
  const db = useDB(),
    liked = db.liked.includes(post.id),
    open = () => go('/post/' + post.id);
  return (
    <article>
      <button
        className="cover rel"
        style={{ aspectRatio: post.ratio }}
        onClick={open}
        aria-label={post.title || '查看帖子'}
      >
        {post.cover || post.media.length ? (
          <Asset media={post.cover ? { src: post.cover } : post.media[0]} />
        ) : (
          <span className="words">{post.body || post.title}</span>
        )}
        {post.media.length > 0 && post.media.every((m) => m.video) && (
          <span className="mark">
            <Play size={16} fill="currentColor" />
          </span>
        )}
      </button>
      <div className="info">
        <button className="title left" onClick={open}>
          {post.title || post.body || '分享图片'}
        </button>
        <div className="by between">
          <button
            className="grow left"
            aria-label={nameOf(post.author)}
            onClick={() => go('/profile/' + post.author)}
          >
            <img className="avatar" src={person(post.author).avatar} alt="" />
            <span className="clip">{nameOf(post.author)}</span>
          </button>
          <button
            className={'link ' + (liked ? 'accent' : '')}
            aria-label={liked ? '取消点赞' : '点赞'}
            aria-pressed={liked}
            onClick={() => react(post)}
          >
            <Heart size={19} fill={liked ? 'currentColor' : 'none'} />
            {count(post.likes)}
          </button>
        </div>
      </div>
    </article>
  );
}
export default function Feed({ posts }: { posts: Post[] }) {
  const ref = useRef<HTMLDivElement>(null),
    end = useRef<HTMLDivElement>(null),
    [width, resize] = useState(0),
    [limit, more] = useState(12);
  useLayoutEffect(() => {
    const el = ref.current!,
      r = new ResizeObserver(() => resize(el.clientWidth));
    r.observe(el);
    resize(el.clientWidth);
    return () => r.disconnect();
  }, []);
  useEffect(() => {
    if (!end.current || limit >= posts.length) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) more((n) => n + 12);
      },
      { rootMargin: '300px' },
    );
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [posts.length, limit]);
  const n = width >= 960 ? 4 : width >= 675 ? 3 : 2,
    sizes = Array(n).fill(0),
    groups: Post[][] = sizes.map(() => []);
  for (const p of posts.slice(0, limit)) {
    const i = sizes.indexOf(Math.min(...sizes));
    groups[i].push(p);
    sizes[i] += width / n / p.ratio + 90;
  }
  return (
    <div className="viewFeed">
      <div className="feed" ref={ref}>
        {groups.map((g, i) => (
          <div className="column" key={i}>
            {g.map((p) => (
              <Card key={p.id} post={p} />
            ))}
          </div>
        ))}
      </div>
      {posts.length ? (
        <div className="center meta end" ref={end}>
          {limit >= posts.length ? '已经到底了' : '加载中…'}
        </div>
      ) : (
        <div className="empty">没有找到相关内容</div>
      )}
    </div>
  );
}
