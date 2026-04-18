FROM golang:1.22-alpine AS builder
WORKDIR /app
COPY shared/go.mod /app/shared/go.mod
COPY shared/ /app/shared/
COPY api-gateway/go.mod api-gateway/go.sum /app/api-gateway/
WORKDIR /app/api-gateway
COPY api-gateway/ .
RUN go mod tidy && CGO_ENABLED=0 go build -o /api-gateway .

FROM alpine:3.19
COPY --from=builder /api-gateway /api-gateway
EXPOSE 8080
CMD ["/api-gateway"]
