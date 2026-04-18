package db

import (
	"database/sql"
	"fmt"
	"log"
	"time"

	"github.com/kanban-app/backend/shared/config"
	_ "github.com/lib/pq"
)

func Connect(cfg *config.Config) *sql.DB {
	dsn := fmt.Sprintf("host=%s port=%s user=%s password=%s dbname=%s sslmode=disable",
		cfg.DBHost, cfg.DBPort, cfg.DBUser, cfg.DBPassword, cfg.DBName)

	db, err := sql.Open("postgres", dsn)
	if err != nil {
		log.Fatalf("Failed to open DB: %v", err)
	}

	db.SetMaxOpenConns(25)
	db.SetMaxIdleConns(5)
	db.SetConnMaxLifetime(5 * time.Minute)

	for i := 0; i < 30; i++ {
		if err = db.Ping(); err == nil {
			log.Println("Connected to PostgreSQL")
			return db
		}
		log.Printf("Waiting for DB... (%d/30)", i+1)
		time.Sleep(2 * time.Second)
	}
	log.Fatalf("Failed to connect to DB after 30 retries: %v", err)
	return nil
}
