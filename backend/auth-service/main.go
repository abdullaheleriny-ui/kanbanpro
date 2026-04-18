package main

import (
	"database/sql"
	"encoding/json"
	"log"
	"net/http"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/kanban-app/backend/shared/config"
	"github.com/kanban-app/backend/shared/db"
	"github.com/kanban-app/backend/shared/middleware"
	"golang.org/x/crypto/bcrypt"
)

var database *sql.DB
var jwtSecret string

type User struct {
	ID        string `json:"id"`
	Email     string `json:"email"`
	Name      string `json:"name"`
	Avatar    string `json:"avatar,omitempty"`
	Bio       string `json:"bio,omitempty"`
	CreatedAt string `json:"created_at"`
}

func main() {
	cfg := config.Load()
	cfg.Port = "8001"
	database = db.Connect(cfg)
	jwtSecret = cfg.JWTSecret

	mux := http.NewServeMux()
	mux.HandleFunc("POST /auth/register", handleRegister)
	mux.HandleFunc("POST /auth/login", handleLogin)
	mux.Handle("GET /auth/me", middleware.AuthMiddleware(jwtSecret)(http.HandlerFunc(handleMe)))

	addr := ":" + cfg.Port
	log.Printf("Auth service running on %s", addr)
	log.Fatal(http.ListenAndServe(addr, mux))
}

func generateToken(userID, email string) (string, error) {
	claims := jwt.MapClaims{
		"user_id": userID,
		"email":   email,
		"exp":     time.Now().Add(7 * 24 * time.Hour).Unix(),
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString([]byte(jwtSecret))
}

func handleRegister(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Name     string `json:"name"`
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		middleware.JSONResponse(w, http.StatusBadRequest, map[string]string{"error": "Invalid request body"})
		return
	}
	if body.Name == "" || body.Email == "" || body.Password == "" {
		middleware.JSONResponse(w, http.StatusBadRequest, map[string]string{"error": "All fields are required"})
		return
	}
	if len(body.Password) < 6 {
		middleware.JSONResponse(w, http.StatusBadRequest, map[string]string{"error": "Password must be at least 6 characters"})
		return
	}

	hashed, _ := bcrypt.GenerateFromPassword([]byte(body.Password), bcrypt.DefaultCost)
	id := uuid.New().String()

	_, err := database.Exec("INSERT INTO users (id, email, password, name) VALUES ($1, $2, $3, $4)", id, body.Email, string(hashed), body.Name)
	if err != nil {
		middleware.JSONResponse(w, http.StatusConflict, map[string]string{"error": "User already exists"})
		return
	}

	_, err = database.Exec(
		`INSERT INTO workspace_members (id, workspace_id, user_id, role, joined_at)
		 SELECT uuid_generate_v4(), wi.workspace_id, $1, wi.role, NOW()
		 FROM workspace_invitations wi
		 WHERE wi.email = $2 AND wi.status = 'pending'`, id, body.Email)
	if err == nil {
		database.Exec("UPDATE workspace_invitations SET status = 'accepted' WHERE email = $1", body.Email)
	}

	token, _ := generateToken(id, body.Email)
	middleware.JSONResponse(w, http.StatusCreated, map[string]interface{}{
		"user":  User{ID: id, Email: body.Email, Name: body.Name},
		"token": token,
	})
}

func handleLogin(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		middleware.JSONResponse(w, http.StatusBadRequest, map[string]string{"error": "Invalid request body"})
		return
	}

	var id, name, hashedPw, avatar, bio string
	var createdAt time.Time
	err := database.QueryRow("SELECT id, email, password, name, COALESCE(avatar,''), COALESCE(bio,''), created_at FROM users WHERE email=$1", body.Email).Scan(&id, &body.Email, &hashedPw, &name, &avatar, &bio, &createdAt)
	if err != nil {
		middleware.JSONResponse(w, http.StatusUnauthorized, map[string]string{"error": "Invalid credentials"})
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(hashedPw), []byte(body.Password)) != nil {
		middleware.JSONResponse(w, http.StatusUnauthorized, map[string]string{"error": "Invalid credentials"})
		return
	}

	token, _ := generateToken(id, body.Email)
	middleware.JSONResponse(w, http.StatusOK, map[string]interface{}{
		"user":  User{ID: id, Email: body.Email, Name: name, Avatar: avatar, Bio: bio, CreatedAt: createdAt.Format(time.RFC3339)},
		"token": token,
	})
}

func handleMe(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	var u User
	err := database.QueryRow("SELECT id, email, name, COALESCE(avatar,''), COALESCE(bio,''), created_at FROM users WHERE id=$1", userID).Scan(&u.ID, &u.Email, &u.Name, &u.Avatar, &u.Bio, &u.CreatedAt)
	if err != nil {
		middleware.JSONResponse(w, http.StatusNotFound, map[string]string{"error": "User not found"})
		return
	}
	middleware.JSONResponse(w, http.StatusOK, u)
}
