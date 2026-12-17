package main

import (
	"google.golang.org/protobuf/types/known/structpb"
	a "shining.local/server/api"
	"strings"
	"unicode/utf8"
)

func management(s *server) {
	rpc(s, "Report", user, func(c *call, r *a.Ticket) error {
		if !short(r.Reason, 100) || utf8.RuneCountInString(r.Description) > 200 {
			return invalid("举报信息无效")
		}
		if err := c.media(r.Evidence, 3); err != nil {
			return err
		}
		if r.Evidence == nil {
			r.Evidence = []*a.Media{}
		}
		var id int
		var e error
		switch r.Kind {
		case "帖子":
			r.Post = r.Target
			e = c.row("SELECT id FROM posts WHERE id=$1 AND NOT removed", r.Target).Scan(&id)
		case "评论":
			e = c.row("SELECT id FROM comments WHERE id=$1 AND post=$2 AND NOT removed", r.Target, r.Post).Scan(&id)
		case "用户":
			if !short(r.Description, 200) || r.Target == c.user {
				return invalid("请提供有效的举报说明")
			}
			r.Post = 0
			e = c.row("SELECT id FROM users WHERE id=$1", r.Target).Scan(&id)
		default:
			return invalid("无效举报对象")
		}
		if e != nil {
			return e
		}
		return c.exec("INSERT INTO reports(owner,kind,target,post,reason,description,evidence) VALUES($1,$2,$3,$4,$5,$6,$7)", c.user, r.Kind, r.Target, r.Post, r.Reason, r.Description, r.Evidence)
	})
	rpc(s, "ReviewReport", admin, reviewReport)
	rpc(s, "Apply", user, func(c *call, r *a.Ticket) error {
		if !short(r.Description, 32) || !short(r.Reason, 200) {
			return invalid("请填写认证标签和申请说明")
		}
		if err := c.media(r.Evidence, 3); err != nil {
			return err
		}
		if r.Evidence == nil {
			r.Evidence = []*a.Media{}
		}
		if err := c.exec("DELETE FROM applications WHERE owner=$1 AND status='待处理'", c.user); err != nil {
			return err
		}
		return c.exec("INSERT INTO applications(owner,dept,reason,evidence) VALUES($1,$2,$3,$4)", c.user, r.Description, r.Reason, r.Evidence)
	})
	rpc(s, "ReviewApplication", admin, func(c *call, r *a.Review) error {
		var owner int32
		var dept string
		result := "已通过"
		if !r.Approve {
			result = "已驳回"
			if !short(r.Reason, 200) {
				return invalid("请填写驳回理由")
			}
		}
		if err := c.row("UPDATE applications SET status=$2 WHERE id=$1 AND status='待处理' RETURNING owner,dept", r.Id, result).Scan(&owner, &dept); err != nil {
			return err
		}
		if r.Approve {
			if err := c.exec("UPDATE users SET credential=$2 WHERE id=$1", owner, dept); err != nil {
				return err
			}
		}
		return c.notify(owner, 4, 0, 0, "“"+dept+"”身份认证"+result+" "+r.Reason)
	})
	rpc(s, "ChangeRoles", root, func(c *call, r *a.Roles) error {
		if len(r.Users) == 0 || r.Role != super && r.Role != manager && r.Role != member {
			return invalid("用户或角色无效")
		}
		for _, id := range r.Users {
			if id == c.user {
				return denied()
			}
		}
		res, e := c.Exec(c, "UPDATE users SET role=$2 WHERE id=ANY($1)", r.Users, r.Role)
		if e == nil && int(res.RowsAffected()) != len(r.Users) {
			return invalid("无效用户列表")
		}
		return e
	})
	rpc(s, "EditGroup", admin, group)
	rpc(s, "EditSite", admin, site)
	rpc(s, "Announce", admin, func(c *call, r *a.Target) error {
		if r.Id > 0 {
			if e := c.exec("DELETE FROM notifications WHERE kind=4 AND post=$1", r.Id); e != nil {
				return e
			}
			return c.one("DELETE FROM announcements WHERE id=$1", r.Id)
		}
		if !short(r.Text, 1000) {
			return invalid("通知内容无效")
		}
		var id int
		if e := c.row("INSERT INTO announcements(body,author) VALUES($1,$2) RETURNING id", r.Text, c.user).Scan(&id); e != nil {
			return e
		}
		return c.exec("INSERT INTO notifications(recipient,actor,kind,post,body) SELECT id,$1,4,$2,'' FROM users WHERE id<>$1", c.user, id)
	})
}
func reviewReport(c *call, r *a.Review) error {
	var kind string
	var target, post int32
	if err := c.row("SELECT kind,target,post FROM reports WHERE id=$1 AND status='待处理' FOR UPDATE", r.Id).Scan(&kind, &target, &post); err != nil {
		return err
	}
	status := "已驳回"
	if r.Approve {
		if !short(r.Reason, 200) {
			return invalid("请填写处理原因")
		}
		status = "已删除"
		switch kind {
		case "用户":
			days, ok := map[string]int{"1 天": 1, "1 周": 7, "1 个月": 30, "永久": -1}[r.Duration]
			if !ok || target == c.user {
				return denied()
			}
			if e := c.one("UPDATE users SET ban_until=CASE WHEN $2::int<0 THEN 'infinity'::timestamptz ELSE now()+make_interval(days=>$2) END WHERE id=$1 AND role='社团成员'", target, days); e != nil {
				return e
			}
			if e := c.exec("DELETE FROM sessions WHERE owner=$1", target); e != nil {
				return e
			}
			if days < 0 {
				if e := c.exec("UPDATE posts SET removed=true WHERE author=$1", target); e != nil {
					return e
				}
				if e := c.exec("UPDATE comments SET removed=true WHERE author=$1 OR parent IN (SELECT id FROM comments WHERE author=$1)", target); e != nil {
					return e
				}
			}
			status = "已封禁"
		case "帖子":
			if e := c.exec("UPDATE posts SET removed=true WHERE id=$1", target); e != nil {
				return e
			}
		case "评论":
			if e := c.exec("UPDATE comments SET removed=true WHERE id=$1 OR parent=$1", target); e != nil {
				return e
			}
		}
	}
	return c.exec(`WITH affected AS (UPDATE reports SET status=$4,note=$5 WHERE kind=$1 AND target=$2 AND post=$3 AND status='待处理' RETURNING owner)
 INSERT INTO notifications(recipient,actor,kind,body) SELECT DISTINCT owner,$6::int,4,$7::text FROM affected`, kind, target, post, status, r.Reason, c.user, "你对"+kind+"的举报"+status+" "+r.Reason)
}
func group(c *call, r *a.Group) error {
	table := "departments"
	if r.Zones {
		table = "partitions"
	}
	if err := c.exec("LOCK TABLE " + table + " IN SHARE ROW EXCLUSIVE MODE"); err != nil {
		return err
	}
	if len(r.Names) == 0 {
		return invalid("请选择名称")
	}
	valid := func(n string) bool {
		return short(n, 12) && !strings.ContainsAny(n, "、，,\n") && (!r.Zones || n != "综合" && n != "用户" && n != "关注")
	}
	for _, n := range r.Names {
		if !valid(n) {
			return invalid("名称无效")
		}
	}
	n, to := r.Names[0], r.Destination
	switch r.Action {
	case "add":
		for _, name := range r.Names {
			q := "INSERT INTO partitions SELECT $1,coalesce(max(position),0)+1 FROM partitions"
			if !r.Zones {
				q = `INSERT INTO departments SELECT $1,coalesce(max(position),0)+1,'{"intro":"","leader":"","statement":"","image":"/images/2.webp"}' FROM departments`
			}
			if e := c.exec(q, name); e != nil {
				return e
			}
		}
		return nil
	case "up":
		return c.exec(`WITH pair AS(SELECT name,position FROM partitions WHERE position <= (SELECT position FROM partitions WHERE name=$1) ORDER BY position DESC LIMIT 2)
 UPDATE partitions SET position=(SELECT position FROM pair WHERE pair.name<>partitions.name) WHERE name IN (SELECT name FROM pair) AND (SELECT count(*) FROM pair)=2`, n)
	case "rename", "delete":
		if r.Action == "rename" {
			if !valid(to) || len(r.Names) != 1 {
				return invalid("请提供新名称")
			}
			if e := c.one("UPDATE "+table+" SET name=$2 WHERE name=$1", n, to); e != nil {
				return e
			}
		} else {
			if r.Zones {
				var exists bool
				if e := c.row("SELECT EXISTS(SELECT FROM partitions WHERE name=$1 AND NOT(name=ANY($2)))", to, r.Names).Scan(&exists); e != nil {
					return e
				}
				if !exists {
					return invalid("需要保留一个迁移分区")
				}
				if e := c.exec("UPDATE posts SET zone=$2 WHERE zone=ANY($1)", r.Names, to); e != nil {
					return e
				}
			} else {
				to = ""
			}
			if e := c.one("DELETE FROM "+table+" WHERE name=ANY($1)", r.Names); e != nil {
				return e
			}
		}
		if r.Zones {
			if e := c.exec("UPDATE drafts SET data=jsonb_set(data,'{zone}',to_jsonb($2::text)) WHERE data->>'zone'=ANY($1)", r.Names, to); e != nil {
				return e
			}
			return c.exec(`UPDATE users SET ordering=coalesce((SELECT jsonb_agg(v ORDER BY pos) FROM (SELECT CASE WHEN val=ANY($1) THEN $2::text ELSE val END v,min(ord) pos FROM jsonb_array_elements_text(ordering) WITH ORDINALITY t(val,ord) GROUP BY 1) z),'[]')`, r.Names, to)
		}
		return c.exec(`UPDATE users SET dept=array_to_string(ARRAY(SELECT CASE WHEN x=ANY($1) THEN $2 ELSE x END FROM unnest(string_to_array(dept,'、')) x WHERE NOT (x=ANY($1) AND $2::text='')),'、')`, r.Names, to)
	}
	return invalid("未知分组操作")
}
func validateFields(item *structpb.Struct) error {
	if item == nil {
		return invalid("官网数据缺失")
	}
	for _, field := range item.Fields {
		if _, ok := field.Kind.(*structpb.Value_StringValue); !ok || utf8.RuneCountInString(field.GetStringValue()) > 10000 {
			return invalid("官网内容应为一万字内的文本")
		}
	}
	return nil
}
func site(c *call, r *a.Website) error {
	if !r.Reset_ {
		if r.Site == nil || !r.Draft && !short(r.Site.Fields["heading"].GetStringValue(), 1000) {
			return invalid("请填写名称")
		}
		if err := validateFields(r.Site); err != nil {
			return err
		}
		for _, key := range []string{"banner", "video"} {
			if err := c.asset(r.Site.Fields[key].GetStringValue()); err != nil {
				return err
			}
		}
		for _, list := range [][]*structpb.Struct{r.Activities, r.Departments} {
			for _, item := range list {
				if err := validateFields(item); err != nil {
					return err
				}
				if err := c.asset(item.Fields["image"].GetStringValue()); err != nil {
					return err
				}
			}
		}
		if r.Departments == nil {
			r.Departments = []*structpb.Struct{}
		}
		if r.Activities == nil {
			r.Activities = []*structpb.Struct{}
		}
		if r.Draft {
			return c.exec("INSERT INTO site_drafts VALUES($1,$2) ON CONFLICT(owner) DO UPDATE SET data=excluded.data", c.user, M{"site": r.Site, "activities": r.Activities, "departments": r.Departments})
		}
		if err := c.exec("UPDATE website SET site=$1,activities=$2", r.Site, r.Activities); err != nil {
			return err
		}
		for _, d := range r.Departments {
			if err := c.exec("UPDATE departments SET data=$2 WHERE name=$1", d.Fields["name"].GetStringValue(), d); err != nil {
				return err
			}
		}
	}
	return c.exec("DELETE FROM site_drafts WHERE owner=$1", c.user)
}
