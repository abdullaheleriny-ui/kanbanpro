FROM golang:1.22-alpine AS builder
WORKDIR /app
COPY shared/go.mod /app/shared/go.mod
COPY shared/ /app/shared/
COPY user-service/go.mod user-service/go.sum /app/user-service/
WORKDIR /app/user-service
COPY user-service/ .
RUN go mod tidy && CGO_ENABLED=0 go build -o /user-service .

FROM alpine:3.19
COPY --from=builder /user-service /user-service
EXPOSE 8003
CMD ["/user-service"]
