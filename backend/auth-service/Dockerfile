FROM golang:1.22-alpine AS builder
WORKDIR /app
COPY shared/go.mod /app/shared/go.mod
COPY shared/ /app/shared/
COPY auth-service/go.mod auth-service/go.sum /app/auth-service/
WORKDIR /app/auth-service
COPY auth-service/ .
RUN go mod tidy && CGO_ENABLED=0 go build -o /auth-service .

FROM alpine:3.19
COPY --from=builder /auth-service /auth-service
EXPOSE 8001
CMD ["/auth-service"]
