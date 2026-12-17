package main

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"testing"

	"connectrpc.com/connect"
	"google.golang.org/protobuf/types/known/structpb"
)

func TestWriteOrigin(t *testing.T) {
	s := server{mux: http.NewServeMux()}
	s.mux.HandleFunc("POST /api/test", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNoContent) })
	for _, tc := range []struct {
		origin, header string
		want           int
	}{
		{"http://localhost:5173", "1", 204},
		{"http://localhost:5173", "", 403},
		{"http://localhost:9999", "1", 403},
		{"http://localhost:5173.example.org", "1", 403},
		{"null", "1", 403},
	} {
		req := httptest.NewRequest("POST", "http://localhost:5173/api/test", nil)
		req.Header.Set("Origin", tc.origin)
		req.Header.Set("X-Shining", tc.header)
		w := httptest.NewRecorder()
		s.ServeHTTP(w, req)
		if w.Code != tc.want {
			t.Errorf("origin %q header %q got %d want %d", tc.origin, tc.header, w.Code, tc.want)
		}
	}
}
func TestSessionDigest(t *testing.T) {
	h := http.Header{}
	if session(h) != nil {
		t.Fatal("visitor has a token")
	}
	key := random()
	h.Set("Cookie", "other=unrelated; shining_session="+key)
	if !bytes.Equal(session(h), digest(key)) || bytes.Equal(session(h), []byte(key)) {
		t.Fatal("incorrect session hash")
	}
}
func TestUploadPath(t *testing.T) {
	c := &call{}
	if err := c.asset("/images/1.webp"); err != nil {
		t.Fatal(err)
	}
	for _, src := range []string{"/images/../../config.png", "file:///tmp/local.png", "/api/media/abc", "https://example.org/image.png"} {
		if connect.CodeOf(c.asset(src)) != connect.CodeInvalidArgument {
			t.Errorf("accepted %s", src)
		}
	}
}
func TestWebsiteFields(t *testing.T) {
	for _, value := range []any{false, 42.0, []any{"name"}, nil, map[string]any{"url": "image"}} {
		item, err := structpb.NewStruct(M{"heading": value})
		if err != nil {
			t.Fatal(err)
		}
		if validateFields(item) == nil {
			t.Errorf("accepted non-text heading %#v", value)
		}
	}
}
