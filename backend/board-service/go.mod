module github.com/kanban-app/backend/board-service

go 1.22.2

require (
	github.com/google/uuid v1.6.0
	github.com/kanban-app/backend/shared v0.0.0
	github.com/lib/pq v1.10.9
)

require github.com/golang-jwt/jwt/v5 v5.3.1 // indirect

replace github.com/kanban-app/backend/shared => ../shared
