package main

import (
	"database/sql"
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"strings"

	"github.com/kanban-app/backend/shared/config"
	"github.com/kanban-app/backend/shared/db"
	"github.com/kanban-app/backend/shared/middleware"
	_ "github.com/lib/pq"
)

var (
	database  *sql.DB
	jwtSecret string
)

func main() {
	cfg := config.Load()
	jwtSecret = cfg.JWTSecret

	database = db.Connect(cfg)
	defer database.Close()

	mux := http.NewServeMux()

	mux.HandleFunc("/users", withAuth(listUsers))
	mux.HandleFunc("/users/", withAuth(usersByIDHandler))
	mux.HandleFunc("/notifications", withAuth(notificationsHandler))
	mux.HandleFunc("/boards/", withAuth(boardDashboardHandler))

	log.Println("User Service running on :" + cfg.Port)
	log.Fatal(http.ListenAndServe(":"+cfg.Port, corsMiddleware(mux)))
}

func corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusOK)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func getUserID(r *http.Request) string {
	return middleware.GetUserID(r)
}

func withAuth(next http.HandlerFunc) http.HandlerFunc {
	handler := middleware.AuthMiddleware(jwtSecret)(next)
	return func(w http.ResponseWriter, r *http.Request) {
		handler.ServeHTTP(w, r)
	}
}

func usersByIDHandler(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		getUser(w, r)
	case http.MethodPatch:
		updateUser(w, r)
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

func notificationsHandler(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		getNotifications(w, r)
	case http.MethodPost:
		createNotification(w, r)
	case http.MethodPatch:
		markNotificationsRead(w, r)
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

func boardDashboardHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodGet {
		getBoardDashboard(w, r)
	} else {
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

func listUsers(w http.ResponseWriter, r *http.Request) {
	rows, err := database.Query("SELECT id, name, email, avatar FROM users ORDER BY name")
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to query users")
		return
	}
	defer rows.Close()

	var users []json.RawMessage
	for rows.Next() {
		var id, name, email string
		var avatar sql.NullString
		if err := rows.Scan(&id, &name, &email, &avatar); err != nil {
			writeError(w, http.StatusInternalServerError, "Failed to scan user")
			return
		}
		user := map[string]interface{}{
			"id":    id,
			"name":  name,
			"email": email,
		}
		if avatar.Valid {
			user["avatar"] = avatar.String
		} else {
			user["avatar"] = nil
		}
		data, _ := json.Marshal(user)
		users = append(users, data)
	}

	writeJSON(w, http.StatusOK, users)
}

func getUser(w http.ResponseWriter, r *http.Request) {
	id := extractPathVar(r.URL.Path, "/users/")
	if id == "" {
		writeError(w, http.StatusBadRequest, "User ID required")
		return
	}

	var user struct {
		ID        string  `json:"id"`
		Name      string  `json:"name"`
		Email     string  `json:"email"`
		Avatar    *string `json:"avatar"`
		Bio       *string `json:"bio"`
		CreatedAt string  `json:"createdAt"`
	}

	var avatarNull, bioNull sql.NullString
	err := database.QueryRow(
		"SELECT id, name, email, avatar, bio, created_at FROM users WHERE id = $1", id,
	).Scan(&user.ID, &user.Name, &user.Email, &avatarNull, &bioNull, &user.CreatedAt)
	if avatarNull.Valid {
		user.Avatar = &avatarNull.String
	}
	if bioNull.Valid {
		user.Bio = &bioNull.String
	}
	if err == sql.ErrNoRows {
		writeError(w, http.StatusNotFound, "User not found")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to query user")
		return
	}

	writeJSON(w, http.StatusOK, user)
}

func updateUser(w http.ResponseWriter, r *http.Request) {
	id := extractPathVar(r.URL.Path, "/users/")
	if id == "" {
		writeError(w, http.StatusBadRequest, "User ID required")
		return
	}

	var body struct {
		Name   *string `json:"name"`
		Avatar *string `json:"avatar"`
		Bio    *string `json:"bio"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	setClauses := make([]string, 0)
	args := make([]interface{}, 0)
	argIdx := 1

	if body.Name != nil {
		setClauses = append(setClauses, "name = $"+strconv.Itoa(argIdx))
		args = append(args, *body.Name)
		argIdx++
	}
	if body.Avatar != nil {
		setClauses = append(setClauses, "avatar = $"+strconv.Itoa(argIdx))
		args = append(args, *body.Avatar)
		argIdx++
	}
	if body.Bio != nil {
		setClauses = append(setClauses, "bio = $"+strconv.Itoa(argIdx))
		args = append(args, *body.Bio)
		argIdx++
	}

	if len(setClauses) == 0 {
		writeError(w, http.StatusBadRequest, "No fields to update")
		return
	}

	args = append(args, id)
	query := "UPDATE users SET " + strings.Join(setClauses, ", ") + " WHERE id = $" + strconv.Itoa(argIdx) + " RETURNING id, name, email, avatar, bio, created_at"

	var user struct {
		ID        string  `json:"id"`
		Name      string  `json:"name"`
		Email     string  `json:"email"`
		Avatar    *string `json:"avatar"`
		Bio       *string `json:"bio"`
		CreatedAt string  `json:"createdAt"`
	}

	var avatarNull, bioNull sql.NullString
	err := database.QueryRow(query, args...).Scan(&user.ID, &user.Name, &user.Email, &avatarNull, &bioNull, &user.CreatedAt)
	if avatarNull.Valid {
		user.Avatar = &avatarNull.String
	}
	if bioNull.Valid {
		user.Bio = &bioNull.String
	}
	if err == sql.ErrNoRows {
		writeError(w, http.StatusNotFound, "User not found")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to update user")
		return
	}

	writeJSON(w, http.StatusOK, user)
}

func getNotifications(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	if userID == "" {
		writeError(w, http.StatusUnauthorized, "User ID not found in context")
		return
	}

	rows, err := database.Query(
		"SELECT id, user_id, type, message, board_id, card_id, is_read, created_at FROM notifications WHERE user_id = $1 ORDER BY created_at DESC",
		userID,
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to query notifications")
		return
	}
	defer rows.Close()

	var notifications []map[string]interface{}
	for rows.Next() {
		var id, userID, nType, message, createdAt string
		var boardID, cardID sql.NullString
		var isRead bool
		if err := rows.Scan(&id, &userID, &nType, &message, &boardID, &cardID, &isRead, &createdAt); err != nil {
			writeError(w, http.StatusInternalServerError, "Failed to scan notification")
			return
		}
		n := map[string]interface{}{
			"id":        id,
			"userId":    userID,
			"type":      nType,
			"message":   message,
			"isRead":    isRead,
			"createdAt": createdAt,
		}
		if boardID.Valid {
			n["boardId"] = boardID.String
		}
		if cardID.Valid {
			n["cardId"] = cardID.String
		}
		notifications = append(notifications, n)
	}

	if notifications == nil {
		notifications = []map[string]interface{}{}
	}

	writeJSON(w, http.StatusOK, notifications)
}

func createNotification(w http.ResponseWriter, r *http.Request) {
	var body struct {
		UserID  string  `json:"userId"`
		Type    string  `json:"type"`
		Message string  `json:"message"`
		BoardID *string `json:"boardId"`
		CardID  *string `json:"cardId"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid request body")
		return
	}
	if body.UserID == "" || body.Type == "" || body.Message == "" {
		writeError(w, http.StatusBadRequest, "userId, type, and message are required")
		return
	}

	var id string
	err := database.QueryRow(
		"INSERT INTO notifications (user_id, type, message, board_id, card_id, is_read) VALUES ($1, $2, $3, $4, $5, false) RETURNING id",
		body.UserID, body.Type, body.Message, body.BoardID, body.CardID,
	).Scan(&id)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to create notification")
		return
	}

	writeJSON(w, http.StatusCreated, map[string]string{"id": id})
}

func markNotificationsRead(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	if userID == "" {
		writeError(w, http.StatusUnauthorized, "User ID not found in context")
		return
	}

	var body struct {
		NotificationID string `json:"notificationId"`
		All            bool   `json:"all"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	var err error
	if body.All {
		_, err = database.Exec("UPDATE notifications SET is_read = true WHERE user_id = $1 AND is_read = false", userID)
	} else if body.NotificationID != "" {
		_, err = database.Exec("UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2", body.NotificationID, userID)
	} else {
		writeError(w, http.StatusBadRequest, "notificationId or all is required")
		return
	}

	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to update notification")
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"message": "Notifications marked as read"})
}

func getBoardDashboard(w http.ResponseWriter, r *http.Request) {
	boardID := extractPathVar(r.URL.Path, "/boards/")
	boardID = strings.TrimSuffix(boardID, "/dashboard")
	if boardID == "" {
		writeError(w, http.StatusBadRequest, "Board ID required")
		return
	}

	completionData, err := getCompletionChartData(boardID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to get completion chart data")
		return
	}

	cardsByList, err := getCardsByList(boardID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to get cards by list")
		return
	}

	cardsByMember, err := getCardsByMember(boardID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to get cards by member")
		return
	}

	recentActivity, err := getRecentActivity(boardID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Failed to get recent activity")
		return
	}

	writeJSON(w, http.StatusOK, map[string]interface{}{
		"completionChartData": completionData,
		"cardsByList":         cardsByList,
		"cardsByMember":       cardsByMember,
		"recentActivity":      recentActivity,
	})
}

func getCompletionChartData(boardID string) ([]map[string]interface{}, error) {
	rows, err := database.Query(`
		SELECT COUNT(*) as total,
			SUM(CASE WHEN l.title ILIKE '%done%' THEN 1 ELSE 0 END) as completed
		FROM cards c
		JOIN lists l ON c.list_id = l.id
		WHERE l.board_id = $1 AND c.is_archived = false
	`, boardID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var data []map[string]interface{}
	if rows.Next() {
		var total, completed int
		if err := rows.Scan(&total, &completed); err != nil {
			return nil, err
		}
		data = append(data, map[string]interface{}{
			"totalCards":     total,
			"completedCards": completed,
		})
	}
	if data == nil {
		data = []map[string]interface{}{}
	}
	return data, nil
}

func getCardsByList(boardID string) ([]map[string]interface{}, error) {
	rows, err := database.Query(`
		SELECT l.name, COUNT(c.id) as card_count
		FROM lists l LEFT JOIN cards c ON c.list_id = l.id
		WHERE l.board_id = $1
		GROUP BY l.id, l.name ORDER BY l.position
	`, boardID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var data []map[string]interface{}
	for rows.Next() {
		var name string
		var count int
		if err := rows.Scan(&name, &count); err != nil {
			return nil, err
		}
		data = append(data, map[string]interface{}{
			"list":  name,
			"count": count,
		})
	}
	if data == nil {
		data = []map[string]interface{}{}
	}
	return data, nil
}

func getCardsByMember(boardID string) ([]map[string]interface{}, error) {
	rows, err := database.Query(`
		SELECT u.id, u.name, u.email, COUNT(ca.card_id) as card_count
		FROM users u
		JOIN card_assignments ca ON ca.user_id = u.id
		JOIN cards c ON c.id = ca.card_id
		JOIN lists l ON c.list_id = l.id
		WHERE l.board_id = $1
		GROUP BY u.id, u.name, u.email
		ORDER BY card_count DESC
	`, boardID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var data []map[string]interface{}
	for rows.Next() {
		var id, name, email string
		var count int
		if err := rows.Scan(&id, &name, &email, &count); err != nil {
			return nil, err
		}
		data = append(data, map[string]interface{}{
			"member":      name,
			"memberId":    id,
			"memberEmail": email,
			"count":       count,
		})
	}
	if data == nil {
		data = []map[string]interface{}{}
	}
	return data, nil
}

func getRecentActivity(boardID string) ([]map[string]interface{}, error) {
	rows, err := database.Query(`
		SELECT a.action, a.details, a.created_at, u.name as actor_name
		FROM activities a
		JOIN users u ON u.id = a.user_id
		WHERE a.board_id = $1
		ORDER BY a.created_at DESC LIMIT 20
	`, boardID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var data []map[string]interface{}
	for rows.Next() {
		var action, details, createdAt, actorName string
		if err := rows.Scan(&action, &details, &createdAt, &actorName); err != nil {
			return nil, err
		}
		data = append(data, map[string]interface{}{
			"action":    action,
			"details":   details,
			"createdAt": createdAt,
			"actor":     actorName,
		})
	}
	if data == nil {
		data = []map[string]interface{}{}
	}
	return data, nil
}

func extractPathVar(path, prefix string) string {
	idx := strings.Index(path, prefix)
	if idx == -1 {
		return ""
	}
	remaining := path[idx+len(prefix):]
	if slashIdx := strings.Index(remaining, "/"); slashIdx != -1 {
		return remaining[:slashIdx]
	}
	return remaining
}

func writeJSON(w http.ResponseWriter, status int, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}
