package main

import (
	"fmt"
	"net/url"
	"regexp"
	a "shining.local/server/api"
	"strings"
	"time"
	"unicode/utf8"
)

func short(s string, n int) bool { return strings.TrimSpace(s) != "" && utf8.RuneCountInString(s) <= n }
func now() int64                 { return time.Now().UnixMilli() }
func (c *call) notify(target, kind, post, comment int32, text string) error {
	if target == c.user {
		return nil
	}
	return c.exec("INSERT INTO notifications(recipient,actor,kind,post,comment,body) VALUES($1,$2,$3,$4,$5,$6)", target, c.user, kind, post, comment, text)
}
func (c *call) mentions(body string, post, reply, skip int32) error {
	names := []string{}
	for _, m := range regexp.MustCompile(`@([^@\s]+)`).FindAllStringSubmatch(body, 100) {
		names = append(names, m[1])
	}
	if len(names) == 0 {
		return nil
	}
	return c.exec("INSERT INTO notifications(recipient,actor,kind,post,comment,body) SELECT id,$1,1,$2,$3,'提及了你' FROM users WHERE name=ANY($4) AND id NOT IN ($1,$5)", c.user, post, reply, names, skip)
}
func community(s *server) {
	rpc(s, "Feed", public, feed)
	rpc(s, "UpdateProfile", user, func(c *call, r *a.Profile) error {
		if !short(r.Name, 32) || utf8.RuneCountInString(r.Bio) > 200 || len(r.Links) > 50 {
			return invalid("昵称或个人资料无效")
		}
		for _, l := range r.Links {
			u, e := url.Parse(l.Url)
			if e != nil || u.Host == "" || (u.Scheme != "https" && u.Scheme != "http") || !short(l.Label, 100) {
				return invalid("链接无效")
			}
		}
		for _, n := range strings.Split(r.Dept, "、") {
			if n != "" {
				var ok bool
				if e := c.row("SELECT EXISTS(SELECT FROM departments WHERE name=$1)", n).Scan(&ok); e != nil {
					return e
				}
				if !ok {
					return invalid("部门不存在")
				}
			}
		}
		if err := c.asset(r.Avatar); err != nil {
			return err
		}
		if r.Links == nil {
			r.Links = []*a.Link{}
		}
		return c.exec("UPDATE users SET name=$2,bio=$3,dept=$4,links=$5,avatar=coalesce(nullif($6,''),avatar) WHERE id=$1", c.user, r.Name, r.Bio, r.Dept, r.Links, r.Avatar)
	})
	rpc(s, "Preferences", user, func(c *call, r *a.Settings) error {
		if r.Order == nil {
			r.Order = []string{}
		}
		if r.Privacy == nil {
			r.Privacy = map[string]string{}
		}
		if r.Settings == nil {
			r.Settings = map[string]bool{}
		}
		for k, v := range r.Privacy {
			valid := "|公开|关注|互关|隐藏|"
			if k == "允许私信" {
				valid = "|公开|关注我的|互相关注|禁止私信|"
			}
			if strings.Contains(v, "|") || !strings.Contains(valid, "|"+v+"|") {
				return invalid("隐私设置无效")
			}
		}
		return c.exec("UPDATE users SET settings=$2,privacy=$3,ordering=$4 WHERE id=$1", c.user, r.Settings, r.Privacy, r.Order)
	})
	rpc(s, "Follow", user, func(c *call, r *a.Target) error {
		if !r.Enabled {
			return c.exec("DELETE FROM follows WHERE owner=$1 AND target=$2", c.user, r.Id)
		}
		tag, e := c.Exec(c, "INSERT INTO follows VALUES($1,$2) ON CONFLICT DO NOTHING", c.user, r.Id)
		if e != nil || tag.RowsAffected() == 0 {
			return e
		}
		return c.notify(r.Id, 3, 0, 0, "关注了你")
	})
	rpc(s, "Remark", user, func(c *call, r *a.Target) error {
		if utf8.RuneCountInString(r.Text) > 32 {
			return invalid("备注过长")
		}
		return c.exec("INSERT INTO remarks VALUES($1,$2,$3) ON CONFLICT(owner,target) DO UPDATE SET name=excluded.name", c.user, r.Id, r.Text)
	})
	rpc(s, "Publish", user, func(c *call, r *a.Content) error { return save(c, r, false) })
	rpc(s, "Draft", user, func(c *call, r *a.Content) error { return save(c, r, true) })
	rpc(s, "Delete", user, func(c *call, r *a.Target) error {
		switch r.Kind {
		case "post":
			return c.one("UPDATE posts SET removed=true WHERE id=$1 AND author=$2 AND NOT removed", r.Id, c.user)
		case "draft":
			return c.exec("DELETE FROM drafts WHERE post=$1 AND owner=$2", r.Id, c.user)
		case "comment":
			return c.one("UPDATE comments SET removed=true WHERE (id=$1 OR parent=$1) AND EXISTS(SELECT FROM comments WHERE id=$1 AND author=$2 AND NOT removed)", r.Id, c.user)
		}
		return invalid("未知删除类型")
	})
	rpc(s, "React", user, react)
	rpc(s, "Comment", user, comment)
	rpc(s, "Message", user, message)
	rpc(s, "Conversation", user, conversation)
	rpc(s, "Read", user, func(c *call, r *a.Target) error {
		return c.exec("UPDATE notifications SET seen=true WHERE recipient=$1 AND kind=$2 AND NOT seen", c.user, r.Id)
	})
	rpc(s, "Activity", user, func(c *call, _ *a.Empty) error {
		return c.exec("INSERT INTO visits(owner,active_seconds) VALUES($1,30) ON CONFLICT(owner,day) DO UPDATE SET active_seconds=visits.active_seconds+30", c.user)
	})
	rpc(s, "Stats", admin, func(c *call, _ *a.Empty) error {
		var users, seconds, posts int
		e := c.row("SELECT count(*),coalesce(sum(active_seconds),0),(SELECT count(*) FROM posts WHERE to_timestamp(published/1000)::date=current_date) FROM visits WHERE day=current_date").Scan(&users, &seconds, &posts)
		c.data = M{"activeUsers": users, "activeSeconds": seconds, "published": posts}
		return e
	})
}
func save(c *call, r *a.Content, draft bool) error {
	if utf8.RuneCountInString(r.Title) > 20 || utf8.RuneCountInString(r.Body) > 10000 || r.Ratio < 0.1 || r.Ratio > 10 {
		return invalid("帖子长度或比例无效")
	}
	if err := c.media(r.Media, 20); err != nil {
		return err
	}
	if err := c.asset(r.Cover); err != nil {
		return err
	}
	if r.Media == nil {
		r.Media = []*a.Media{}
	}
	item := M{"body": r.Body, "title": r.Title, "cover": r.Cover, "ratio": r.Ratio, "media": r.Media}
	if draft {
		item["zone"] = r.Zone
		item["savedAt"] = now()
		if r.Id != 0 {
			var id int
			if e := c.row("SELECT id FROM posts WHERE id=$1 AND author=$2 AND NOT removed", r.Id, c.user).Scan(&id); e != nil {
				return e
			}
		}
		return c.exec("INSERT INTO drafts VALUES($1,$2,$3) ON CONFLICT(owner,post) DO UPDATE SET data=excluded.data", c.user, r.Id, item)
	}
	if strings.TrimSpace(r.Title+r.Body+r.Cover) == "" && len(r.Media) == 0 {
		return invalid("请添加内容")
	}
	pid := r.Id
	if pid == 0 {
		if e := c.row("INSERT INTO posts(author,zone,content,published) VALUES($1,$2,$3,$4) RETURNING id", c.user, r.Zone, item, now()).Scan(&pid); e != nil {
			return e
		}
		if e := c.exec("INSERT INTO notifications(recipient,actor,kind,post,body) SELECT owner,$1,5,$2,'发布了新作品' FROM follows WHERE target=$1", c.user, pid); e != nil {
			return e
		}
		if e := c.mentions(r.Body, pid, 0, c.user); e != nil {
			return e
		}
	} else if e := c.one("UPDATE posts SET content=$3,zone=$4 WHERE id=$1 AND author=$2 AND NOT removed", pid, c.user, item, r.Zone); e != nil {
		return e
	}
	c.data["id"] = pid
	return c.exec("DELETE FROM drafts WHERE owner=$1 AND post=$2", c.user, r.Id)
}
func react(c *call, r *a.Target) error {
	if r.Kind == "comment" {
		if !r.Enabled {
			return c.exec("DELETE FROM comment_likes WHERE owner=$1 AND comment=$2", c.user, r.Id)
		}
		return c.exec("INSERT INTO comment_likes SELECT $1,id FROM comments WHERE id=$2 AND NOT removed ON CONFLICT DO NOTHING", c.user, r.Id)
	}
	if r.Kind != "like" && r.Kind != "favorite" {
		return invalid("未知互动类型")
	}
	if !r.Enabled {
		return c.exec("DELETE FROM reactions WHERE owner=$1 AND post=$2 AND kind=$3", c.user, r.Id, r.Kind)
	}
	var author int32
	if err := c.row("SELECT author FROM posts WHERE id=$1 AND NOT removed FOR SHARE", r.Id).Scan(&author); err != nil {
		return err
	}
	tag, e := c.Exec(c, "INSERT INTO reactions VALUES($1,$2,$3) ON CONFLICT DO NOTHING", c.user, r.Id, r.Kind)
	if e != nil || tag.RowsAffected() == 0 {
		return e
	}
	text := "赞了你的帖子"
	if r.Kind == "favorite" {
		text = "收藏了你的帖子"
	}
	return c.notify(author, 2, r.Id, 0, text)
}
func comment(c *call, r *a.Text) error {
	if (!short(r.Body, 10000) && len(r.Media) == 0) || utf8.RuneCountInString(r.Body) > 10000 {
		return invalid("评论内容无效")
	}
	if err := c.media(r.Media, 9); err != nil {
		return err
	}
	if r.Media == nil {
		r.Media = []*a.Media{}
	}
	var owner, id int32
	if e := c.row("SELECT author FROM posts WHERE id=$1 AND NOT removed FOR SHARE", r.Id).Scan(&owner); e != nil {
		return e
	}
	if r.Parent != 0 {
		if e := c.row("SELECT author FROM comments WHERE id=$1 AND post=$2 AND NOT removed AND parent IS NULL FOR SHARE", r.Parent, r.Id).Scan(&owner); e != nil {
			return e
		}
	}
	if e := c.row("INSERT INTO comments(post,author,parent,body,media,published) VALUES($1,$2,nullif($3,0),$4,$5,$6) RETURNING id", r.Id, c.user, r.Parent, r.Body, r.Media, now()).Scan(&id); e != nil {
		return e
	}
	c.data["id"] = id
	if err := c.mentions(r.Body, r.Id, id, owner); err != nil {
		return err
	}
	return c.notify(owner, 1, r.Id, id, "评论了你的帖子")
}
func message(c *call, r *a.Text) error {
	if r.Id == c.user || utf8.RuneCountInString(r.Body) > 1000 || strings.TrimSpace(r.Body) == "" && len(r.Media) == 0 {
		return invalid("私信内容无效")
	}
	if err := c.media(r.Media, 1); err != nil {
		return err
	}
	if r.Media == nil {
		r.Media = []*a.Media{}
	}
	var allowed bool
	if e := c.row(`SELECT CASE privacy->>'允许私信' WHEN '禁止私信' THEN false
 WHEN '关注我的' THEN EXISTS(SELECT FROM follows WHERE owner=$1 AND target=$2)
 WHEN '互相关注' THEN (SELECT count(*) FROM follows WHERE (owner=$1 AND target=$2) OR (owner=$2 AND target=$1))=2 ELSE true END FROM users WHERE id=$2`, c.user, r.Id).Scan(&allowed); e != nil {
		return e
	}
	if !allowed {
		return denied()
	}
	if err := c.exec("INSERT INTO conversations(owner,peer) VALUES($1,$2),($2,$1) ON CONFLICT DO NOTHING", c.user, r.Id); err != nil {
		return err
	}
	return c.exec("INSERT INTO messages(sender,recipient,body,media,sent) VALUES($1,$2,$3,$4,$5)", c.user, r.Id, r.Body, r.Media, now())
}
func conversation(c *call, r *a.Target) error {
	if e := c.exec("INSERT INTO conversations(owner,peer) VALUES($1,$2) ON CONFLICT DO NOTHING", c.user, r.Id); e != nil {
		return e
	}
	switch r.Kind {
	case "muted", "pinned":
		return c.exec("UPDATE conversations SET "+r.Kind+"=$3 WHERE owner=$1 AND peer=$2", c.user, r.Id, r.Enabled)
	case "read", "clear":
		extra := ""
		if r.Kind == "clear" {
			extra = ",cleared=latest"
		}
		return c.exec("UPDATE conversations SET last_read=latest"+extra+" FROM (SELECT coalesce(max(id),0) latest FROM messages WHERE (sender=$1 AND recipient=$2) OR (sender=$2 AND recipient=$1)) v WHERE owner=$1 AND peer=$2", c.user, r.Id)
	}
	return invalid("未知会话操作")
}
func feed(c *call, q *a.Query) error {
	n := q.Limit
	if n < 1 || n > 100 {
		n = 20
	}
	order := "published DESC,id DESC"
	switch q.Sort {
	case "最早":
		order = "published,id"
	case "最热":
		order = "heat DESC," + order
	case "推荐":
		order = "(author=$1 AND published>extract(epoch FROM now())*1000-600000) DESC,(heat+interest*3)/(1+greatest(0,extract(epoch FROM now())-published/1000)/86400) DESC," + order
	}
	var offset int
	if q.Cursor != "" {
		if _, e := fmt.Sscanf(q.Cursor, "%d", &offset); e != nil || offset < 0 {
			return invalid("分页参数有误")
		}
	}
	var ids []int32
	err := c.row(`SELECT ARRAY(SELECT id FROM (SELECT p.*,(SELECT count(*) FROM reactions WHERE post=p.id)+(SELECT count(*) FROM comments WHERE post=p.id AND NOT removed) heat, EXISTS(SELECT FROM follows WHERE owner=$1 AND target=author)::int interest FROM posts p JOIN users u ON u.id=p.author
 WHERE NOT p.removed AND ($2 IN ('','综合') OR p.zone=$2 OR ($2='关注' AND EXISTS(SELECT FROM follows WHERE owner=$1 AND target=p.author))) AND ($3=0 OR p.author=$3)
 AND position(lower($4) in lower((content->>'title')||(content->>'body')||u.name||zone||coalesce((SELECT name FROM remarks WHERE owner=$1 AND target=p.author),'')))>0
 AND published>=$5 AND ($6::bigint=0 OR published<$6)) ranked ORDER BY `+order+" LIMIT $7 OFFSET $8)", c.user, q.Zone, q.Author, q.Keyword, int64(q.Start), int64(q.End), n, offset).Scan(&ids)
	list := make([]any, len(ids))
	for i, id := range ids {
		list[i] = id
	}
	c.data["ids"] = list
	if len(ids) == int(n) {
		c.data["cursor"] = fmt.Sprint(offset + len(ids))
	}
	return err
}
