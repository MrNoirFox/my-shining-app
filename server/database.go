package main

import (
	"context"
	"embed"
	"encoding/json"
	"fmt"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"time"
)

//go:embed migrations/*.sql snapshot.sql seed.json
var files embed.FS

func migrate(ctx context.Context, pool *pgxpool.Pool, demo bool) error {
	return pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, "SELECT pg_advisory_xact_lock(572180);CREATE TABLE IF NOT EXISTS migrations(name text PRIMARY KEY,applied_at timestamptz DEFAULT now())"); err != nil {
			return err
		}
		entries, _ := files.ReadDir("migrations")
		for _, e := range entries {
			var done bool
			if err := tx.QueryRow(ctx, "SELECT EXISTS(SELECT FROM migrations WHERE name=$1)", e.Name()).Scan(&done); err != nil {
				return err
			}
			if done {
				continue
			}
			sql, err := files.ReadFile("migrations/" + e.Name())
			if err != nil {
				return err
			}
			if _, err = tx.Exec(ctx, string(sql)); err != nil {
				return fmt.Errorf("%s: %w", e.Name(), err)
			}
			if _, err = tx.Exec(ctx, "INSERT INTO migrations(name) VALUES($1)", e.Name()); err != nil {
				return err
			}
		}
		var empty bool
		if err := tx.QueryRow(ctx, "SELECT NOT EXISTS(SELECT FROM website)").Scan(&empty); err != nil {
			return err
		}
		if !empty {
			return nil
		}
		if !demo {
			return fmt.Errorf("数据库尚未初始化，演示数据仅允许在本地模式初始化")
		}
		return seed(ctx, tx)
	})
}

func seed(ctx context.Context, tx pgx.Tx) error {
	raw, _ := files.ReadFile("seed.json")
	var data struct {
		People []struct {
			ID                                int
			Name, QQ, Avatar, Bio, Dept, Role string
		}
		Posts []struct {
			ID, Author               int
			Time                     int64
			Zone, Title, Body, Cover string
			Media                    json.RawMessage
			Ratio                    float64
			Comments                 []struct {
				ID, Author int
				Body       string
				Time       int64
			}
		}
		Zones            []string
		Departments      []json.RawMessage
		Site, Activities json.RawMessage
		Chats            map[int][]struct {
			From int
			Text string
			Time int64
		}
		Following, Fans, Liked, Favorites []int
	}
	if err := json.Unmarshal(raw, &data); err != nil {
		return err
	}
	b := &pgx.Batch{}
	uid := func(i int) int {
		if i == 0 {
			return 10
		}
		return i
	}
	for _, p := range data.People {
		b.Queue("INSERT INTO users(id,qq,name,avatar,bio,dept,role) VALUES($1,$2,$3,$4,$5,$6,$7)", uid(p.ID), p.QQ, p.Name, p.Avatar, p.Bio, p.Dept, p.Role)
	}
	for i, n := range data.Zones {
		b.Queue("INSERT INTO partitions VALUES($1,$2)", n, i)
	}
	for i, d := range data.Departments {
		b.Queue("INSERT INTO departments VALUES($1::jsonb->>'name',$2,$1::jsonb)", d, i)
	}
	b.Queue("INSERT INTO website(site,activities) VALUES($1,$2)", data.Site, data.Activities)
	shift := time.Now().UnixMilli() - data.Posts[0].Time - 480000
	for _, p := range data.Posts {
		b.Queue("INSERT INTO posts(id,author,zone,content,published) VALUES($1,$2,$3,$4,$5)", p.ID, uid(p.Author), p.Zone, M{"title": p.Title, "body": p.Body, "media": p.Media, "ratio": p.Ratio, "cover": p.Cover}, p.Time+shift)
		for _, r := range p.Comments {
			b.Queue("INSERT INTO comments(id,post,author,body,media,published) VALUES($1,$2,$3,$4,'[]',$5)", r.ID, p.ID, uid(r.Author), r.Body, r.Time+shift)
		}
	}
	for _, id := range data.Following {
		b.Queue("INSERT INTO follows VALUES(10,$1)", id)
	}
	for _, id := range data.Fans {
		b.Queue("INSERT INTO follows VALUES($1,10)", id)
	}
	for _, id := range data.Liked {
		b.Queue("INSERT INTO reactions VALUES(10,$1,'like')", id)
	}
	for _, id := range data.Favorites {
		b.Queue("INSERT INTO reactions VALUES(10,$1,'favorite')", id)
	}
	for peer, messages := range data.Chats {
		b.Queue("INSERT INTO conversations(owner,peer) VALUES(10,$1),($1,10)", peer)
		for _, m := range messages {
			b.Queue("INSERT INTO messages(sender,recipient,body,media,sent) VALUES($1,$2,$3,'[]',$4)", uid(m.From), peer+10-uid(m.From), m.Text, m.Time+shift)
		}
	}
	b.Queue("INSERT INTO announcements(body,author) VALUES('欢迎来到晒你社区！分享你的第一篇创作吧。',10)")
	b.Queue("INSERT INTO applications(owner,dept,reason,evidence) VALUES(3,'音乐部','参加了本学期乐队排练。','[]')")
	b.Queue("INSERT INTO reports(owner,kind,target,post,reason,description,evidence) VALUES(1,'帖子',12,12,'广告营销','请核实招募信息的来源','[]'),(3,'用户',7,0,'冒充他人','昵称与其他成员相似，请核实。','[]')")
	for _, name := range []string{"users", "posts", "comments"} {
		b.Queue("SELECT setval('" + name + "_id_seq',(SELECT max(id) FROM " + name + "))")
	}
	return tx.SendBatch(ctx, b).Close()
}
