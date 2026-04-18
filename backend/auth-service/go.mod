module github.com/kanban-app/backend/auth-service

go 1.22.2

require (
	github.com/golang-jwt/jwt/v5 v5.2.1
	github.com/google/uuid v1.6.0
	github.com/kanban-app/backend/shared v0.0.0
	golang.org/x/crypto v0.17.0
)

require github.com/lib/pq v1.10.9 // indirect

replace github.com/kanban-app/backend/shared => ../shared
