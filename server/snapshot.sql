-- $1 is the authenticated account (0 for visitors); $2 is checked on the server.
WITH u AS (SELECT * FROM users WHERE id=$1),
people AS (
 SELECT p.id,p.name,CASE WHEN $1>0 THEN p.qq ELSE '' END qq,p.avatar,p.bio,p.role,p.dept,p.credential,p.links,
 (SELECT count(*) FROM follows WHERE target=p.id) followers,
 (SELECT count(*) FROM reactions r JOIN posts t ON t.id=r.post WHERE t.author=p.id AND NOT t.removed) score,
 EXISTS(SELECT FROM follows WHERE owner=$1 AND target=p.id) AS viewer_follows,
 EXISTS(SELECT FROM follows WHERE owner=p.id AND target=$1) AS follows_viewer,
 p.privacy
 FROM users p
), profiles AS (
 SELECT p.id, (to_jsonb(p)-'privacy'-'viewer_follows'-'follows_viewer') || jsonb_build_object(
 'canMessage', CASE p.privacy->>'允许私信' WHEN '禁止私信' THEN false WHEN '关注我的' THEN p.viewer_follows WHEN '互相关注' THEN p.viewer_follows AND p.follows_viewer ELSE true END,
 'lists',(SELECT jsonb_object_agg(label, ids) FROM (
 SELECT label, CASE WHEN p.id=$1 OR
 CASE coalesce(p.privacy->>label,'公开') WHEN '公开' THEN true WHEN '关注' THEN p.viewer_follows WHEN '互关' THEN p.viewer_follows AND p.follows_viewer ELSE false END
 THEN CASE label
 WHEN '我的关注' THEN ARRAY(SELECT target FROM follows WHERE owner=p.id)
 WHEN '我的粉丝' THEN ARRAY(SELECT owner FROM follows WHERE target=p.id)
 ELSE ARRAY(SELECT post FROM reactions WHERE owner=p.id AND kind=CASE label WHEN '我的收藏' THEN 'favorite' ELSE 'like' END) END ELSE NULL END ids
 FROM unnest(ARRAY['我的关注','我的粉丝','我的收藏','我的点赞']) label
 ) allowed)
 ) profile FROM people p
), content AS (
 SELECT t.id,t.published,t.content || jsonb_build_object('id',t.id,'author',t.author,'time',t.published,'zone',t.zone,
 'likes',(SELECT count(*) FROM reactions WHERE post=t.id AND kind='like'),
 'saved',(SELECT count(*) FROM reactions WHERE post=t.id AND kind='favorite'),
 'comments',ARRAY(SELECT jsonb_build_object('id',c.id,'author',c.author,'body',c.body,'parent',c.parent,'media',c.media,'time',c.published,'likes',(SELECT count(*) FROM comment_likes WHERE comment=c.id)) FROM comments c WHERE c.post=t.id AND NOT c.removed ORDER BY c.id)
 ) item FROM posts t WHERE NOT t.removed
), chats AS (
 SELECT v.peer,v.muted,v.pinned,
 EXISTS(SELECT FROM messages WHERE recipient=$1 AND sender=v.peer AND id>v.last_read) unread,
 ARRAY(SELECT jsonb_build_object('from',sender,'time',sent,'text',body,'media',media) FROM messages
 WHERE id>v.cleared AND ((sender=$1 AND recipient=v.peer) OR (sender=v.peer AND recipient=$1)) ORDER BY id) messages
 FROM conversations v WHERE v.owner=$1
), events AS (SELECT * FROM notifications WHERE recipient=$1)
SELECT jsonb_build_object(
 'me',$1::int,'logged',$1>0,
 'people',ARRAY(SELECT profile FROM profiles ORDER BY id),
 'posts',ARRAY(SELECT item FROM content ORDER BY published DESC,id DESC),
 'zones',ARRAY(SELECT name FROM partitions ORDER BY position,name),
 'departments',ARRAY(SELECT data||jsonb_build_object('name',name) FROM departments ORDER BY position,name),
 'site',site,'activities',activities,'siteDraft',(SELECT data FROM site_drafts WHERE owner=$1 AND $2),
 'settings',(SELECT settings FROM u),'privacy',(SELECT privacy FROM u),'order',coalesce((SELECT ordering FROM u),'[]'),
 'following',ARRAY(SELECT target FROM follows WHERE owner=$1),'fans',ARRAY(SELECT owner FROM follows WHERE target=$1),
 'liked',ARRAY(SELECT post FROM reactions WHERE owner=$1 AND kind='like'),
 'favorites',ARRAY(SELECT post FROM reactions WHERE owner=$1 AND kind='favorite'),
 'likedReplies',ARRAY(SELECT comment FROM comment_likes WHERE owner=$1),
 'drafts',coalesce((SELECT jsonb_object_agg(post,data) FROM drafts WHERE owner=$1),'{}'),
 'memo',coalesce((SELECT jsonb_object_agg(target,name) FROM remarks WHERE owner=$1),'{}'),
 'chats',coalesce((SELECT jsonb_object_agg(peer,messages) FROM chats),'{}'),
 'pinned',ARRAY(SELECT peer FROM chats WHERE pinned),'muted',ARRAY(SELECT peer FROM chats WHERE muted),'unread',ARRAY(SELECT peer FROM chats WHERE unread),
 'alerts',ARRAY(SELECT (SELECT count(*) FROM events WHERE kind=i AND NOT seen) FROM generate_series(1,4) i),
 'updates',ARRAY(SELECT DISTINCT actor FROM events WHERE kind=5 AND NOT seen),
 'events',ARRAY(SELECT jsonb_build_object('id',id,'kind',kind,'actor',actor,'post',post,'comment',comment,'text',body,'time',sent) FROM events WHERE kind IN (1,2) ORDER BY id DESC),
 'announcements',ARRAY(SELECT body FROM (SELECT id,body FROM announcements UNION ALL SELECT -id,body FROM events WHERE kind=4 AND post=0) a ORDER BY abs(id) DESC,id DESC),
 'announcementIds',ARRAY(SELECT id FROM (SELECT id FROM announcements UNION ALL SELECT -id FROM events WHERE kind=4 AND post=0) a ORDER BY abs(id) DESC,id DESC),
 'reports',ARRAY(SELECT to_jsonb(r)-'owner' FROM reports r WHERE $2 ORDER BY id DESC),
 'applications',ARRAY(SELECT (to_jsonb(a)-'owner')||jsonb_build_object('user',owner) FROM applications a WHERE $2 OR owner=$1 ORDER BY id DESC)
) FROM website;
