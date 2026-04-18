FROM golang:1.22-alpine AS builder
WORKDIR /app
COPY shared/go.mod /app/shared/go.mod
COPY shared/ /app/shared/
COPY board-service/go.mod board-service/go.sum /app/board-service/
WORKDIR /app/board-service
COPY board-service/ .
RUN go mod tidy && CGO_ENABLED=0 go build -o /board-service .

FROM alpine:3.19
COPY --from=builder /board-service /board-service
EXPOSE 8002
CMD ["/board-service"]
