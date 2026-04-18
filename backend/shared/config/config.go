package config

import "os"

type Config struct {
	DBHost     string
	DBPort     string
	DBUser     string
	DBPassword string
	DBName     string
	JWTSecret  string
	Port       string
}

func Load() *Config {
	get := func(key, fallback string) string {
		if v := os.Getenv(key); v != "" {
			return v
		}
		return fallback
	}
	return &Config{
		DBHost:     get("DB_HOST", "localhost"),
		DBPort:     get("DB_PORT", "5432"),
		DBUser:     get("DB_USER", "kanban"),
		DBPassword: get("DB_PASSWORD", "kanban_secret_2024"),
		DBName:     get("DB_NAME", "kanban"),
		JWTSecret:  get("JWT_SECRET", "super-secret-jwt-key-change-in-production"),
		Port:       get("SERVICE_PORT", "8001"),
	}
}
