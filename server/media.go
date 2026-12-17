package main

import (
	"context"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	a "shining.local/server/api"
	"strconv"
	"strings"
	"sync"
	"time"
)

type storage struct {
	dir, bucket string
	client      *minio.Client
	writes      [32]sync.Mutex
}

func newStorage(ctx context.Context) (*storage, error) {
	s := &storage{dir: env("MEDIA_ROOT", "./media"), bucket: env("S3_BUCKET", "shining-dev")}
	if err := os.MkdirAll(s.dir, 0700); err != nil {
		return nil, err
	}
	if endpoint := os.Getenv("S3_ENDPOINT"); endpoint != "" {
		m, err := minio.New(endpoint, &minio.Options{Creds: credentials.NewStaticV4(os.Getenv("S3_ACCESS_KEY"), os.Getenv("S3_SECRET_KEY"), ""), Secure: os.Getenv("S3_TLS") == "true"})
		if err != nil {
			return nil, err
		}
		ok, err := m.BucketExists(ctx, s.bucket)
		if err != nil {
			return nil, err
		}
		if !ok {
			if err = m.MakeBucket(ctx, s.bucket, minio.MakeBucketOptions{}); err != nil {
				return nil, err
			}
		}
		s.client = m
	}
	return s, nil
}

var keyRE = regexp.MustCompile("^[0-9a-f]{64}$")
var staticRE = regexp.MustCompile(`^/images/[a-zA-Z0-9_-]+\.(png|webp|jpg)$`)

const prefix = "/api/media/"

func (c *call) asset(src string) error {
	if src == "" || staticRE.MatchString(src) {
		return nil
	}
	key, ok := strings.CutPrefix(src, prefix)
	if !ok || !keyRE.MatchString(key) {
		return invalid("媒体地址无效")
	}
	var allowed bool
	if e := c.row("SELECT EXISTS(SELECT FROM assets WHERE key=$1 AND owner=$2) OR EXISTS(SELECT FROM website WHERE strpos(site::text||activities::text,$3)>0) OR EXISTS(SELECT FROM departments WHERE strpos(data::text,$3)>0)", key, c.user, src).Scan(&allowed); e != nil {
		return e
	}
	if !allowed {
		return denied()
	}
	return nil
}
func (c *call) media(items []*a.Media, max int) error {
	if len(items) > max {
		return invalid("超出素材数量限制")
	}
	for _, m := range items {
		if m.Src == "" {
			return invalid("素材为空")
		}
		if e := c.asset(m.Src); e != nil {
			return e
		}
	}
	return nil
}
func (s *server) mediaRoutes() {
	s.mux.HandleFunc("GET /api/media/{key}", s.download)
	s.mux.HandleFunc("PUT /api/uploads/{key}", s.upload)
}
func (s *server) actor(r *http.Request) (int32, bool) {
	var id int32
	var admin bool
	_ = s.pool.QueryRow(r.Context(), "SELECT owner, role IN ('管理员','超级管理员') FROM sessions JOIN users ON id=owner WHERE token_hash=$1 AND expires>now() AND (ban_until IS NULL OR ban_until<now())", session(r.Header)).Scan(&id, &admin)
	return id, admin
}
func (s *server) download(w http.ResponseWriter, r *http.Request) {
	key := r.PathValue("key")
	if !keyRE.MatchString(key) {
		http.NotFound(w, r)
		return
	}
	id, admin := s.actor(r)
	var mime string
	e := s.pool.QueryRow(r.Context(), `SELECT mime FROM assets WHERE key=$1 AND (
 owner=$2 OR EXISTS(SELECT FROM users WHERE avatar=$3)
 OR EXISTS(SELECT FROM posts WHERE NOT removed AND (content->>'cover'=$3 OR content->'media' @> jsonb_build_array(jsonb_build_object('src',$3::text))))
 OR EXISTS(SELECT FROM comments x JOIN posts p ON x.post=p.id WHERE NOT x.removed AND NOT p.removed AND strpos(x.media::text,$3)>0)
 OR EXISTS(SELECT FROM website WHERE strpos(site::text||activities::text,$3)>0)
 OR EXISTS(SELECT FROM departments WHERE strpos(data::text,$3)>0)
 OR EXISTS(SELECT FROM messages WHERE (sender=$2 OR recipient=$2) AND strpos(media::text,$3)>0)
 OR ($4 AND (EXISTS(SELECT FROM reports WHERE strpos(evidence::text,$3)>0) OR EXISTS(SELECT FROM applications WHERE strpos(evidence::text,$3)>0))))`, key, id, prefix+key, admin).Scan(&mime)
	if e != nil {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", mime)
	if s.files.client != nil {
		obj, err := s.files.client.GetObject(r.Context(), s.files.bucket, key, minio.GetObjectOptions{})
		if err != nil {
			http.NotFound(w, r)
			return
		}
		defer obj.Close()
		http.ServeContent(w, r, key, time.Time{}, obj)
	} else {
		http.ServeFile(w, r, filepath.Join(s.files.dir, key))
	}
}
func (s *server) upload(w http.ResponseWriter, r *http.Request) {
	id, _ := s.actor(r)
	if id == 0 {
		http.Error(w, "请先登录", 401)
		return
	}
	token := r.PathValue("key")
	offset, e := strconv.ParseInt(r.URL.Query().Get("offset"), 10, 64)
	total, err := strconv.ParseInt(r.URL.Query().Get("size"), 10, 64)
	if !keyRE.MatchString(token) || e != nil || err != nil || offset < 0 || total <= 0 || total > 2<<30 || r.ContentLength <= 0 || r.ContentLength > 4<<20 || offset+r.ContentLength > total {
		http.Error(w, "无效分片", 400)
		return
	}
	hash := digest(fmt.Sprint(id) + ":" + token)
	key := hex.EncodeToString(hash)
	done := func() {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(M{"src": prefix + key, "offset": total})
	}
	lock := &s.files.writes[int(hash[0])%len(s.files.writes)]
	lock.Lock()
	defer lock.Unlock()
	var complete bool
	if err = s.pool.QueryRow(r.Context(), "SELECT EXISTS(SELECT FROM assets WHERE key=$1 AND owner=$2)", key, id).Scan(&complete); err != nil {
		http.Error(w, "数据库不可用", 500)
		return
	}
	if complete {
		done()
		return
	}
	part := filepath.Join(s.files.dir, key+".part")
	f, err := os.OpenFile(part, os.O_CREATE|os.O_RDWR, 0600)
	if err != nil {
		http.Error(w, "存储不可用", 500)
		return
	}
	defer f.Close()
	size, err := f.Seek(0, io.SeekEnd)
	if err != nil {
		http.Error(w, "读取失败", 500)
		return
	}
	if size == offset {
		n, err := io.CopyN(f, r.Body, r.ContentLength)
		if err != nil {
			f.Truncate(size)
			http.Error(w, "分片中断", 400)
			return
		}
		size += n
	}
	if size != total {
		json.NewEncoder(w).Encode(M{"offset": size})
		return
	}
	var header [512]byte
	n, _ := f.ReadAt(header[:], 0)
	f.Close()
	mime := http.DetectContentType(header[:n])
	video := mime == "video/mp4" || mime == "video/webm" || n >= 12 && string(header[4:8]) == "ftyp" && strings.HasPrefix(r.Header.Get("Content-Type"), "video/")
	if !video && (total > 100<<20 || (mime != "image/jpeg" && mime != "image/png" && mime != "image/webp")) {
		os.Remove(part)
		http.Error(w, "图片格式或大小不支持", 415)
		return
	}
	src := part
	if video {
		src = part + ".mp4"
		ctx, cancel := context.WithTimeout(r.Context(), 30*time.Minute)
		defer cancel()
		cmd := exec.CommandContext(ctx, env("FFMPEG_PATH", "ffmpeg"), "-nostdin", "-loglevel", "error", "-protocol_whitelist", "file", "-f", videoFormat(mime), "-i", part, "-map", "0:v:0", "-map", "0:a?", "-c:v", "libx264", "-threads", "2", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart", "-y", src)
		if err := cmd.Run(); err != nil {
			os.Remove(src)
			os.Remove(part)
			http.Error(w, "视频转码失败", 415)
			return
		}
		mime = "video/mp4"
		defer os.Remove(src)
	}
	if err = s.files.put(r.Context(), src, key, mime); err != nil {
		http.Error(w, "保存失败", 500)
		return
	}
	_, err = s.pool.Exec(r.Context(), "INSERT INTO assets VALUES($1,$2,$3,$4,now())", key, id, mime, total)
	if err != nil {
		http.Error(w, "媒体登记失败", 500)
		return
	}
	os.Remove(part)
	done()
}
func videoFormat(mime string) string {
	if mime == "video/webm" {
		return "matroska"
	}
	return "mov"
}
func (s *storage) put(ctx context.Context, src, key, mime string) error {
	if s.client != nil {
		_, err := s.client.FPutObject(ctx, s.bucket, key, src, minio.PutObjectOptions{ContentType: mime})
		return err
	}
	return os.Rename(src, filepath.Join(s.dir, key))
}
