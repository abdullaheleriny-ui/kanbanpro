package main

import (
	"log"
	"net/http"
	"net/http/httputil"
	"net/url"
	"strings"
)

func main() {
	routes := []struct {
		prefix string
		target string
	}{
		{"/auth/", "http://auth-service:8001"},
		{"/boards/", "http://board-service:8002"},
		{"/portal/", "http://board-service:8002"},
		{"/workspaces/", "http://board-service:8002"},
		{"/cards/", "http://board-service:8002"},
		{"/users/", "http://user-service:8003"},
		{"/notifications/", "http://user-service:8003"},
	}

	mux := http.NewServeMux()

	for _, route := range routes {
		target, _ := url.Parse(route.target)
		proxy := httputil.NewSingleHostReverseProxy(target)
		originalDirector := proxy.Director
		proxy.Director = func(req *http.Request) {
			req.URL.Scheme = target.Scheme
			req.URL.Host = target.Host
			req.Header.Set("X-Forwarded-Host", req.Host)
			req.Header.Set("X-Forwarded-Proto", "http")
			if req.Header.Get("X-Forwarded-For") == "" {
				req.Header.Set("X-Forwarded-For", req.RemoteAddr)
			}
			originalDirector(req)
		}
		mux.Handle(route.prefix, proxy)
		exactPath := strings.TrimRight(route.prefix, "/")
		if exactPath != "" && exactPath != route.prefix {
			mux.Handle(exactPath, proxy)
		}
	}

	log.Println("API Gateway running on :8080")
	log.Fatal(http.ListenAndServe(":8080", corsMiddleware(mux)))
}

func corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusOK)
			return
		}
		next.ServeHTTP(w, r)
	})
}
