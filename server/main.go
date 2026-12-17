package main

import (
	"connectrpc.com/connect"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"google.golang.org/protobuf/types/known/structpb"
	"log"
	"net/http"
	"net/url"
	"os"
	"regexp"
	a "shining.local/server/api"
	"strings"
	"sync"
	"time"
)

type M = map[string]any

const api = "/api/shining.v1.Community/"
const super = "超级管理员"
const member = "社团成员"
const manager = "管理员"

type server struct {
	pool    *pgxpool.Pool
	mux     *http.ServeMux
	mu      sync.Mutex
	changed chan struct{}
	files   *storage
	local   bool
}
type call struct {
	context.Context
	pgx.Tx
	user int32
	role string
	data M
}

func (c *call) exec(q string, args ...any) error { _, err := c.Exec(c.Context, q, args...); return err }
func (c *call) one(q string, args ...any) error {
	r, err := c.Exec(c.Context, q, args...)
	if err == nil && r.RowsAffected() == 0 {
		return invalid("目标不存在或操作无权限")
	}
	return err
}
func (c *call) row(q string, args ...any) pgx.Row { return c.QueryRow(c.Context, q, args...) }
func invalid(s string) error                      { return connect.NewError(connect.CodeInvalidArgument, errors.New(s)) }
func denied() error {
	return connect.NewError(connect.CodePermissionDenied, errors.New("没有该操作权限"))
}
func failure(err error) error {
	var ce *connect.Error
	if errors.As(err, &ce) {
		return ce
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return invalid("记录不存在或已处理")
	}
	var pe *pgconn.PgError
	if errors.As(err, &pe) && strings.HasPrefix(pe.Code, "23") {
		return invalid("记录重复或关联对象无效")
	}
	log.Printf("request: %v", err)
	return connect.NewError(connect.CodeInternal, errors.New("处理失败，请稍后重试"))
}
func env(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
func random() string         { var b [32]byte; rand.Read(b[:]); return hex.EncodeToString(b[:]) }
func digest(s string) []byte { h := sha256.Sum256([]byte(s)); return h[:] }
func session(h http.Header) []byte {
	r := http.Request{Header: h}
	v, e := r.Cookie("shining_session")
	if e != nil {
		return nil
	}
	return digest(v.Value)
}
func (c *call) identify(h http.Header) error {
	token := session(h)
	if token == nil {
		return nil
	}
	err := c.row("SELECT u.id,u.role FROM sessions s JOIN users u ON u.id=s.owner WHERE token_hash=$1 AND expires>now() AND (ban_until IS NULL OR ban_until<now())", token).Scan(&c.user, &c.role)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	return err
}
func (s *server) signal() {
	s.mu.Lock()
	defer s.mu.Unlock()
	close(s.changed)
	s.changed = make(chan struct{})
}
func (s *server) events(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("X-Accel-Buffering", "no")
	ticker := time.NewTicker(20 * time.Second)
	defer ticker.Stop()
	for {
		s.mu.Lock()
		ch := s.changed
		s.mu.Unlock()
		fmt.Fprint(w, ": keepalive\n\n")
		w.(http.Flusher).Flush()
		select {
		case <-r.Context().Done():
			return
		case <-ticker.C:
		case <-ch:
			fmt.Fprint(w, "data: changed\n\n")
		}
	}
}

type permission int

const (
	public permission = iota
	user
	admin
	root
)

func rpc[T any](s *server, name string, access permission, fn func(*call, *T) error) {
	path := api + name
	s.mux.Handle(path, connect.NewUnaryHandler(path, func(ctx context.Context, req *connect.Request[T]) (*connect.Response[structpb.Struct], error) {
		c := &call{Context: ctx, data: M{}}
		cookie := ""
		mutating := name != "Snapshot" && name != "Stats" && name != "Feed" && name != "Activity"
		err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
			c.Tx = tx
			if err := c.identify(req.Header()); err != nil {
				return err
			}
			if access >= user && c.user == 0 {
				return connect.NewError(connect.CodeUnauthenticated, errors.New("请先登录"))
			}
			if access >= admin && c.role != manager && c.role != super || access == root && c.role != super {
				return denied()
			}
			if name == "SignIn" || name == "SignOut" {
				if !s.local {
					return denied()
				}
				if err := c.exec("DELETE FROM sessions WHERE token_hash=$1 OR expires<now()", session(req.Header())); err != nil {
					return err
				}
				if name == "SignIn" {
					if err := fn(c, req.Msg); err != nil {
						return err
					}
					cookie = random()
					return c.exec("INSERT INTO sessions VALUES($1,$2,now()+interval '7 days')", digest(cookie), c.user)
				}
				return nil
			}
			if mutating {
				key := req.Header().Get("X-Request-ID")
				if key == "" {
					key = random()
				}
				if len(key) > 100 {
					return invalid("无效请求编号")
				}
				r, e := tx.Exec(ctx, "INSERT INTO operations(owner,action,request_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING", c.user, name, key)
				if e != nil || r.RowsAffected() == 0 {
					return e
				}
			}
			return fn(c, req.Msg)
		})
		if err != nil {
			return nil, failure(err)
		}
		msg, err := structpb.NewStruct(c.data)
		if err != nil {
			return nil, failure(err)
		}
		out := connect.NewResponse(msg)
		if name == "SignIn" || name == "SignOut" {
			age := 7 * 86400
			if cookie == "" {
				age = -1
			}
			out.Header().Set("Set-Cookie", (&http.Cookie{Name: "shining_session", Value: cookie, Path: "/api", HttpOnly: true, SameSite: http.SameSiteStrictMode, MaxAge: age}).String())
		} else if mutating {
			s.signal()
		}
		return out, nil
	}, connect.WithReadMaxBytes(2<<20)))
}
func signin(c *call, r *a.Login) error {
	if r.Invite != "" || r.Qq != "" {
		if r.Invite != env("SHINING_INVITE", "SHINING") || !regexp.MustCompile("^[0-9]{5,12}$").MatchString(r.Qq) {
			return invalid("请检查邀请码和 QQ 号")
		}
		return c.row("INSERT INTO users(qq,name,avatar,role) VALUES($1,$2,'/images/avatar1.webp','社团成员') RETURNING id", r.Qq, "新成员"+random()[:6]).Scan(&c.user)
	}
	return c.row("SELECT id FROM users WHERE id=$1 AND (ban_until IS NULL OR ban_until<now())", r.Account).Scan(&c.user)
}
func (s *server) routes() {
	query, _ := files.ReadFile("snapshot.sql")
	rpc(s, "Snapshot", public, func(c *call, _ *a.Empty) error {
		var raw []byte
		if err := c.row(string(query), c.user, c.role == super || c.role == manager).Scan(&raw); err != nil {
			return err
		}
		return json.Unmarshal(raw, &c.data)
	})
	rpc(s, "SignIn", public, signin)
	rpc(s, "SignOut", public, func(c *call, _ *a.Empty) error { return nil })
	community(s)
	management(s)
	s.mux.HandleFunc("GET /api/events", s.events)
	s.mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		if s.pool.Ping(r.Context()) != nil {
			http.Error(w, "database unavailable", 503)
			return
		}
		fmt.Fprint(w, "shining-ready")
	})
	s.mediaRoutes()
}
func (s *server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	if r.Method != "GET" && r.Method != "HEAD" {
		if raw := r.Header.Get("Origin"); raw != "" {
			u, e := url.Parse(raw)
			if e != nil || u.Host != r.Host {
				http.Error(w, "origin", 403)
				return
			}
		}
		if r.Header.Get("X-Shining") != "1" {
			http.Error(w, "missing client header", 403)
			return
		}
	}
	s.mux.ServeHTTP(w, r)
}
func main() {
	ctx := context.Background()
	local := os.Getenv("SHINING_MODE") == "local"
	if !local {
		log.Fatal("本地账号仅限 SHINING_MODE=local，正式环境需配置外部登录")
	}
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		log.Fatal("DATABASE_URL required")
	}
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()
	if err = migrate(ctx, pool, local); err != nil {
		log.Fatal(err)
	}
	if len(os.Args) > 1 && os.Args[1] == "migrate" {
		return
	}
	storage, err := newStorage(ctx)
	if err != nil {
		log.Fatal(err)
	}
	s := &server{pool: pool, mux: http.NewServeMux(), local: local, changed: make(chan struct{}), files: storage}
	s.routes()
	address := "127.0.0.1:" + env("SHINING_PORT", "8000")
	log.Println("Shining local API", address)
	log.Fatal((&http.Server{Addr: address, Handler: s, ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 90 * time.Second}).ListenAndServe())
}
