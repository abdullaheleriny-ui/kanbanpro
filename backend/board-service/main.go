package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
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

	mux.HandleFunc("GET /boards", withAuth(boardsRoute))
	mux.HandleFunc("POST /boards", withAuth(boardsRoute))
	mux.HandleFunc("GET /boards/{boardID}", withAuth(boardRoute))
	mux.HandleFunc("PATCH /boards/{boardID}", withAuth(boardRoute))
	mux.HandleFunc("DELETE /boards/{boardID}", withAuth(boardRoute))

	mux.HandleFunc("GET /boards/{boardID}/lists", withAuth(boardListsRoute))
	mux.HandleFunc("POST /boards/{boardID}/lists", withAuth(boardListCreateRoute))
	mux.HandleFunc("POST /boards/{boardID}/lists/reorder", withAuth(boardListReorderRoute))
	mux.HandleFunc("DELETE /boards/{boardID}/lists/{listID}", withAuth(boardListDeleteRoute))

	mux.HandleFunc("GET /boards/{boardID}/cards", withAuth(boardCardsRoute))
	mux.HandleFunc("POST /boards/{boardID}/lists/{listID}/cards", withAuth(boardCardCreateRoute))
	mux.HandleFunc("PATCH /boards/{boardID}/cards/{cardID}", withAuth(boardCardRoute))
	mux.HandleFunc("DELETE /boards/{boardID}/cards/{cardID}", withAuth(boardCardRoute))

	mux.HandleFunc("GET /boards/{boardID}/cards/{cardID}/checklists", withAuth(cardChecklistsRoute))
	mux.HandleFunc("POST /boards/{boardID}/cards/{cardID}/checklists", withAuth(cardChecklistCreateRoute))
	mux.HandleFunc("PATCH /boards/{boardID}/cards/{cardID}/checklists/{checklistID}/items", withAuth(cardChecklistItemsToggleRoute))
	mux.HandleFunc("POST /boards/{boardID}/cards/{cardID}/checklists/{checklistID}/items", withAuth(cardChecklistItemCreateRoute))
	mux.HandleFunc("DELETE /boards/{boardID}/cards/{cardID}/checklists/{checklistID}/items/{itemID}", withAuth(cardChecklistItemDeleteRoute))

	mux.HandleFunc("GET /boards/{boardID}/cards/{cardID}/comments", withAuth(cardCommentsRoute))
	mux.HandleFunc("POST /boards/{boardID}/cards/{cardID}/comments", withAuth(cardCommentCreateRoute))

	mux.HandleFunc("POST /boards/{boardID}/cards/{cardID}/assignments", withAuth(cardAssignmentCreateRoute))
	mux.HandleFunc("DELETE /boards/{boardID}/cards/{cardID}/assignments/{userID}", withAuth(cardAssignmentDeleteRoute))

	mux.HandleFunc("GET /boards/{boardID}/cards/{cardID}/attachments", withAuth(cardAttachmentsRoute))
	mux.HandleFunc("POST /boards/{boardID}/cards/{cardID}/attachments", withAuth(cardAttachmentCreateRoute))
	mux.HandleFunc("DELETE /boards/{boardID}/cards/{cardID}/attachments/{attachID}", withAuth(cardAttachmentDeleteRoute))

	mux.HandleFunc("POST /boards/{boardID}/cards/{cardID}/labels", withAuth(cardLabelAddRoute))
	mux.HandleFunc("DELETE /boards/{boardID}/cards/{cardID}/labels/{labelID}", withAuth(cardLabelRemoveRoute))

	mux.HandleFunc("PUT /boards/{boardID}/cards/{cardID}/custom-fields", withAuth(cardCustomFieldsRoute))

	mux.HandleFunc("GET /boards/{boardID}/labels", withAuth(boardLabelsRoute))
	mux.HandleFunc("POST /boards/{boardID}/labels", withAuth(boardLabelCreateRoute))
	mux.HandleFunc("DELETE /boards/{boardID}/labels/{labelID}", withAuth(boardLabelDeleteRoute))

	mux.HandleFunc("GET /boards/{boardID}/members", withAuth(boardMembersRoute))
	mux.HandleFunc("POST /boards/{boardID}/members", withAuth(boardMemberCreateRoute))
	mux.HandleFunc("DELETE /boards/{boardID}/members/{memberID}", withAuth(boardMemberDeleteRoute))

	mux.HandleFunc("GET /boards/{boardID}/dependencies", withAuth(boardDependenciesRoute))
	mux.HandleFunc("POST /boards/{boardID}/dependencies", withAuth(boardDependencyCreateRoute))
	mux.HandleFunc("DELETE /boards/{boardID}/dependencies/{depID}", withAuth(boardDependencyDeleteRoute))

	mux.HandleFunc("GET /boards/{boardID}/custom-fields", withAuth(boardCustomFieldsRoute))
	mux.HandleFunc("POST /boards/{boardID}/custom-fields", withAuth(boardCustomFieldCreateRoute))

	mux.HandleFunc("GET /boards/{boardID}/documents", withAuth(boardDocumentsRoute))
	mux.HandleFunc("POST /boards/{boardID}/documents", withAuth(boardDocumentCreateRoute))
	mux.HandleFunc("PATCH /boards/{boardID}/documents/{docID}", withAuth(boardDocumentRoute))
	mux.HandleFunc("DELETE /boards/{boardID}/documents/{docID}", withAuth(boardDocumentRoute))

	mux.HandleFunc("GET /boards/{boardID}/sprints", withAuth(boardSprintsRoute))
	mux.HandleFunc("POST /boards/{boardID}/sprints", withAuth(boardSprintCreateRoute))
	mux.HandleFunc("PATCH /boards/{boardID}/sprints/{sprintID}", withAuth(boardSprintRoute))
	mux.HandleFunc("DELETE /boards/{boardID}/sprints/{sprintID}", withAuth(boardSprintRoute))
	mux.HandleFunc("POST /boards/{boardID}/sprints/{sprintID}/cards", withAuth(boardSprintCardAddRoute))
	mux.HandleFunc("DELETE /boards/{boardID}/sprints/{sprintID}/cards/{cardID}", withAuth(boardSprintCardDeleteRoute))

	mux.HandleFunc("GET /boards/{boardID}/automations", withAuth(boardAutomationsRoute))
	mux.HandleFunc("POST /boards/{boardID}/automations", withAuth(boardAutomationCreateRoute))
	mux.HandleFunc("PATCH /boards/{boardID}/automations/{autoID}", withAuth(boardAutomationRoute))
	mux.HandleFunc("DELETE /boards/{boardID}/automations/{autoID}", withAuth(boardAutomationRoute))
	mux.HandleFunc("POST /boards/{boardID}/automations/{autoID}/run", withAuth(boardAutomationRunRoute))

	mux.HandleFunc("GET /boards/{boardID}/webhooks", withAuth(boardWebhooksRoute))
	mux.HandleFunc("POST /boards/{boardID}/webhooks", withAuth(boardWebhookCreateRoute))
	mux.HandleFunc("DELETE /boards/{boardID}/webhooks/{webhookID}", withAuth(boardWebhookDeleteRoute))

	mux.HandleFunc("GET /boards/{boardID}/stats", withAuth(boardStatsRoute))
	mux.HandleFunc("GET /boards/{boardID}/activities", withAuth(boardActivitiesRoute))
	mux.HandleFunc("GET /boards/{boardID}/workload", withAuth(boardWorkloadRoute))
	mux.HandleFunc("GET /boards/{boardID}/timeline", withAuth(boardTimelineRoute))

	mux.HandleFunc("POST /workspaces/join", withAuth(workspaceJoinByTokenRoute))

	mux.HandleFunc("POST /boards/{boardID}/cards/{cardID}/feedback", withAuth(cardFeedbackRoute))
	mux.HandleFunc("PATCH /boards/{boardID}/cards/{cardID}/uat-status", withAuth(cardUatStatusRoute))
	mux.HandleFunc("GET /portal/boards", withAuth(portalBoardsRoute))

	mux.HandleFunc("GET /workspaces", withAuth(workspacesRoute))
	mux.HandleFunc("POST /workspaces", withAuth(workspacesRoute))
	mux.HandleFunc("GET /workspaces/{workspaceID}", withAuth(workspaceRoute))
	mux.HandleFunc("PATCH /workspaces/{workspaceID}", withAuth(workspaceRoute))
	mux.HandleFunc("DELETE /workspaces/{workspaceID}", withAuth(workspaceRoute))
	mux.HandleFunc("GET /workspaces/{workspaceID}/members", withAuth(workspaceMembersRoute))
	mux.HandleFunc("POST /workspaces/{workspaceID}/members", withAuth(workspaceMemberAddRoute))
	mux.HandleFunc("DELETE /workspaces/{workspaceID}/members/{memberID}", withAuth(workspaceMemberRemoveRoute))
	mux.HandleFunc("PATCH /workspaces/{workspaceID}/members/{memberID}", withAuth(workspaceMemberUpdateRoleRoute))
	mux.HandleFunc("GET /workspaces/{workspaceID}/invite-link", withAuth(workspaceInviteLinkGetRoute))
	mux.HandleFunc("POST /workspaces/{workspaceID}/invite-link", withAuth(workspaceInviteLinkRoute))
	mux.HandleFunc("GET /workspaces/{workspaceID}/invitations", withAuth(workspaceInvitationsRoute))
	mux.HandleFunc("POST /workspaces/{workspaceID}/join", withAuth(workspaceJoinRoute))
	mux.HandleFunc("GET /workspaces/{workspaceID}/boards", withAuth(workspaceBoardsRoute))
	mux.HandleFunc("POST /workspaces/{workspaceID}/boards", withAuth(workspaceBoardCreateRoute))

	log.Println("Board service running on :8002")
	log.Fatal(http.ListenAndServe(":8002", corsMiddleware(mux)))
}

func withAuth(next http.HandlerFunc) http.HandlerFunc {
	handler := middleware.AuthMiddleware(jwtSecret)(next)
	return func(w http.ResponseWriter, r *http.Request) {
		handler.ServeHTTP(w, r)
	}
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

func checkBoardAccess(boardID, userID string) bool {
	var exists int
	err := database.QueryRow("SELECT COUNT(*) FROM boards WHERE id = $1", boardID).Scan(&exists)
	if err != nil || exists == 0 {
		return false
	}
	var count int
	err = database.QueryRow(
		"SELECT COUNT(*) FROM board_members WHERE board_id = $1 AND user_id = $2",
		boardID, userID,
	).Scan(&count)
	if err != nil {
		return false
	}
	return count > 0
}

func getBoardMemberRole(boardID, userID string) string {
	var role string
	err := database.QueryRow(
		"SELECT role FROM board_members WHERE board_id = $1 AND user_id = $2",
		boardID, userID).Scan(&role)
	if err != nil {
		return ""
	}
	return role
}

func isClientRole(boardID, userID string) bool {
	return getBoardMemberRole(boardID, userID) == "client"
}

func canEditBoard(boardID, userID string) bool {
	role := getBoardMemberRole(boardID, userID)
	return role == "admin" || role == "member"
}

func boardExists(boardID string) bool {
	var count int
	err := database.QueryRow("SELECT COUNT(*) FROM boards WHERE id = $1", boardID).Scan(&count)
	return err == nil && count > 0
}

func checkWorkspaceAccess(workspaceID, userID string) bool {
	var count int
	err := database.QueryRow(
		"SELECT COUNT(*) FROM workspace_members WHERE workspace_id = $1 AND user_id = $2",
		workspaceID, userID,
	).Scan(&count)
	return err == nil && count > 0
}

func checkWorkspaceRole(workspaceID, userID, minRole string) bool {
	roleHierarchy := map[string]int{"guest": 0, "viewer": 1, "member": 2, "admin": 3, "owner": 4}
	var role string
	err := database.QueryRow(
		"SELECT role FROM workspace_members WHERE workspace_id = $1 AND user_id = $2",
		workspaceID, userID,
	).Scan(&role)
	if err != nil {
		return false
	}
	return roleHierarchy[role] >= roleHierarchy[minRole]
}

func getWorkspaceIDFromPath(path string) string {
	parts := pathParts(path)
	for i, p := range parts {
		if p == "workspaces" && i+1 < len(parts) {
			return parts[i+1]
		}
	}
	return ""
}

func logActivity(boardID, cardID, userID, action, details string) {
	if boardID == "" {
		return
	}
	_, err := database.Exec(
		`INSERT INTO activities (id, board_id, card_id, user_id, action, details, created_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		uuid.New().String(), boardID, cardID, userID, action, details, time.Now().UTC(),
	)
	if err != nil {
		log.Println("Failed to log activity:", err)
	}
}

func writeJSON(w http.ResponseWriter, status int, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}

func readJSON(r *http.Request, v interface{}) error {
	r.Body = http.MaxBytesReader(nil, r.Body, 1048576)
	return json.NewDecoder(r.Body).Decode(v)
}

func pathParts(path string) []string {
	return strings.Split(strings.Trim(path, "/"), "/")
}

func boardsRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	switch r.Method {
	case http.MethodGet:
		workspaceFilterID := r.URL.Query().Get("workspace_id")
		var rows *sql.Rows
		var err error
		if workspaceFilterID != "" {
			if !checkWorkspaceAccess(workspaceFilterID, userID) {
				writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
				return
			}
			rows, err = database.Query(`
				SELECT b.id, b.title, b.description, b.background, b.visibility, b.created_at, b.updated_at
				FROM boards b
				JOIN board_members bm ON b.id = bm.board_id
				WHERE bm.user_id = $1 AND b.workspace_id = $2
				ORDER BY b.updated_at DESC`, userID, workspaceFilterID)
		} else {
			rows, err = database.Query(`
				SELECT b.id, b.title, b.description, b.background, b.visibility, b.created_at, b.updated_at
				FROM boards b
				JOIN board_members bm ON b.id = bm.board_id
				WHERE bm.user_id = $1
				ORDER BY b.updated_at DESC`, userID)
		}
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		defer rows.Close()

		boards := []map[string]interface{}{}
		for rows.Next() {
			var id, title, desc, background, visibility string
			var createdAt, updatedAt time.Time
			var descNull, bgNull sql.NullString

			if err := rows.Scan(&id, &title, &descNull, &bgNull, &visibility, &createdAt, &updatedAt); err != nil {
				continue
			}
			desc = descNull.String
			background = bgNull.String

			board := map[string]interface{}{
				"id": id, "title": title, "description": desc,
				"background": background, "visibility": visibility,
				"createdAt": createdAt, "updatedAt": updatedAt,
			}

			lists, _ := getBoardLists(id)
			board["lists"] = lists

			members, _ := getBoardMembers(id)
			board["members"] = members

			labels, _ := getBoardLabels(id)
			board["labels"] = labels

			boards = append(boards, board)
		}
		writeJSON(w, http.StatusOK, boards)

	case http.MethodPost:
		var body struct {
			Title       string `json:"title"`
			Description string `json:"description"`
			Background  string `json:"background"`
			Visibility  string `json:"visibility"`
			WorkspaceID string `json:"workspaceId"`
		}
		if err := readJSON(r, &body); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid JSON"})
			return
		}
		if body.Title == "" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Title is required"})
			return
		}
		if body.Visibility == "" {
			body.Visibility = "private"
		}
		if body.WorkspaceID != "" {
			if !checkWorkspaceAccess(body.WorkspaceID, userID) {
				writeJSON(w, http.StatusForbidden, map[string]string{"error": "Workspace access denied"})
				return
			}
		}

		boardID := uuid.New().String()
		now := time.Now().UTC()

		tx, err := database.Begin()
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		defer tx.Rollback()

		_, err = tx.Exec(
			`INSERT INTO boards (id, title, description, background, visibility, owner_id, workspace_id, is_template, created_at, updated_at)
			 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
			boardID, body.Title, sql.NullString{String: body.Description, Valid: body.Description != ""},
			sql.NullString{String: body.Background, Valid: body.Background != ""},
			body.Visibility, userID,
			sql.NullString{String: body.WorkspaceID, Valid: body.WorkspaceID != ""},
			false, now, now)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}

		_, err = tx.Exec(
			`INSERT INTO board_members (id, board_id, user_id, role, joined_at)
			 VALUES ($1, $2, $3, $4, $5)`,
			uuid.New().String(), boardID, userID, "admin", now)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}

		defaultLists := []struct {
			Title string
			Pos   float64
		}{
			{"To Do", 0}, {"In Progress", 65536}, {"Done", 131072},
		}
		for _, l := range defaultLists {
			_, err = tx.Exec(
				`INSERT INTO lists (id, board_id, title, position, created_at, updated_at)
				 VALUES ($1, $2, $3, $4, $5, $6)`,
				uuid.New().String(), boardID, l.Title, l.Pos, now, now)
			if err != nil {
				writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
				return
			}
		}

		defaultLabels := []struct{ Name, Color string }{
			{"Urgent", "#ef4444"}, {"Medium", "#f59e0b"}, {"Low", "#22c55e"}, {"Info", "#3b82f6"},
		}
		for _, lb := range defaultLabels {
			_, err = tx.Exec(
				`INSERT INTO board_labels (id, board_id, name, color)
				 VALUES ($1, $2, $3, $4)`,
				uuid.New().String(), boardID, lb.Name, lb.Color)
			if err != nil {
				writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
				return
			}
		}

		if err := tx.Commit(); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}

		logActivity(boardID, "", userID, "created_board", fmt.Sprintf("Created board '%s'", body.Title))

		writeJSON(w, http.StatusCreated, map[string]string{"id": boardID})
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

func boardRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !boardExists(boardID) {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "Board not found"})
		return
	}

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	switch r.Method {
	case http.MethodGet:
		var id, title string
		var desc, bg sql.NullString
		var visibility string
		var createdAt, updatedAt time.Time
		err := database.QueryRow(
			`SELECT id, title, description, background, visibility, created_at, updated_at
			 FROM boards WHERE id = $1`, boardID).
			Scan(&id, &title, &desc, &bg, &visibility, &createdAt, &updatedAt)
		if err != nil {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Board not found"})
			return
		}

		board := map[string]interface{}{
			"id": id, "title": title,
			"description": desc.String, "background": bg.String,
			"visibility": visibility, "createdAt": createdAt, "updatedAt": updatedAt,
		}

		lists, _ := getBoardListsWithCards(id)
		board["lists"] = lists
		members, _ := getBoardMembers(id)
		board["members"] = members
		labels, _ := getBoardLabels(id)
		board["labels"] = labels

		actRows, err := database.Query(
			`SELECT a.id, a.card_id, a.user_id, a.action, a.details, a.created_at, u.name
			 FROM activities a LEFT JOIN users u ON a.user_id = u.id
			 WHERE a.board_id = $1 ORDER BY a.created_at DESC LIMIT 50`, id)
		if err == nil {
			activities := []map[string]interface{}{}
			for actRows.Next() {
				var aID, userID, action string
				var createdAt time.Time
				var cardIDNull, detailsNull, userNameNull sql.NullString
				actRows.Scan(&aID, &cardIDNull, &userID, &action, &detailsNull, &createdAt, &userNameNull)
				act := map[string]interface{}{
					"id": aID, "userId": userID, "action": action,
					"createdAt": createdAt,
				}
				if cardIDNull.Valid {
					act["cardId"] = cardIDNull.String
				}
				if detailsNull.Valid {
					act["details"] = detailsNull.String
				}
				if userNameNull.Valid {
					act["userName"] = userNameNull.String
				}
				activities = append(activities, act)
			}
			actRows.Close()
			board["activities"] = activities
		}

		writeJSON(w, http.StatusOK, board)

	case http.MethodPatch:
		var body map[string]interface{}
		if err := readJSON(r, &body); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid JSON"})
			return
		}

		sets := []string{}
		args := []interface{}{}
		argN := 1
		for _, field := range []string{"title", "description", "background", "visibility"} {
			if v, ok := body[field]; ok {
				sets = append(sets, fmt.Sprintf("%s = $%d", field, argN))
				args = append(args, v)
				argN++
			}
		}
		if len(sets) == 0 {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "No fields to update"})
			return
		}
		sets = append(sets, fmt.Sprintf("updated_at = $%d", argN))
		args = append(args, time.Now().UTC())
		argN++
		args = append(args, boardID)

		_, err := database.Exec(
			fmt.Sprintf("UPDATE boards SET %s WHERE id = $%d", strings.Join(sets, ", "), argN),
			args...)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}

		logActivity(boardID, "", userID, "updated_board", fmt.Sprintf("Updated board fields"))
		writeJSON(w, http.StatusOK, map[string]string{"message": "Board updated"})

	case http.MethodDelete:
		tx, err := database.Begin()
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		defer tx.Rollback()

		tx.Exec("DELETE FROM card_dependencies WHERE blocker_id IN (SELECT c.id FROM cards c JOIN lists l ON c.list_id = l.id WHERE l.board_id = $1)", boardID)
		tx.Exec("DELETE FROM card_dependencies WHERE blocked_id IN (SELECT c.id FROM cards c JOIN lists l ON c.list_id = l.id WHERE l.board_id = $1)", boardID)
		tx.Exec("DELETE FROM activities WHERE board_id = $1", boardID)
		tx.Exec("DELETE FROM lists WHERE board_id = $1", boardID)
		tx.Exec("DELETE FROM board_labels WHERE board_id = $1", boardID)
		tx.Exec("DELETE FROM board_members WHERE board_id = $1", boardID)
		tx.Exec("DELETE FROM automation_rules WHERE board_id = $1", boardID)
		tx.Exec("DELETE FROM webhooks WHERE board_id = $1", boardID)
		tx.Exec("DELETE FROM documents WHERE board_id = $1", boardID)
		tx.Exec("DELETE FROM custom_fields WHERE board_id = $1", boardID)
		tx.Exec("DELETE FROM sprints WHERE board_id = $1", boardID)
		tx.Exec("DELETE FROM boards WHERE id = $1", boardID)

		if err := tx.Commit(); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"message": "Board deleted"})
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

func getBoardLists(boardID string) ([]map[string]interface{}, error) {
	rows, err := database.Query(
		`SELECT id, board_id, title, position, created_at, updated_at
		 FROM lists WHERE board_id = $1 ORDER BY position ASC`, boardID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	lists := []map[string]interface{}{}
	for rows.Next() {
		var id, bID, title string
		var position float64
		var createdAt, updatedAt time.Time
		rows.Scan(&id, &bID, &title, &position, &createdAt, &updatedAt)
		lists = append(lists, map[string]interface{}{
			"id": id, "boardId": bID, "title": title,
			"position": position, "createdAt": createdAt, "updatedAt": updatedAt,
		})
	}
	return lists, nil
}

func getBoardListsWithCards(boardID string) ([]map[string]interface{}, error) {
	lists, err := getBoardLists(boardID)
	if err != nil {
		return nil, err
	}

	for i, list := range lists {
		listID := list["id"].(string)
		cards, _ := getCardsForList(listID)
		lists[i]["cards"] = cards
	}
	return lists, nil
}

func getCardsForList(listID string) ([]map[string]interface{}, error) {
	rows, err := database.Query(
		`SELECT c.id, c.list_id, c.title, c.description, c.position, c.due_date,
		        c.is_archived, c.created_at, c.updated_at, c.uat_status
		 FROM cards c WHERE c.list_id = $1 ORDER BY c.position ASC`, listID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	cards := []map[string]interface{}{}
	for rows.Next() {
		var id, listID, title string
		var desc sql.NullString
		var position float64
		var dueDate sql.NullTime
		var isArchived bool
		var createdAt, updatedAt time.Time
		var uatStatus sql.NullString
		rows.Scan(&id, &listID, &title, &desc, &position, &dueDate, &isArchived, &createdAt, &updatedAt, &uatStatus)

		card := map[string]interface{}{
			"id": id, "listId": listID, "title": title,
			"description": desc.String, "position": position,
			"isArchived": isArchived, "createdAt": createdAt, "updatedAt": updatedAt,
			"uatStatus": uatStatus.String,
		}
		if dueDate.Valid {
			card["dueDate"] = dueDate.Time
		}

		labels := []map[string]interface{}{}
		lblRows, err := database.Query(
			`SELECT bl.id, bl.name, bl.color FROM board_labels bl
			 JOIN card_labels cl ON bl.id = cl.label_id
			 WHERE cl.card_id = $1`, id)
		if err == nil {
			for lblRows.Next() {
				var lbID, lbName, lbColor string
				lblRows.Scan(&lbID, &lbName, &lbColor)
				labels = append(labels, map[string]interface{}{
					"id": lbID, "name": lbName, "color": lbColor,
				})
			}
			lblRows.Close()
		}
		card["labels"] = labels

		assignees := []map[string]interface{}{}
		asgnRows, err := database.Query(
			`SELECT ca.user_id, u.name, u.email, u.avatar FROM card_assignments ca
			 LEFT JOIN users u ON ca.user_id = u.id
			 WHERE ca.card_id = $1`, id)
		if err == nil {
			for asgnRows.Next() {
				var uid, uname, email string
				var avatar sql.NullString
				asgnRows.Scan(&uid, &uname, &email, &avatar)
				a := map[string]interface{}{"userId": uid, "name": uname, "email": email}
				if avatar.Valid {
					a["avatar"] = avatar.String
				}
				assignees = append(assignees, a)
			}
			asgnRows.Close()
		}
		card["assignees"] = assignees

		cards = append(cards, card)
	}
	return cards, nil
}

func getBoardMembers(boardID string) ([]map[string]interface{}, error) {
	rows, err := database.Query(
		`SELECT bm.id, bm.user_id, bm.role, bm.joined_at, u.name, u.email, u.avatar
		 FROM board_members bm LEFT JOIN users u ON bm.user_id = u.id
		 WHERE bm.board_id = $1 ORDER BY bm.joined_at ASC`, boardID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	members := []map[string]interface{}{}
	for rows.Next() {
		var id, userID, role string
		var joinedAt time.Time
		var name, email string
		var avatar sql.NullString
		rows.Scan(&id, &userID, &role, &joinedAt, &name, &email, &avatar)
		m := map[string]interface{}{
			"id": id, "userId": userID, "role": role,
			"joinedAt": joinedAt, "name": name, "email": email,
		}
		if avatar.Valid {
			m["avatar"] = avatar.String
		}
		members = append(members, m)
	}
	return members, nil
}

func getBoardLabels(boardID string) ([]map[string]interface{}, error) {
	rows, err := database.Query(
		`SELECT id, board_id, name, color FROM board_labels WHERE board_id = $1`, boardID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	labels := []map[string]interface{}{}
	for rows.Next() {
		var id, bID, name, color string
		rows.Scan(&id, &bID, &name, &color)
		labels = append(labels, map[string]interface{}{
			"id": id, "boardId": bID, "name": name, "color": color,
		})
	}
	return labels, nil
}

func boardListsRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	lists, err := getBoardListsWithCards(boardID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, lists)
}

func boardListCreateRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	var body struct {
		Title    string   `json:"title"`
		Position *float64 `json:"position"`
	}
	if err := readJSON(r, &body); err != nil || body.Title == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Title is required"})
		return
	}

	pos := 0.0
	if body.Position != nil {
		pos = *body.Position
	}

	id := uuid.New().String()
	now := time.Now().UTC()
	_, err := database.Exec(
		`INSERT INTO lists (id, board_id, title, position, created_at, updated_at)
		 VALUES ($1, $2, $3, $4, $5, $6)`,
		id, boardID, body.Title, pos, now, now)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	logActivity(boardID, "", userID, "created_list", fmt.Sprintf("Created list '%s'", body.Title))
	writeJSON(w, http.StatusCreated, map[string]string{"id": id})
}

func boardListReorderRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	var body struct {
		Lists []struct {
			ID       string  `json:"id"`
			Position float64 `json:"position"`
		} `json:"lists"`
	}
	if err := readJSON(r, &body); err != nil || len(body.Lists) == 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid request"})
		return
	}

	tx, err := database.Begin()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer tx.Rollback()

	for _, l := range body.Lists {
		_, err = tx.Exec("UPDATE lists SET position = $1, updated_at = $2 WHERE id = $3 AND board_id = $4",
			l.Position, time.Now().UTC(), l.ID, boardID)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
	}

	if err := tx.Commit(); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "Lists reordered"})
}

func boardListDeleteRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	listID := parts[3]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	tx, err := database.Begin()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer tx.Rollback()

	tx.Exec("DELETE FROM card_dependencies WHERE blocker_id IN (SELECT id FROM cards WHERE list_id = $1)", listID)
	tx.Exec("DELETE FROM card_dependencies WHERE blocked_id IN (SELECT id FROM cards WHERE list_id = $1)", listID)
	tx.Exec("DELETE FROM activities WHERE card_id IN (SELECT id FROM cards WHERE list_id = $1)", listID)
	tx.Exec("DELETE FROM cards WHERE list_id = $1", listID)
	tx.Exec("DELETE FROM lists WHERE id = $1", listID)

	if err := tx.Commit(); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	logActivity(boardID, "", userID, "deleted_list", "Deleted a list")
	writeJSON(w, http.StatusOK, map[string]string{"message": "List deleted"})
}

func boardCardsRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	rows, err := database.Query(
		`SELECT c.id, c.list_id, c.title, c.description, c.position, c.due_date,
		        c.is_archived, c.created_at, c.updated_at, c.uat_status
		 FROM cards c
		 JOIN lists l ON c.list_id = l.id
		 WHERE l.board_id = $1
		 ORDER BY c.position ASC`, boardID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	cards := []map[string]interface{}{}
	for rows.Next() {
		var id, listID, title string
		var desc sql.NullString
		var position float64
		var dueDate sql.NullTime
		var isArchived bool
		var createdAt, updatedAt time.Time
		var uatStatus sql.NullString
		rows.Scan(&id, &listID, &title, &desc, &position, &dueDate, &isArchived, &createdAt, &updatedAt, &uatStatus)

		card := map[string]interface{}{
			"id": id, "listId": listID, "title": title,
			"description": desc.String, "position": position,
			"isArchived": isArchived, "createdAt": createdAt, "updatedAt": updatedAt,
			"uatStatus": uatStatus.String,
		}
		if dueDate.Valid {
			card["dueDate"] = dueDate.Time
		}
		cards = append(cards, card)
	}
	writeJSON(w, http.StatusOK, cards)
}

func boardCardCreateRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	listID := parts[3]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	if isClientRole(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Clients cannot create cards"})
		return
	}

	var body struct {
		Title    string   `json:"title"`
		Position *float64 `json:"position"`
		Desc     string   `json:"description"`
		DueDate  *string  `json:"dueDate"`
		LabelIDs []string `json:"labelIds"`
	}
	if err := readJSON(r, &body); err != nil || body.Title == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Title is required"})
		return
	}

	pos := 0.0
	if body.Position != nil {
		pos = *body.Position
	}

	var listBelongsToBoard string
	err := database.QueryRow(
		"SELECT board_id FROM lists WHERE id = $1", listID).Scan(&listBelongsToBoard)
	if err != nil || listBelongsToBoard != boardID {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid list ID"})
		return
	}

	tx, err := database.Begin()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer tx.Rollback()

	cardID := uuid.New().String()
	now := time.Now().UTC()

	var dueDate sql.NullTime
	if body.DueDate != nil && *body.DueDate != "" {
		if t, err := time.Parse(time.RFC3339, *body.DueDate); err == nil {
			dueDate = sql.NullTime{Time: t, Valid: true}
		}
	}

	_, err = tx.Exec(
		`INSERT INTO cards (id, list_id, title, description, position, due_date, is_archived, created_at, updated_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
		cardID, listID, body.Title,
		sql.NullString{String: body.Desc, Valid: body.Desc != ""},
		pos, dueDate, false, now, now)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	for _, lblID := range body.LabelIDs {
		tx.Exec("INSERT INTO card_labels (card_id, label_id) VALUES ($1, $2)", cardID, lblID)
	}

	if err := tx.Commit(); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	logActivity(boardID, cardID, userID, "created_card", fmt.Sprintf("Created card '%s'", body.Title))
	writeJSON(w, http.StatusCreated, map[string]string{"id": cardID})
}

func boardCardRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	cardID := parts[3]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	switch r.Method {
	case http.MethodPatch:
		var body map[string]interface{}
		if err := readJSON(r, &body); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid JSON"})
			return
		}

		if isClientRole(boardID, userID) {
			if len(body) != 1 || body["uatStatus"] == nil {
				writeJSON(w, http.StatusForbidden, map[string]string{"error": "Clients can only update UAT status"})
				return
			}
			_, err := database.Exec("UPDATE cards SET uat_status = $1 WHERE id = $2", body["uatStatus"], cardID)
			if err != nil {
				writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
				return
			}
			logActivity(boardID, cardID, userID, "updated_uat_status", fmt.Sprintf("UAT status set to %v", body["uatStatus"]))
			writeJSON(w, http.StatusOK, map[string]string{"message": "UAT status updated"})
			return
		}

		sets := []string{}
		args := []interface{}{}
		argN := 1

		fieldMap := map[string]string{
			"title":       "title",
			"description": "description",
			"is_archived": "is_archived",
		}
		for key, col := range fieldMap {
			if v, ok := body[key]; ok {
				sets = append(sets, fmt.Sprintf("%s = $%d", col, argN))
				args = append(args, v)
				argN++
			}
		}
		if v, ok := body["position"]; ok {
			sets = append(sets, fmt.Sprintf("position = $%d", argN))
			args = append(args, v)
			argN++
		}
		if v, ok := body["dueDate"]; ok {
			if v == nil {
				sets = append(sets, fmt.Sprintf("due_date = $%d", argN))
				args = append(args, nil)
			} else {
				sets = append(sets, fmt.Sprintf("due_date = $%d", argN))
				args = append(args, v)
			}
			argN++
		}

		var oldListID string
		if v, ok := body["listId"]; ok {
			database.QueryRow("SELECT list_id FROM cards WHERE id = $1", cardID).Scan(&oldListID)
			sets = append(sets, fmt.Sprintf("list_id = $%d", argN))
			args = append(args, v)
			argN++
		}

		if len(sets) == 0 {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "No fields to update"})
			return
		}

		sets = append(sets, fmt.Sprintf("updated_at = $%d", argN))
		args = append(args, time.Now().UTC())
		argN++
		args = append(args, cardID)

		_, err := database.Exec(
			fmt.Sprintf("UPDATE cards SET %s WHERE id = $%d", strings.Join(sets, ", "), argN),
			args...)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}

		if v, ok := body["listId"]; ok && oldListID != "" && oldListID != v {
			var oldName, newName string
			database.QueryRow("SELECT title FROM lists WHERE id = $1", oldListID).Scan(&oldName)
			database.QueryRow("SELECT title FROM lists WHERE id = $1", v).Scan(&newName)
			logActivity(boardID, cardID, userID, "moved_card",
				fmt.Sprintf("Moved card from '%s' to '%s'", oldName, newName))
		} else {
			logActivity(boardID, cardID, userID, "updated_card", "Updated card")
		}

		writeJSON(w, http.StatusOK, map[string]string{"message": "Card updated"})

	case http.MethodDelete:
		if isClientRole(boardID, userID) {
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "Clients cannot delete cards"})
			return
		}

		tx, err := database.Begin()
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		defer tx.Rollback()

		tx.Exec("DELETE FROM card_dependencies WHERE blocker_id = $1 OR blocked_id = $1", cardID)
		tx.Exec("DELETE FROM activities WHERE card_id = $1", cardID)
		tx.Exec("DELETE FROM cards WHERE id = $1", cardID)

		if err := tx.Commit(); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}

		logActivity(boardID, "", userID, "deleted_card", "Deleted a card")
		writeJSON(w, http.StatusOK, map[string]string{"message": "Card deleted"})
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

func cardChecklistsRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}
	cardID := extractCardID(r.URL.Path)
	rows, err := database.Query(
		`SELECT id, card_id, title, position, created_at FROM checklists WHERE card_id = $1 ORDER BY position ASC`, cardID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	checklists := []map[string]interface{}{}
	for rows.Next() {
		var id, cID, title string
		var position float64
		var createdAt time.Time
		rows.Scan(&id, &cID, &title, &position, &createdAt)

		items := []map[string]interface{}{}
		itemRows, err := database.Query(
			`SELECT id, checklist_id, content, is_checked, position, created_at
			 FROM checklist_items WHERE checklist_id = $1 ORDER BY position ASC`, id)
		if err == nil {
			for itemRows.Next() {
				var iID, clID, content string
				var isChecked bool
				var pos float64
				var created time.Time
				itemRows.Scan(&iID, &clID, &content, &isChecked, &pos, &created)
				items = append(items, map[string]interface{}{
					"id": iID, "checklistId": clID, "content": content,
					"isChecked": isChecked, "position": pos, "createdAt": created,
				})
			}
			itemRows.Close()
		}
		checklists = append(checklists, map[string]interface{}{
			"id": id, "cardId": cID, "title": title,
			"position": position, "createdAt": createdAt, "items": items,
		})
	}
	writeJSON(w, http.StatusOK, checklists)
}

func cardChecklistCreateRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}
	cardID := extractCardID(r.URL.Path)

	var body struct {
		Title    string   `json:"title"`
		Position *float64 `json:"position"`
	}
	if err := readJSON(r, &body); err != nil || body.Title == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Title is required"})
		return
	}

	pos := 0.0
	if body.Position != nil {
		pos = *body.Position
	}

	id := uuid.New().String()
	_, err := database.Exec(
		`INSERT INTO checklists (id, card_id, title, position, created_at)
		 VALUES ($1, $2, $3, $4, $5)`,
		id, cardID, body.Title, pos, time.Now().UTC())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	boardID = getBoardIDForCard(cardID)
	logActivity(boardID, cardID, userID, "created_checklist", fmt.Sprintf("Created checklist '%s'", body.Title))
	writeJSON(w, http.StatusCreated, map[string]string{"id": id})
}

func cardChecklistItemsToggleRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}
	var body struct {
		ItemID    string `json:"itemId"`
		IsChecked bool   `json:"isChecked"`
	}
	if err := readJSON(r, &body); err != nil || body.ItemID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "itemId is required"})
		return
	}

	_, err := database.Exec(
		"UPDATE checklist_items SET is_checked = $1 WHERE id = $2",
		body.IsChecked, body.ItemID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "Item toggled"})
}

func cardChecklistItemCreateRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}
	cardID := extractCardID(r.URL.Path)
	var checklistID string
	for i, p := range parts {
		if p == "checklists" && i+1 < len(parts) {
			checklistID = parts[i+1]
			break
		}
	}

	var body struct {
		Content  string   `json:"content"`
		Position *float64 `json:"position"`
	}
	if err := readJSON(r, &body); err != nil || body.Content == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "content is required"})
		return
	}

	pos := 0.0
	if body.Position != nil {
		pos = *body.Position
	}

	id := uuid.New().String()
	_, err := database.Exec(
		`INSERT INTO checklist_items (id, checklist_id, content, is_checked, position, created_at)
		 VALUES ($1, $2, $3, $4, $5, $6)`,
		id, checklistID, body.Content, false, pos, time.Now().UTC())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	boardID = getBoardIDForCard(cardID)
	logActivity(boardID, cardID, userID, "added_checklist_item", body.Content)
	writeJSON(w, http.StatusCreated, map[string]string{"id": id})
}

func cardChecklistItemDeleteRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}
	itemID := parts[len(parts)-1]
	_, err := database.Exec("DELETE FROM checklist_items WHERE id = $1", itemID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "Item deleted"})
}

func cardCommentsRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}
	cardID := extractCardID(r.URL.Path)
	rows, err := database.Query(
		`SELECT c.id, c.card_id, c.author_id, c.content, c.created_at, c.updated_at, u.name, c.type
		 FROM comments c LEFT JOIN users u ON c.author_id = u.id
		 WHERE c.card_id = $1 ORDER BY c.created_at ASC`, cardID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	comments := []map[string]interface{}{}
	for rows.Next() {
		var id, cID, userID, content string
		var createdAt, updatedAt time.Time
		var userName sql.NullString
		var commentType sql.NullString
		rows.Scan(&id, &cID, &userID, &content, &createdAt, &updatedAt, &userName, &commentType)
		cType := "comment"
		if commentType.Valid && commentType.String != "" {
			cType = commentType.String
		}
		c := map[string]interface{}{
			"id": id, "cardId": cID, "userId": userID,
			"content": content, "createdAt": createdAt, "updatedAt": updatedAt,
			"type": cType,
		}
		if userName.Valid {
			c["userName"] = userName.String
		}
		comments = append(comments, c)
	}
	writeJSON(w, http.StatusOK, comments)
}

func cardCommentCreateRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}
	cardID := extractCardID(r.URL.Path)

	var body struct {
		Content string `json:"content"`
	}
	if err := readJSON(r, &body); err != nil || body.Content == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "content is required"})
		return
	}

	id := uuid.New().String()
	now := time.Now().UTC()
	_, err := database.Exec(
		`INSERT INTO comments (id, card_id, author_id, content, created_at, updated_at)
		 VALUES ($1, $2, $3, $4, $5, $6)`,
		id, cardID, userID, body.Content, now, now)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	boardID = getBoardIDForCard(cardID)
	logActivity(boardID, cardID, userID, "commented", "Added a comment")
	writeJSON(w, http.StatusCreated, map[string]string{"id": id})
}

func cardAssignmentCreateRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}
	cardID := extractCardID(r.URL.Path)

	var body struct {
		UserID string `json:"userId"`
	}
	if err := readJSON(r, &body); err != nil || body.UserID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "userId is required"})
		return
	}

	_, err := database.Exec(
		`INSERT INTO card_assignments (card_id, user_id) VALUES ($1, $2)
		 ON CONFLICT DO NOTHING`,
		cardID, body.UserID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	boardID = getBoardIDForCard(cardID)
	logActivity(boardID, cardID, userID, "assigned", fmt.Sprintf("Assigned user %s", body.UserID))
	writeJSON(w, http.StatusCreated, map[string]string{"message": "User assigned"})
}

func cardAssignmentDeleteRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	cardID := extractCardID(r.URL.Path)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}
	targetUserID := parts[len(parts)-1]

	_, err := database.Exec(
		"DELETE FROM card_assignments WHERE card_id = $1 AND user_id = $2",
		cardID, targetUserID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	boardID = getBoardIDForCard(cardID)
	logActivity(boardID, cardID, userID, "unassigned", fmt.Sprintf("Unassigned user %s", targetUserID))
	writeJSON(w, http.StatusOK, map[string]string{"message": "Assignment removed"})
}

func cardAttachmentsRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}
	cardID := extractCardID(r.URL.Path)
	rows, err := database.Query(
		`SELECT id, card_id, name, url, type, size, created_at FROM attachments WHERE card_id = $1 ORDER BY created_at DESC`, cardID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	attachments := []map[string]interface{}{}
	for rows.Next() {
		var id, cardID, name, url string
		var attachType sql.NullString
		var size *int
		var createdAt time.Time
		rows.Scan(&id, &cardID, &name, &url, &attachType, &size, &createdAt)
		a := map[string]interface{}{
			"id": id, "cardId": cardID, "name": name, "url": url, "createdAt": createdAt,
		}
		if attachType.Valid {
			a["type"] = attachType.String
		}
		if size != nil {
			a["size"] = *size
		}
		attachments = append(attachments, a)
	}
	writeJSON(w, http.StatusOK, attachments)
}

func cardAttachmentCreateRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}
	cardID := extractCardID(r.URL.Path)

	var body struct {
		Name string   `json:"name"`
		URL  string   `json:"url"`
		Type string   `json:"type"`
		Size *float64 `json:"size"`
	}
	if err := readJSON(r, &body); err != nil || body.Name == "" || body.URL == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "name and url are required"})
		return
	}

	id := uuid.New().String()
	_, err := database.Exec(
		`INSERT INTO attachments (id, card_id, name, url, type, size, created_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		id, cardID, body.Name, body.URL,
		sql.NullString{String: body.Type, Valid: body.Type != ""},
		body.Size, time.Now().UTC())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	boardID = getBoardIDForCard(cardID)
	logActivity(boardID, cardID, userID, "added_attachment", fmt.Sprintf("Added attachment '%s'", body.Name))
	writeJSON(w, http.StatusCreated, map[string]string{"id": id})
}

func cardAttachmentDeleteRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}
	attachmentID := parts[len(parts)-1]
	_, err := database.Exec("DELETE FROM attachments WHERE id = $1", attachmentID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "Attachment deleted"})
}

func cardLabelAddRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}
	cardID := extractCardID(r.URL.Path)

	var body struct {
		LabelID string `json:"labelId"`
	}
	if err := readJSON(r, &body); err != nil || body.LabelID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "labelId is required"})
		return
	}

	_, err := database.Exec(
		"INSERT INTO card_labels (card_id, label_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
		cardID, body.LabelID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "Label added"})
}

func cardLabelRemoveRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	cardID := extractCardID(r.URL.Path)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}
	labelID := parts[len(parts)-1]

	_, err := database.Exec(
		"DELETE FROM card_labels WHERE card_id = $1 AND label_id = $2",
		cardID, labelID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "Label removed"})
}

func boardLabelsRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	labels, err := getBoardLabels(boardID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, labels)
}

func boardLabelCreateRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	var body struct {
		Name  string `json:"name"`
		Color string `json:"color"`
	}
	if err := readJSON(r, &body); err != nil || body.Name == "" || body.Color == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "name and color are required"})
		return
	}

	id := uuid.New().String()
	_, err := database.Exec(
		`INSERT INTO board_labels (id, board_id, name, color)
		 VALUES ($1, $2, $3, $4)`,
		id, boardID, body.Name, body.Color)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	logActivity(boardID, "", userID, "created_label", fmt.Sprintf("Created label '%s'", body.Name))
	writeJSON(w, http.StatusCreated, map[string]string{"id": id})
}

func boardLabelDeleteRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	labelID := parts[3]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	database.Exec("DELETE FROM card_labels WHERE label_id = $1", labelID)
	database.Exec("DELETE FROM board_labels WHERE id = $1 AND board_id = $2", labelID, boardID)
	writeJSON(w, http.StatusOK, map[string]string{"message": "Label deleted"})
}

func boardMembersRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	members, err := getBoardMembers(boardID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, members)
}

func boardMemberCreateRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	var body struct {
		Email string `json:"email"`
		Role  string `json:"role"`
	}
	if err := readJSON(r, &body); err != nil || body.Email == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "email is required"})
		return
	}
	if body.Role == "" {
		body.Role = "member"
	}

	var targetUserID string
	err := database.QueryRow("SELECT id FROM users WHERE email = $1", body.Email).Scan(&targetUserID)
	if err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "User not found"})
		return
	}

	id := uuid.New().String()
	_, err = database.Exec(
		`INSERT INTO board_members (id, board_id, user_id, role, joined_at)
		 VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
		id, boardID, targetUserID, body.Role, time.Now().UTC())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	var boardWorkspaceID sql.NullString
	err = database.QueryRow("SELECT workspace_id FROM boards WHERE id = $1", boardID).Scan(&boardWorkspaceID)
	if err == nil && boardWorkspaceID.Valid && boardWorkspaceID.String != "" {
		var alreadyMember int
		err = database.QueryRow(
			"SELECT COUNT(*) FROM workspace_members WHERE workspace_id = $1 AND user_id = $2",
			boardWorkspaceID.String, targetUserID).Scan(&alreadyMember)
		if err == nil && alreadyMember == 0 {
			database.Exec(
				`INSERT INTO workspace_members (id, workspace_id, user_id, role, joined_at)
				 VALUES ($1, $2, $3, 'guest', $4) ON CONFLICT DO NOTHING`,
				uuid.New().String(), boardWorkspaceID.String, targetUserID, time.Now().UTC())
		}
	}

	logActivity(boardID, "", userID, "invited_member", fmt.Sprintf("Invited %s as %s", body.Email, body.Role))
	writeJSON(w, http.StatusCreated, map[string]string{"id": id})
}

func boardMemberDeleteRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	memberID := parts[3]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	database.Exec("DELETE FROM board_members WHERE id = $1 AND board_id = $2", memberID, boardID)
	logActivity(boardID, "", userID, "removed_member", "Removed a member")
	writeJSON(w, http.StatusOK, map[string]string{"message": "Member removed"})
}

func boardDependenciesRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	rows, err := database.Query(
		`SELECT d.id, d.blocker_id, d.blocked_id, d.type, d.created_at,
		        bc.title as blocker_title, kc.title as blocked_title
		 FROM card_dependencies d
		 JOIN cards bc ON d.blocker_id = bc.id
		 JOIN lists bl ON bc.list_id = bl.id
		 JOIN cards kc ON d.blocked_id = kc.id
		 JOIN lists kl ON kc.list_id = kl.id
		 WHERE bl.board_id = $1 OR kl.board_id = $1`, boardID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	deps := []map[string]interface{}{}
	for rows.Next() {
		var id, blockerID, blockedID, depType string
		var createdAt time.Time
		var blockerTitle, blockedTitle sql.NullString
		rows.Scan(&id, &blockerID, &blockedID, &depType, &createdAt, &blockerTitle, &blockedTitle)
		d := map[string]interface{}{
			"id": id, "blockerId": blockerID, "blockedId": blockedID,
			"type": depType, "createdAt": createdAt,
		}
		if blockerTitle.Valid {
			d["blockerTitle"] = blockerTitle.String
		}
		if blockedTitle.Valid {
			d["blockedTitle"] = blockedTitle.String
		}
		deps = append(deps, d)
	}
	writeJSON(w, http.StatusOK, deps)
}

func boardDependencyCreateRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	var body struct {
		BlockerID string `json:"blockerId"`
		BlockedID string `json:"blockedId"`
		Type      string `json:"type"`
	}
	if err := readJSON(r, &body); err != nil || body.BlockerID == "" || body.BlockedID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "blockerId and blockedId are required"})
		return
	}
	if body.Type == "" {
		body.Type = "blocks"
	}

	id := uuid.New().String()
	_, err := database.Exec(
		`INSERT INTO card_dependencies (id, blocker_id, blocked_id, type)
		 VALUES ($1, $2, $3, $4)`,
		id, body.BlockerID, body.BlockedID, body.Type)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	logActivity(boardID, "", userID, "created_dependency", "Created a dependency")
	writeJSON(w, http.StatusCreated, map[string]string{"id": id})
}

func boardDependencyDeleteRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	depID := parts[3]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	database.Exec("DELETE FROM card_dependencies WHERE id = $1", depID)
	writeJSON(w, http.StatusOK, map[string]string{"message": "Dependency deleted"})
}

func boardCustomFieldsRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	rows, err := database.Query(
		`SELECT id, board_id, name, type, options, position, is_required
		 FROM custom_fields WHERE board_id = $1 ORDER BY position ASC`, boardID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	fields := []map[string]interface{}{}
	for rows.Next() {
		var id, bID, name, fieldType string
		var options sql.NullString
		var position float64
		var isRequired bool
		rows.Scan(&id, &bID, &name, &fieldType, &options, &position, &isRequired)
		f := map[string]interface{}{
			"id": id, "boardId": bID, "name": name, "type": fieldType,
			"position": position, "isRequired": isRequired,
		}
		if options.Valid {
			f["options"] = options.String
		}
		fields = append(fields, f)
	}
	writeJSON(w, http.StatusOK, fields)
}

func boardCustomFieldCreateRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	var body struct {
		Name       string   `json:"name"`
		Type       string   `json:"type"`
		Options    string   `json:"options"`
		Position   *float64 `json:"position"`
		IsRequired bool     `json:"isRequired"`
	}
	if err := readJSON(r, &body); err != nil || body.Name == "" || body.Type == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "name and type are required"})
		return
	}

	pos := 0.0
	if body.Position != nil {
		pos = *body.Position
	}

	id := uuid.New().String()
	_, err := database.Exec(
		`INSERT INTO custom_fields (id, board_id, name, type, options, position, is_required)
		 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		id, boardID, body.Name, body.Type,
		sql.NullString{String: body.Options, Valid: body.Options != ""},
		pos, body.IsRequired)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]string{"id": id})
}

func cardCustomFieldsRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	cardID := extractCardID(r.URL.Path)

	var body struct {
		Values []struct {
			FieldID string `json:"fieldId"`
			Value   string `json:"value"`
		} `json:"values"`
	}
	if err := readJSON(r, &body); err != nil || len(body.Values) == 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "values are required"})
		return
	}

	tx, err := database.Begin()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer tx.Rollback()

	for _, v := range body.Values {
		_, err = tx.Exec(
			`INSERT INTO custom_field_values (card_id, field_id, value)
			 VALUES ($1, $2, $3)
			 ON CONFLICT (card_id, field_id) DO UPDATE SET value = $3`,
			cardID, v.FieldID, v.Value)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
	}

	if err := tx.Commit(); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	boardID := getBoardIDForCard(cardID)
	logActivity(boardID, cardID, userID, "updated_custom_fields", "Updated custom field values")
	writeJSON(w, http.StatusOK, map[string]string{"message": "Custom fields updated"})
}

func boardDocumentsRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	rows, err := database.Query(
		`SELECT d.id, d.board_id, d.title, d.content, d.type, d.parent_id, d.created_at, d.updated_at
		 FROM documents d WHERE d.board_id = $1 ORDER BY d.created_at DESC`, boardID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	docs := []map[string]interface{}{}
	for rows.Next() {
		var id, bID, title, docType string
		var content, parentID sql.NullString
		var createdAt, updatedAt time.Time
		rows.Scan(&id, &bID, &title, &content, &docType, &parentID, &createdAt, &updatedAt)
		d := map[string]interface{}{
			"id": id, "boardId": bID, "title": title, "type": docType,
			"createdAt": createdAt, "updatedAt": updatedAt,
		}
		if content.Valid {
			d["content"] = content.String
		}
		if parentID.Valid {
			d["parentId"] = parentID.String
		}

		children := []map[string]interface{}{}
		childRows, _ := database.Query(
			`SELECT id, board_id, title, content, type, parent_id, created_at, updated_at
			 FROM documents WHERE parent_id = $1 ORDER BY created_at ASC`, id)
		if childRows != nil {
			for childRows.Next() {
				var cID, cbID, cTitle, cType string
				var cContent, cParentID sql.NullString
				var cCreatedAt, cUpdatedAt time.Time
				childRows.Scan(&cID, &cbID, &cTitle, &cContent, &cType, &cParentID, &cCreatedAt, &cUpdatedAt)
				cd := map[string]interface{}{
					"id": cID, "boardId": cbID, "title": cTitle, "type": cType,
					"createdAt": cCreatedAt, "updatedAt": cUpdatedAt,
				}
				if cContent.Valid {
					cd["content"] = cContent.String
				}
				if cParentID.Valid {
					cd["parentId"] = cParentID.String
				}
				children = append(children, cd)
			}
			childRows.Close()
		}
		d["children"] = children

		docs = append(docs, d)
	}
	writeJSON(w, http.StatusOK, docs)
}

func boardDocumentCreateRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	var body struct {
		Title    string `json:"title"`
		Content  string `json:"content"`
		Type     string `json:"type"`
		ParentID string `json:"parentId"`
	}
	if err := readJSON(r, &body); err != nil || body.Title == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "title is required"})
		return
	}
	if body.Type == "" {
		body.Type = "page"
	}

	id := uuid.New().String()
	now := time.Now().UTC()
	_, err := database.Exec(
		`INSERT INTO documents (id, board_id, title, content, type, parent_id, created_at, updated_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
		id, boardID, body.Title,
		sql.NullString{String: body.Content, Valid: body.Content != ""},
		body.Type,
		sql.NullString{String: body.ParentID, Valid: body.ParentID != ""},
		now, now)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	logActivity(boardID, "", userID, "created_document", fmt.Sprintf("Created document '%s'", body.Title))
	writeJSON(w, http.StatusCreated, map[string]string{"id": id})
}

func boardDocumentRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	docID := parts[3]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	switch r.Method {
	case http.MethodPatch:
		var body struct {
			Title   string `json:"title"`
			Content string `json:"content"`
		}
		if err := readJSON(r, &body); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid JSON"})
			return
		}

		sets := []string{}
		args := []interface{}{}
		argN := 1
		if body.Title != "" {
			sets = append(sets, fmt.Sprintf("title = $%d", argN))
			args = append(args, body.Title)
			argN++
		}
		if body.Content != "" {
			sets = append(sets, fmt.Sprintf("content = $%d", argN))
			args = append(args, body.Content)
			argN++
		}
		if len(sets) == 0 {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "No fields to update"})
			return
		}
		sets = append(sets, fmt.Sprintf("updated_at = $%d", argN))
		args = append(args, time.Now().UTC())
		argN++
		args = append(args, docID)

		database.Exec(
			fmt.Sprintf("UPDATE documents SET %s WHERE id = $%d", strings.Join(sets, ", "), argN),
			args...)
		writeJSON(w, http.StatusOK, map[string]string{"message": "Document updated"})

	case http.MethodDelete:
		database.Exec("DELETE FROM documents WHERE id = $1 AND board_id = $2", docID, boardID)
		logActivity(boardID, "", userID, "deleted_document", "Deleted a document")
		writeJSON(w, http.StatusOK, map[string]string{"message": "Document deleted"})
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

func boardSprintsRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	rows, err := database.Query(
		`SELECT id, board_id, name, goal, start_date, end_date, status, created_at, updated_at
		 FROM sprints WHERE board_id = $1 ORDER BY created_at DESC`, boardID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	sprints := []map[string]interface{}{}
	for rows.Next() {
		var id, bID, name string
		var goal, status sql.NullString
		var startDate, endDate sql.NullTime
		var createdAt, updatedAt time.Time
		rows.Scan(&id, &bID, &name, &goal, &startDate, &endDate, &status, &createdAt, &updatedAt)
		s := map[string]interface{}{
			"id": id, "boardId": bID, "name": name,
			"createdAt": createdAt, "updatedAt": updatedAt, "status": "planned",
		}
		if goal.Valid {
			s["goal"] = goal.String
		}
		if startDate.Valid {
			s["startDate"] = startDate.Time
		}
		if endDate.Valid {
			s["endDate"] = endDate.Time
		}
		if status.Valid {
			s["status"] = status.String
		}
		sprints = append(sprints, s)
	}
	writeJSON(w, http.StatusOK, sprints)
}

func boardSprintCreateRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	var body struct {
		Name      string `json:"name"`
		Goal      string `json:"goal"`
		StartDate string `json:"startDate"`
		EndDate   string `json:"endDate"`
	}
	if err := readJSON(r, &body); err != nil || body.Name == "" || body.StartDate == "" || body.EndDate == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "name, startDate, and endDate are required"})
		return
	}

	id := uuid.New().String()
	now := time.Now().UTC()
	sd, _ := time.Parse(time.RFC3339, body.StartDate)
	ed, _ := time.Parse(time.RFC3339, body.EndDate)

	_, err := database.Exec(
		`INSERT INTO sprints (id, board_id, name, goal, start_date, end_date, status, created_at, updated_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
		id, boardID, body.Name,
		sql.NullString{String: body.Goal, Valid: body.Goal != ""},
		sd, ed, "planned", now, now)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	logActivity(boardID, "", userID, "created_sprint", fmt.Sprintf("Created sprint '%s'", body.Name))
	writeJSON(w, http.StatusCreated, map[string]string{"id": id})
}

func boardSprintRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	sprintID := parts[3]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	switch r.Method {
	case http.MethodPatch:
		var body struct {
			Name      string `json:"name"`
			Goal      string `json:"goal"`
			StartDate string `json:"startDate"`
			EndDate   string `json:"endDate"`
			Status    string `json:"status"`
		}
		if err := readJSON(r, &body); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid JSON"})
			return
		}

		sets := []string{}
		args := []interface{}{}
		argN := 1
		if body.Name != "" {
			sets = append(sets, fmt.Sprintf("name = $%d", argN))
			args = append(args, body.Name)
			argN++
		}
		if body.Goal != "" {
			sets = append(sets, fmt.Sprintf("goal = $%d", argN))
			args = append(args, body.Goal)
			argN++
		}
		if body.StartDate != "" {
			if t, err := time.Parse(time.RFC3339, body.StartDate); err == nil {
				sets = append(sets, fmt.Sprintf("start_date = $%d", argN))
				args = append(args, t)
				argN++
			}
		}
		if body.EndDate != "" {
			if t, err := time.Parse(time.RFC3339, body.EndDate); err == nil {
				sets = append(sets, fmt.Sprintf("end_date = $%d", argN))
				args = append(args, t)
				argN++
			}
		}
		if body.Status != "" {
			sets = append(sets, fmt.Sprintf("status = $%d", argN))
			args = append(args, body.Status)
			argN++
		}
		if len(sets) == 0 {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "No fields to update"})
			return
		}
		sets = append(sets, fmt.Sprintf("updated_at = $%d", argN))
		args = append(args, time.Now().UTC())
		argN++
		args = append(args, sprintID)

		database.Exec(
			fmt.Sprintf("UPDATE sprints SET %s WHERE id = $%d", strings.Join(sets, ", "), argN),
			args...)
		writeJSON(w, http.StatusOK, map[string]string{"message": "Sprint updated"})

	case http.MethodDelete:
		database.Exec("DELETE FROM sprint_cards WHERE sprint_id = $1", sprintID)
		database.Exec("DELETE FROM sprints WHERE id = $1 AND board_id = $2", sprintID, boardID)
		logActivity(boardID, "", userID, "deleted_sprint", "Deleted a sprint")
		writeJSON(w, http.StatusOK, map[string]string{"message": "Sprint deleted"})
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

func boardSprintCardAddRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	sprintID := parts[3]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	var body struct {
		CardID string `json:"cardId"`
		Status string `json:"status"`
	}
	if err := readJSON(r, &body); err != nil || body.CardID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "cardId is required"})
		return
	}
	if body.Status == "" {
		body.Status = "added"
	}

	_, err := database.Exec(
		`INSERT INTO sprint_cards (sprint_id, card_id, status) VALUES ($1, $2, $3)
		 ON CONFLICT DO NOTHING`,
		sprintID, body.CardID, body.Status)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "Card added to sprint"})
}

func boardSprintCardDeleteRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	sprintID := parts[3]
	cardID := parts[5]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	database.Exec("DELETE FROM sprint_cards WHERE sprint_id = $1 AND card_id = $2", sprintID, cardID)
	writeJSON(w, http.StatusOK, map[string]string{"message": "Card removed from sprint"})
}

func boardAutomationsRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	rows, err := database.Query(
		`SELECT id, board_id, name, trigger, trigger_config, conditions, actions, is_enabled, run_count, last_run_at, created_at, updated_at
		 FROM automation_rules WHERE board_id = $1 ORDER BY created_at DESC`, boardID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	automation_rules := []map[string]interface{}{}
	for rows.Next() {
		var id, bID, name, trigger string
		var triggerConfig, conditions, actions sql.NullString
		var isEnabled bool
		var runCount int
		var lastRunAt sql.NullTime
		var createdAt, updatedAt time.Time
		rows.Scan(&id, &bID, &name, &trigger, &triggerConfig, &conditions, &actions, &isEnabled, &runCount, &lastRunAt, &createdAt, &updatedAt)
		a := map[string]interface{}{
			"id": id, "boardId": bID, "name": name, "trigger": trigger,
			"isEnabled": isEnabled, "runCount": runCount,
			"createdAt": createdAt, "updatedAt": updatedAt,
		}
		if triggerConfig.Valid {
			a["triggerConfig"] = triggerConfig.String
		}
		if conditions.Valid {
			a["conditions"] = conditions.String
		}
		if actions.Valid {
			a["actions"] = actions.String
		}
		if lastRunAt.Valid {
			a["lastRunAt"] = lastRunAt.Time
		}
		automation_rules = append(automation_rules, a)
	}
	writeJSON(w, http.StatusOK, automation_rules)
}

func boardAutomationCreateRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	var body struct {
		Name          string `json:"name"`
		Trigger       string `json:"trigger"`
		TriggerConfig string `json:"triggerConfig"`
		Conditions    string `json:"conditions"`
		Actions       string `json:"actions"`
		IsEnabled     *bool  `json:"isEnabled"`
	}
	if err := readJSON(r, &body); err != nil || body.Name == "" || body.Trigger == "" || body.Actions == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "name, trigger, and actions are required"})
		return
	}

	isEnabled := true
	if body.IsEnabled != nil {
		isEnabled = *body.IsEnabled
	}

	id := uuid.New().String()
	now := time.Now().UTC()
	_, err := database.Exec(
		`INSERT INTO automation_rules (id, board_id, name, trigger, trigger_config, conditions, actions, is_enabled, run_count, created_at, updated_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
		id, boardID, body.Name, body.Trigger,
		sql.NullString{String: body.TriggerConfig, Valid: body.TriggerConfig != ""},
		sql.NullString{String: body.Conditions, Valid: body.Conditions != ""},
		body.Actions, isEnabled, 0, now, now)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]string{"id": id})
}

func boardAutomationRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	autoID := parts[3]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	switch r.Method {
	case http.MethodPatch:
		var body struct {
			Name          string `json:"name"`
			Trigger       string `json:"trigger"`
			TriggerConfig string `json:"triggerConfig"`
			Conditions    string `json:"conditions"`
			Actions       string `json:"actions"`
			IsEnabled     *bool  `json:"isEnabled"`
		}
		if err := readJSON(r, &body); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid JSON"})
			return
		}

		sets := []string{}
		args := []interface{}{}
		argN := 1
		if body.Name != "" {
			sets = append(sets, fmt.Sprintf("name = $%d", argN))
			args = append(args, body.Name)
			argN++
		}
		if body.Trigger != "" {
			sets = append(sets, fmt.Sprintf("trigger = $%d", argN))
			args = append(args, body.Trigger)
			argN++
		}
		if body.TriggerConfig != "" {
			sets = append(sets, fmt.Sprintf("trigger_config = $%d", argN))
			args = append(args, body.TriggerConfig)
			argN++
		}
		if body.Conditions != "" {
			sets = append(sets, fmt.Sprintf("conditions = $%d", argN))
			args = append(args, body.Conditions)
			argN++
		}
		if body.Actions != "" {
			sets = append(sets, fmt.Sprintf("actions = $%d", argN))
			args = append(args, body.Actions)
			argN++
		}
		if body.IsEnabled != nil {
			sets = append(sets, fmt.Sprintf("is_enabled = $%d", argN))
			args = append(args, *body.IsEnabled)
			argN++
		}
		if len(sets) == 0 {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "No fields to update"})
			return
		}
		sets = append(sets, fmt.Sprintf("updated_at = $%d", argN))
		args = append(args, time.Now().UTC())
		argN++
		args = append(args, autoID)

		database.Exec(
			fmt.Sprintf("UPDATE automation_rules SET %s WHERE id = $%d", strings.Join(sets, ", "), argN),
			args...)
		writeJSON(w, http.StatusOK, map[string]string{"message": "Automation updated"})

	case http.MethodDelete:
		database.Exec("DELETE FROM automation_rules WHERE id = $1 AND board_id = $2", autoID, boardID)
		writeJSON(w, http.StatusOK, map[string]string{"message": "Automation deleted"})
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

func boardAutomationRunRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	autoID := parts[3]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	var autoName, actionsJSON string
	err := database.QueryRow(
		"SELECT name, actions FROM automation_rules WHERE id = $1 AND board_id = $2",
		autoID, boardID).Scan(&autoName, &actionsJSON)
	if err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "Automation not found"})
		return
	}

	var actions []map[string]interface{}
	if err := json.Unmarshal([]byte(actionsJSON), &actions); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Failed to parse actions"})
		return
	}

	now := time.Now().UTC()
	for _, action := range actions {
		actionType, _ := action["type"].(string)
		switch actionType {
		case "add_label":
			labelID, _ := action["labelId"].(string)
			cardID, _ := action["cardId"].(string)
			database.Exec("INSERT INTO card_labels (card_id, label_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", cardID, labelID)
		case "remove_label":
			labelID, _ := action["labelId"].(string)
			cardID, _ := action["cardId"].(string)
			database.Exec("DELETE FROM card_labels WHERE card_id = $1 AND label_id = $2", cardID, labelID)
		case "move_card":
			cardID, _ := action["cardId"].(string)
			listID, _ := action["listId"].(string)
			database.Exec("UPDATE cards SET list_id = $1, updated_at = $2 WHERE id = $3", listID, now, cardID)
		case "assign_member":
			cardID, _ := action["cardId"].(string)
			assignUserID, _ := action["userId"].(string)
			database.Exec("INSERT INTO card_assignments (card_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", cardID, assignUserID)
		case "create_comment":
			cardID, _ := action["cardId"].(string)
			content, _ := action["content"].(string)
			commentID := uuid.New().String()
			database.Exec("INSERT INTO comments (id, card_id, user_id, content, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6)",
				commentID, cardID, userID, content, now, now)
		case "set_due_date":
			cardID, _ := action["cardId"].(string)
			dueDate, _ := action["dueDate"].(string)
			if t, err := time.Parse(time.RFC3339, dueDate); err == nil {
				database.Exec("UPDATE cards SET due_date = $1, updated_at = $2 WHERE id = $3", t, now, cardID)
			}
		case "mark_complete":
			listID := ""
			err := database.QueryRow(
				"SELECT id FROM lists WHERE board_id = $1 AND title ILIKE '%done%' LIMIT 1", boardID).Scan(&listID)
			if err == nil && listID != "" {
				cardID, _ := action["cardId"].(string)
				database.Exec("UPDATE cards SET list_id = $1, updated_at = $2 WHERE id = $3", listID, now, cardID)
			}
		case "send_notification":
			log.Printf("Automation '%s': notification action triggered", autoName)
		case "create_card":
			listID, _ := action["listId"].(string)
			title, _ := action["title"].(string)
			if listID != "" && title != "" {
				cardID := uuid.New().String()
				database.Exec(
					"INSERT INTO cards (id, list_id, title, position, is_archived, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7)",
					cardID, listID, title, 0, false, now, now)
			}
		}
	}

	database.Exec(
		"UPDATE automation_rules SET run_count = run_count + 1, last_run_at = $1 WHERE id = $2",
		now, autoID)

	logActivity(boardID, "", userID, "ran_automation", fmt.Sprintf("Ran automation '%s'", autoName))
	writeJSON(w, http.StatusOK, map[string]string{"message": "Automation executed"})
}

func boardWebhooksRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	rows, err := database.Query(
		`SELECT id, board_id, url, secret, events, is_enabled, created_at
		 FROM webhooks WHERE board_id = $1 ORDER BY created_at DESC`, boardID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	webhooks := []map[string]interface{}{}
	for rows.Next() {
		var id, bID, url, events string
		var secret sql.NullString
		var isEnabled bool
		var createdAt time.Time
		rows.Scan(&id, &bID, &url, &secret, &events, &isEnabled, &createdAt)
		wh := map[string]interface{}{
			"id": id, "boardId": bID, "url": url, "events": events,
			"isEnabled": isEnabled, "createdAt": createdAt,
		}
		if secret.Valid {
			wh["secret"] = secret.String
		}
		webhooks = append(webhooks, wh)
	}
	writeJSON(w, http.StatusOK, webhooks)
}

func boardWebhookCreateRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	var body struct {
		URL       string `json:"url"`
		Secret    string `json:"secret"`
		Events    string `json:"events"`
		IsEnabled *bool  `json:"isEnabled"`
	}
	if err := readJSON(r, &body); err != nil || body.URL == "" || body.Events == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "url and events are required"})
		return
	}

	isEnabled := true
	if body.IsEnabled != nil {
		isEnabled = *body.IsEnabled
	}

	id := uuid.New().String()
	_, err := database.Exec(
		`INSERT INTO webhooks (id, board_id, url, secret, events, is_enabled, created_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		id, boardID, body.URL,
		sql.NullString{String: body.Secret, Valid: body.Secret != ""},
		body.Events, isEnabled, time.Now().UTC())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]string{"id": id})
}

func boardWebhookDeleteRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	webhookID := parts[3]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	database.Exec("DELETE FROM webhooks WHERE id = $1 AND board_id = $2", webhookID, boardID)
	writeJSON(w, http.StatusOK, map[string]string{"message": "Webhook deleted"})
}

func boardStatsRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	var totalCards int
	database.QueryRow(
		"SELECT COUNT(*) FROM cards c JOIN lists l ON c.list_id = l.id WHERE l.board_id = $1",
		boardID).Scan(&totalCards)

	var completedCards int
	database.QueryRow(
		`SELECT COUNT(*) FROM cards c JOIN lists l ON c.list_id = l.id
		 WHERE l.board_id = $1 AND l.title ILIKE '%done%'`,
		boardID).Scan(&completedCards)

	var inProgressCards int
	database.QueryRow(
		`SELECT COUNT(*) FROM cards c JOIN lists l ON c.list_id = l.id
		 WHERE l.board_id = $1 AND l.title ILIKE '%progress%' AND NOT l.title ILIKE '%done%'`,
		boardID).Scan(&inProgressCards)

	var overdueCards int
	now := time.Now().UTC()
	database.QueryRow(
		`SELECT COUNT(*) FROM cards c JOIN lists l ON c.list_id = l.id
		 WHERE l.board_id = $1 AND c.due_date < $2 AND c.is_archived = false
		 AND NOT l.title ILIKE '%done%'`,
		boardID, now).Scan(&overdueCards)

	type labelStat struct {
		Label string `json:"label"`
		Count int    `json:"count"`
	}
	var cardsByLabel []labelStat
	lblRows, err := database.Query(
		`SELECT bl.name, COUNT(cl.card_id)
		 FROM board_labels bl
		 LEFT JOIN card_labels cl ON bl.id = cl.label_id
		 WHERE bl.board_id = $1
		 GROUP BY bl.name`, boardID)
	if err == nil {
		for lblRows.Next() {
			var name string
			var count int
			lblRows.Scan(&name, &count)
			cardsByLabel = append(cardsByLabel, labelStat{Label: name, Count: count})
		}
		lblRows.Close()
	}

	type memberStat struct {
		Name   string `json:"name"`
		UserID string `json:"userId"`
		Count  int    `json:"count"`
	}
	var cardsByMember []memberStat
	mbrRows, err := database.Query(
		`SELECT u.name, u.id, COUNT(ca.card_id)
		 FROM users u
		 LEFT JOIN card_assignments ca ON u.id = ca.user_id
		 LEFT JOIN cards c ON ca.card_id = c.id
		 LEFT JOIN lists l ON c.list_id = l.id
		 WHERE l.board_id = $1 OR u.id IN (SELECT user_id FROM board_members WHERE board_id = $1)
		 GROUP BY u.name, u.id
		 HAVING COUNT(ca.card_id) > 0`, boardID)
	if err == nil {
		for mbrRows.Next() {
			var name, uid string
			var count int
			mbrRows.Scan(&name, &uid, &count)
			cardsByMember = append(cardsByMember, memberStat{Name: name, UserID: uid, Count: count})
		}
		mbrRows.Close()
	}

	var recentActivities []map[string]interface{}
	actRows, err := database.Query(
		`SELECT a.id, a.card_id, a.user_id, a.action, a.details, a.created_at, u.name
		 FROM activities a LEFT JOIN users u ON a.user_id = u.id
		 WHERE a.board_id = $1 ORDER BY a.created_at DESC LIMIT 10`, boardID)
	if err == nil {
		for actRows.Next() {
			var aID, actUserID, action string
			var createdAt time.Time
			var cardIDNull, detailsNull, userNameNull sql.NullString
			actRows.Scan(&aID, &cardIDNull, &actUserID, &action, &detailsNull, &createdAt, &userNameNull)
			act := map[string]interface{}{
				"id": aID, "userId": actUserID, "action": action, "createdAt": createdAt,
			}
			if cardIDNull.Valid {
				act["cardId"] = cardIDNull.String
			}
			if detailsNull.Valid {
				act["details"] = detailsNull.String
			}
			if userNameNull.Valid {
				act["userName"] = userNameNull.String
			}
			recentActivities = append(recentActivities, act)
		}
		actRows.Close()
	}

	writeJSON(w, http.StatusOK, map[string]interface{}{
		"totalCards":       totalCards,
		"completedCards":   completedCards,
		"cardsInProgress":  inProgressCards,
		"overdueCards":     overdueCards,
		"cardsByLabel":     cardsByLabel,
		"cardsByMember":    cardsByMember,
		"recentActivities": recentActivities,
	})
}

func boardActivitiesRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	rows, err := database.Query(
		`SELECT a.id, a.card_id, a.user_id, a.action, a.details, a.created_at, u.name
		 FROM activities a LEFT JOIN users u ON a.user_id = u.id
		 WHERE a.board_id = $1 ORDER BY a.created_at DESC LIMIT 100`, boardID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	activities := []map[string]interface{}{}
	for rows.Next() {
		var aID, actUserID, action string
		var createdAt time.Time
		var cardIDNull, detailsNull, userNameNull sql.NullString
		rows.Scan(&aID, &cardIDNull, &actUserID, &action, &detailsNull, &createdAt, &userNameNull)
		act := map[string]interface{}{
			"id": aID, "userId": actUserID, "action": action, "createdAt": createdAt,
		}
		if cardIDNull.Valid {
			act["cardId"] = cardIDNull.String
		}
		if detailsNull.Valid {
			act["details"] = detailsNull.String
		}
		if userNameNull.Valid {
			act["userName"] = userNameNull.String
		}
		activities = append(activities, act)
	}
	writeJSON(w, http.StatusOK, activities)
}

func boardWorkloadRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	now := time.Now().UTC()
	weekFromNow := now.AddDate(0, 0, 7)

	rows, err := database.Query(
		`SELECT u.id, u.name, u.email,
		  COUNT(ca.card_id) as total,
		  COUNT(CASE WHEN l.title ILIKE '%done%' THEN 1 END) as completed,
		  COUNT(CASE WHEN l.title ILIKE '%progress%' AND NOT l.title ILIKE '%done%' THEN 1 END) as in_progress,
		  COUNT(CASE WHEN c.due_date < $1 AND c.is_archived = false AND NOT l.title ILIKE '%done%' THEN 1 END) as overdue,
		  COUNT(CASE WHEN c.due_date >= $1 AND c.due_date <= $2 THEN 1 END) as upcoming
		 FROM board_members bm
		 JOIN users u ON bm.user_id = u.id
		 LEFT JOIN card_assignments ca ON u.id = ca.user_id
		 LEFT JOIN cards c ON ca.card_id = c.id
		 LEFT JOIN lists l ON c.list_id = l.id
		 WHERE bm.board_id = $3
		 GROUP BY u.id, u.name, u.email`, now, weekFromNow, boardID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	workloads := []map[string]interface{}{}
	for rows.Next() {
		var uid, name, email string
		var total, completed, inProgress, overdue, upcoming int
		rows.Scan(&uid, &name, &email, &total, &completed, &inProgress, &overdue, &upcoming)

		workloadLevel := "low"
		if inProgress >= 7 {
			workloadLevel = "high"
		} else if inProgress >= 4 {
			workloadLevel = "medium"
		}

		workloads = append(workloads, map[string]interface{}{
			"userId":        uid,
			"name":          name,
			"email":         email,
			"total":         total,
			"completed":     completed,
			"inProgress":    inProgress,
			"overdue":       overdue,
			"upcoming":      upcoming,
			"workloadLevel": workloadLevel,
		})
	}
	writeJSON(w, http.StatusOK, workloads)
}

func boardTimelineRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	rows, err := database.Query(
		`SELECT c.id, c.title, c.description, c.position, c.due_date, c.list_id,
		        l.title as list_title,
		        cf_start.value as start_date,
		        cf_end.value as end_date
		 FROM cards c
		 JOIN lists l ON c.list_id = l.id
		 LEFT JOIN custom_field_values cf_start ON c.id = cf_start.card_id
		 	AND cf_start.field_id IN (SELECT id FROM custom_fields WHERE board_id = $1 AND name ILIKE '%start%')
		 LEFT JOIN custom_field_values cf_end ON c.id = cf_end.card_id
		 	AND cf_end.field_id IN (SELECT id FROM custom_fields WHERE board_id = $1 AND (name ILIKE '%end%' OR name ILIKE '%finish%'))
		 WHERE l.board_id = $1
		 ORDER BY c.position ASC`, boardID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	cards := []map[string]interface{}{}
	for rows.Next() {
		var id, title, listID, listTitle string
		var desc sql.NullString
		var position float64
		var dueDate sql.NullTime
		var startDate, endDate sql.NullString
		rows.Scan(&id, &title, &desc, &position, &dueDate, &listID, &listTitle, &startDate, &endDate)

		card := map[string]interface{}{
			"id": id, "title": title, "description": desc.String,
			"position": position, "listId": listID, "listTitle": listTitle,
		}
		if dueDate.Valid {
			card["dueDate"] = dueDate.Time
		}
		if startDate.Valid {
			card["startDate"] = startDate.String
		}
		if endDate.Valid {
			card["endDate"] = endDate.String
		}

		deps := []map[string]interface{}{}
		depRows, _ := database.Query(
			`SELECT d.id, d.blocker_id, d.blocked_id, d.type
			 FROM card_dependencies d
			 WHERE d.blocker_id = $1 OR d.blocked_id = $1`, id)
		if depRows != nil {
			for depRows.Next() {
				var dID, blockerID, blockedID, depType string
				depRows.Scan(&dID, &blockerID, &blockedID, &depType)
				deps = append(deps, map[string]interface{}{
					"id": dID, "blockerId": blockerID, "blockedId": blockedID, "type": depType,
				})
			}
			depRows.Close()
		}
		card["dependencies"] = deps

		cards = append(cards, card)
	}
	writeJSON(w, http.StatusOK, cards)
}

func extractCardID(path string) string {
	parts := pathParts(path)
	for i, p := range parts {
		if p == "cards" && i+1 < len(parts) {
			return parts[i+1]
		}
	}
	return ""
}

func getBoardIDForCard(cardID string) string {
	var boardID string
	err := database.QueryRow(
		"SELECT l.board_id FROM lists l JOIN cards c ON c.list_id = l.id WHERE c.id = $1",
		cardID).Scan(&boardID)
	if err != nil {
		return ""
	}
	return boardID
}

func workspacesRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	switch r.Method {
	case http.MethodGet:
		rows, err := database.Query(
			`SELECT DISTINCT w.id, w.name, w.description, w.color, w.icon, w.owner_id, w.created_at,
			    COALESCE(wm.role, 'guest') as role
			 FROM workspaces w
			 LEFT JOIN workspace_members wm ON w.id = wm.workspace_id AND wm.user_id = $1
			 WHERE w.is_active = true AND (
			    wm.user_id = $1
			    OR EXISTS (
			        SELECT 1 FROM boards b
			        JOIN board_members bm ON b.id = bm.board_id
			        WHERE b.workspace_id = w.id AND bm.user_id = $1
			    )
			 )
			 ORDER BY w.created_at DESC`, userID)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		defer rows.Close()

		workspaces := []map[string]interface{}{}
		for rows.Next() {
			var id, name, ownerID, role string
			var createdAt time.Time
			var descNull, colorNull, iconNull sql.NullString
			if err := rows.Scan(&id, &name, &descNull, &colorNull, &iconNull, &ownerID, &createdAt, &role); err != nil {
				continue
			}
			workspaces = append(workspaces, map[string]interface{}{
				"id": id, "name": name, "description": descNull.String,
				"color": colorNull.String, "icon": iconNull.String,
				"ownerId": ownerID, "createdAt": createdAt, "role": role,
			})
		}
		writeJSON(w, http.StatusOK, workspaces)

	case http.MethodPost:
		var body struct {
			Name        string `json:"name"`
			Description string `json:"description"`
			Color       string `json:"color"`
			Icon        string `json:"icon"`
		}
		if err := readJSON(r, &body); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid JSON"})
			return
		}
		if body.Name == "" {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Name is required"})
			return
		}

		workspaceID := uuid.New().String()
		now := time.Now().UTC()

		tx, err := database.Begin()
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		defer tx.Rollback()

		_, err = tx.Exec(
			`INSERT INTO workspaces (id, name, description, color, icon, owner_id, is_active, created_at)
			 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
			workspaceID, body.Name,
			sql.NullString{String: body.Description, Valid: body.Description != ""},
			sql.NullString{String: body.Color, Valid: body.Color != ""},
			sql.NullString{String: body.Icon, Valid: body.Icon != ""},
			userID, true, now)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}

		_, err = tx.Exec(
			`INSERT INTO workspace_members (id, workspace_id, user_id, role, joined_at)
			 VALUES ($1, $2, $3, $4, $5)`,
			uuid.New().String(), workspaceID, userID, "owner", now)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}

		if err := tx.Commit(); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}

		writeJSON(w, http.StatusCreated, map[string]interface{}{
			"id": workspaceID, "name": body.Name,
			"description": body.Description, "color": body.Color,
			"icon": body.Icon, "ownerId": userID, "createdAt": now,
		})
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

func workspaceRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	workspaceID := getWorkspaceIDFromPath(r.URL.Path)

	if !checkWorkspaceAccess(workspaceID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	switch r.Method {
	case http.MethodGet:
		var id, name, ownerID string
		var desc, color, icon sql.NullString
		var isActive bool
		var createdAt time.Time
		err := database.QueryRow(
			`SELECT id, name, description, color, icon, owner_id, is_active, created_at
			 FROM workspaces WHERE id = $1`, workspaceID,
		).Scan(&id, &name, &desc, &color, &icon, &ownerID, &isActive, &createdAt)
		if err != nil {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Workspace not found"})
			return
		}

		var memberCount, boardCount int
		database.QueryRow("SELECT COUNT(*) FROM workspace_members WHERE workspace_id = $1", workspaceID).Scan(&memberCount)
		database.QueryRow("SELECT COUNT(*) FROM boards WHERE workspace_id = $1", workspaceID).Scan(&boardCount)

		writeJSON(w, http.StatusOK, map[string]interface{}{
			"id": id, "name": name, "description": desc.String,
			"color": color.String, "icon": icon.String,
			"ownerId": ownerID, "isActive": isActive,
			"createdAt": createdAt, "memberCount": memberCount,
			"boardCount": boardCount,
		})

	case http.MethodPatch:
		if !checkWorkspaceRole(workspaceID, userID, "admin") {
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "Admin access required"})
			return
		}

		var body map[string]interface{}
		if err := readJSON(r, &body); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid JSON"})
			return
		}

		sets := []string{}
		args := []interface{}{}
		argN := 1
		for _, field := range []string{"name", "description", "color", "icon"} {
			if v, ok := body[field]; ok {
				sets = append(sets, fmt.Sprintf("%s = $%d", field, argN))
				args = append(args, v)
				argN++
			}
		}
		if len(sets) == 0 {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "No fields to update"})
			return
		}
		args = append(args, workspaceID)

		_, err := database.Exec(
			fmt.Sprintf("UPDATE workspaces SET %s WHERE id = $%d", strings.Join(sets, ", "), argN),
			args...)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"message": "Workspace updated"})

	case http.MethodDelete:
		if !checkWorkspaceRole(workspaceID, userID, "owner") {
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "Owner access required"})
			return
		}

		tx, err := database.Begin()
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		defer tx.Rollback()

		tx.Exec("DELETE FROM workspace_members WHERE workspace_id = $1", workspaceID)

		boardRows, _ := tx.Query("SELECT id FROM boards WHERE workspace_id = $1", workspaceID)
		if boardRows != nil {
			for boardRows.Next() {
				var bID string
				boardRows.Scan(&bID)
				tx.Exec("DELETE FROM card_dependencies WHERE blocker_id IN (SELECT c.id FROM cards c JOIN lists l ON c.list_id = l.id WHERE l.board_id = $1)", bID)
				tx.Exec("DELETE FROM card_dependencies WHERE blocked_id IN (SELECT c.id FROM cards c JOIN lists l ON c.list_id = l.id WHERE l.board_id = $1)", bID)
				tx.Exec("DELETE FROM activities WHERE board_id = $1", bID)
				tx.Exec("DELETE FROM board_members WHERE board_id = $1", bID)
				tx.Exec("DELETE FROM lists WHERE board_id = $1", bID)
				tx.Exec("DELETE FROM board_labels WHERE board_id = $1", bID)
				tx.Exec("DELETE FROM automation_rules WHERE board_id = $1", bID)
				tx.Exec("DELETE FROM webhooks WHERE board_id = $1", bID)
				tx.Exec("DELETE FROM documents WHERE board_id = $1", bID)
				tx.Exec("DELETE FROM custom_fields WHERE board_id = $1", bID)
				tx.Exec("DELETE FROM sprints WHERE board_id = $1", bID)
				tx.Exec("DELETE FROM boards WHERE id = $1", bID)
			}
			boardRows.Close()
		}

		tx.Exec("UPDATE workspaces SET is_active = false WHERE id = $1", workspaceID)

		if err := tx.Commit(); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"message": "Workspace deleted"})
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

func workspaceMembersRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	workspaceID := getWorkspaceIDFromPath(r.URL.Path)

	if !checkWorkspaceAccess(workspaceID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	rows, err := database.Query(
		`SELECT wm.id, wm.user_id, wm.role, wm.joined_at, u.name, u.email, u.avatar
		 FROM workspace_members wm
		 JOIN users u ON wm.user_id = u.id
		 WHERE wm.workspace_id = $1
		 ORDER BY wm.joined_at ASC`, workspaceID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	members := []map[string]interface{}{}
	for rows.Next() {
		var id, uid, role, name, email string
		var joinedAt time.Time
		var avatar sql.NullString
		rows.Scan(&id, &uid, &role, &joinedAt, &name, &email, &avatar)
		m := map[string]interface{}{
			"id": id, "userId": uid, "role": role,
			"joinedAt": joinedAt, "name": name, "email": email,
		}
		if avatar.Valid {
			m["avatar"] = avatar.String
		}
		members = append(members, m)
	}
	writeJSON(w, http.StatusOK, members)
}

func workspaceMemberAddRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	workspaceID := getWorkspaceIDFromPath(r.URL.Path)

	if !checkWorkspaceRole(workspaceID, userID, "admin") {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Admin access required"})
		return
	}

	var body struct {
		Email string `json:"email"`
		Role  string `json:"role"`
	}
	if err := readJSON(r, &body); err != nil || body.Email == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "email is required"})
		return
	}
	if body.Role == "" {
		body.Role = "member"
	}

	var targetUserID string
	err := database.QueryRow("SELECT id FROM users WHERE email = $1", body.Email).Scan(&targetUserID)
	if err != nil {
		invitationID := uuid.New().String()
		invToken := uuid.New().String()
		_, err := database.Exec(
			`INSERT INTO workspace_invitations (id, workspace_id, email, token, role, invited_by, status, created_at)
			 VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7)`,
			invitationID, workspaceID, body.Email, invToken, body.Role, userID, time.Now().UTC())
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"message": "Invitation sent", "id": invitationID})
		return
	}

	_, err = database.Exec(
		`INSERT INTO workspace_members (id, workspace_id, user_id, role, joined_at)
		 VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
		uuid.New().String(), workspaceID, targetUserID, body.Role, time.Now().UTC())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"message": "Member added"})
}

func workspaceMemberRemoveRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	workspaceID := getWorkspaceIDFromPath(r.URL.Path)
	parts := pathParts(r.URL.Path)
	memberID := parts[len(parts)-1]

	if !checkWorkspaceRole(workspaceID, userID, "admin") {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Admin access required"})
		return
	}

	var memberUserID, memberRole string
	err := database.QueryRow(
		"SELECT user_id, role FROM workspace_members WHERE id = $1 AND workspace_id = $2",
		memberID, workspaceID).Scan(&memberUserID, &memberRole)
	if err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "Member not found"})
		return
	}
	if memberRole == "owner" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Cannot remove owner"})
		return
	}

	tx, err := database.Begin()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer tx.Rollback()

	tx.Exec("DELETE FROM workspace_members WHERE id = $1 AND workspace_id = $2", memberID, workspaceID)
	tx.Exec(`DELETE FROM board_members WHERE user_id = $1 AND board_id IN (SELECT id FROM boards WHERE workspace_id = $2)`,
		memberUserID, workspaceID)

	if err := tx.Commit(); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "Member removed"})
}

func workspaceMemberUpdateRoleRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	workspaceID := getWorkspaceIDFromPath(r.URL.Path)
	parts := pathParts(r.URL.Path)
	memberID := parts[len(parts)-1]

	if !checkWorkspaceRole(workspaceID, userID, "admin") {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Admin access required"})
		return
	}

	var body struct {
		Role string `json:"role"`
	}
	if err := readJSON(r, &body); err != nil || body.Role == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "role is required"})
		return
	}

	var memberRole string
	err := database.QueryRow(
		"SELECT role FROM workspace_members WHERE id = $1 AND workspace_id = $2",
		memberID, workspaceID).Scan(&memberRole)
	if err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "Member not found"})
		return
	}
	if memberRole == "owner" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Cannot change owner role"})
		return
	}
	if body.Role == "owner" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Cannot promote to owner"})
		return
	}

	_, err = database.Exec(
		"UPDATE workspace_members SET role = $1 WHERE id = $2 AND workspace_id = $3",
		body.Role, memberID, workspaceID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "Role updated"})
}

func workspaceInviteLinkRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	workspaceID := getWorkspaceIDFromPath(r.URL.Path)

	if !checkWorkspaceRole(workspaceID, userID, "admin") {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Admin access required"})
		return
	}

	token := uuid.New().String()
	_, err := database.Exec(
		"UPDATE workspaces SET invite_token = $1 WHERE id = $2",
		token, workspaceID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{
		"inviteUrl": fmt.Sprintf("/workspaces/%s/join?token=%s", workspaceID, token),
		"token":     token,
	})
}

func workspaceInviteLinkGetRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	workspaceID := getWorkspaceIDFromPath(r.URL.Path)

	if !checkWorkspaceAccess(workspaceID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	var token sql.NullString
	err := database.QueryRow("SELECT invite_token FROM workspaces WHERE id = $1", workspaceID).Scan(&token)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	link := ""
	if token.Valid && token.String != "" {
		link = fmt.Sprintf("/workspaces/%s/join?token=%s", workspaceID, token.String)
	}
	writeJSON(w, http.StatusOK, map[string]string{"link": link, "token": token.String})
}

func workspaceInvitationsRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	workspaceID := getWorkspaceIDFromPath(r.URL.Path)

	if !checkWorkspaceRole(workspaceID, userID, "admin") {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Admin access required"})
		return
	}

	rows, err := database.Query(
		`SELECT id, email, role, status, created_at FROM workspace_invitations WHERE workspace_id = $1 ORDER BY created_at DESC`,
		workspaceID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	invitations := []map[string]interface{}{}
	for rows.Next() {
		var id, email, role, status string
		var createdAt sql.NullTime
		rows.Scan(&id, &email, &role, &status, &createdAt)
		inv := map[string]interface{}{
			"id": id, "email": email, "role": role, "status": status,
		}
		if createdAt.Valid {
			inv["createdAt"] = createdAt.Time
		}
		invitations = append(invitations, inv)
	}
	writeJSON(w, http.StatusOK, invitations)
}

func workspaceJoinByTokenRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)

	var body struct {
		Token string `json:"token"`
	}
	if err := readJSON(r, &body); err != nil || body.Token == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "token is required"})
		return
	}

	var workspaceID, wsName string
	err := database.QueryRow(
		"SELECT id, name FROM workspaces WHERE invite_token = $1 AND is_active = true",
		body.Token).Scan(&workspaceID, &wsName)
	if err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "Invalid or expired invite link"})
		return
	}

	_, err = database.Exec(
		`INSERT INTO workspace_members (id, workspace_id, user_id, role, joined_at)
		 VALUES ($1, $2, $3, 'member', $4) ON CONFLICT DO NOTHING`,
		uuid.New().String(), workspaceID, userID, time.Now().UTC())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, map[string]interface{}{
		"message":     "Joined workspace",
		"workspaceId": workspaceID,
		"name":        wsName,
	})
}

func workspaceJoinRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	workspaceID := getWorkspaceIDFromPath(r.URL.Path)

	var body struct {
		Token string `json:"token"`
	}
	if err := readJSON(r, &body); err != nil || body.Token == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "token is required"})
		return
	}

	var wsName string
	err := database.QueryRow(
		"SELECT name FROM workspaces WHERE id = $1 AND invite_token = $2 AND is_active = true",
		workspaceID, body.Token).Scan(&wsName)
	if err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "Invalid invite link"})
		return
	}

	_, err = database.Exec(
		`INSERT INTO workspace_members (id, workspace_id, user_id, role, joined_at)
		 VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
		uuid.New().String(), workspaceID, userID, "member", time.Now().UTC())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{
		"message":     "Joined workspace",
		"workspaceId": workspaceID,
		"name":        wsName,
	})
}

func workspaceBoardsRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	workspaceID := getWorkspaceIDFromPath(r.URL.Path)

	if !checkWorkspaceRole(workspaceID, userID, "member") {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	rows, err := database.Query(
		`SELECT b.id, b.title, b.description, b.background, b.visibility, b.created_at, b.updated_at
		 FROM boards b
		 WHERE b.workspace_id = $1
		 ORDER BY b.created_at DESC`, workspaceID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	boards := []map[string]interface{}{}
	for rows.Next() {
		var id, title, visibility string
		var desc, bg sql.NullString
		var createdAt, updatedAt time.Time
		rows.Scan(&id, &title, &desc, &bg, &visibility, &createdAt, &updatedAt)
		boards = append(boards, map[string]interface{}{
			"id": id, "title": title, "description": desc.String,
			"background": bg.String, "visibility": visibility,
			"createdAt": createdAt, "updatedAt": updatedAt,
		})
	}
	writeJSON(w, http.StatusOK, boards)
}

func workspaceBoardCreateRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	workspaceID := getWorkspaceIDFromPath(r.URL.Path)

	if !checkWorkspaceRole(workspaceID, userID, "member") {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	var body struct {
		Title       string `json:"title"`
		Description string `json:"description"`
		Background  string `json:"background"`
	}
	if err := readJSON(r, &body); err != nil || body.Title == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Title is required"})
		return
	}

	boardID := uuid.New().String()
	now := time.Now().UTC()

	tx, err := database.Begin()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer tx.Rollback()

	_, err = tx.Exec(
		`INSERT INTO boards (id, title, description, background, visibility, owner_id, workspace_id, is_template, created_at, updated_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
		boardID, body.Title,
		sql.NullString{String: body.Description, Valid: body.Description != ""},
		sql.NullString{String: body.Background, Valid: body.Background != ""},
		"private", userID,
		sql.NullString{String: workspaceID, Valid: workspaceID != ""},
		false, now, now)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	_, err = tx.Exec(
		`INSERT INTO board_members (id, board_id, user_id, role, joined_at)
		 VALUES ($1, $2, $3, $4, $5)`,
		uuid.New().String(), boardID, userID, "admin", now)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	defaultLists := []struct {
		Title string
		Pos   float64
	}{
		{"To Do", 0}, {"In Progress", 65536}, {"Done", 131072},
	}
	for _, l := range defaultLists {
		_, err = tx.Exec(
			`INSERT INTO lists (id, board_id, title, position, created_at, updated_at)
			 VALUES ($1, $2, $3, $4, $5, $6)`,
			uuid.New().String(), boardID, l.Title, l.Pos, now, now)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
	}

	defaultLabels := []struct{ Name, Color string }{
		{"Urgent", "#ef4444"}, {"Medium", "#f59e0b"}, {"Low", "#22c55e"}, {"Info", "#3b82f6"},
	}
	for _, lb := range defaultLabels {
		_, err = tx.Exec(
			`INSERT INTO board_labels (id, board_id, name, color)
			 VALUES ($1, $2, $3, $4)`,
			uuid.New().String(), boardID, lb.Name, lb.Color)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
	}

	if err := tx.Commit(); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusCreated, map[string]string{"id": boardID})
}

func cardFeedbackRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	cardID := parts[3]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	var body struct {
		Type    string `json:"type"`
		Message string `json:"message"`
	}
	if err := readJSON(r, &body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid JSON"})
		return
	}

	validTypes := map[string]bool{"comment": true, "issue": true, "approval": true, "rejection": true}
	if !validTypes[body.Type] {
		body.Type = "comment"
	}

	if body.Type == "rejection" && body.Message == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Rejection must include a message"})
		return
	}

	if body.Message == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Message is required"})
		return
	}

	commentID := uuid.New().String()
	_, err := database.Exec(
		`INSERT INTO comments (id, card_id, author_id, content, type, created_at)
		 VALUES ($1, $2, $3, $4, $5, $6)`,
		commentID, cardID, userID, body.Message, body.Type, time.Now().UTC())
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	actionMap := map[string]string{
		"comment": "added_comment", "issue": "reported_issue",
		"approval": "approved_card", "rejection": "rejected_card",
	}
	detailsMap := map[string]string{
		"comment": "Added feedback", "issue": "Reported an issue",
		"approval": "Approved task", "rejection": "Rejected task",
	}
	logActivity(boardID, cardID, userID, actionMap[body.Type], detailsMap[body.Type])

	writeJSON(w, http.StatusOK, map[string]string{"id": commentID, "message": "Feedback submitted"})
}

func cardUatStatusRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)
	parts := pathParts(r.URL.Path)
	boardID := parts[1]
	cardID := parts[3]

	if !checkBoardAccess(boardID, userID) {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Access denied"})
		return
	}

	role := getBoardMemberRole(boardID, userID)
	if role == "guest" || role == "viewer" {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Insufficient permissions"})
		return
	}

	var body struct {
		Status string `json:"status"`
	}
	if err := readJSON(r, &body); err != nil || body.Status == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "status is required"})
		return
	}

	validStatuses := map[string]bool{"pending": true, "in_test": true, "approved": true, "rejected": true}
	if !validStatuses[body.Status] {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid status. Use: pending, in_test, approved, rejected"})
		return
	}

	_, err := database.Exec("UPDATE cards SET uat_status = $1 WHERE id = $2", body.Status, cardID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	logActivity(boardID, cardID, userID, "updated_uat_status", fmt.Sprintf("Set UAT status to %s", body.Status))
	writeJSON(w, http.StatusOK, map[string]string{"message": "UAT status updated", "status": body.Status})
}

func portalBoardsRoute(w http.ResponseWriter, r *http.Request) {
	userID := getUserID(r)

	rows, err := database.Query(
		`SELECT b.id, b.title, b.description, b.background, b.visibility, b.created_at,
		        bm.role as board_role, w.name as workspace_name
		 FROM boards b
		 JOIN board_members bm ON b.id = bm.board_id
		 LEFT JOIN workspaces w ON b.workspace_id = w.id
		 WHERE bm.user_id = $1 AND bm.role = 'client'
		 ORDER BY b.updated_at DESC`, userID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	defer rows.Close()

	boards := []map[string]interface{}{}
	for rows.Next() {
		var id, title, visibility, boardRole string
		var desc, bg, wsName sql.NullString
		var createdAt time.Time
		rows.Scan(&id, &title, &desc, &bg, &visibility, &createdAt, &boardRole, &wsName)
		boards = append(boards, map[string]interface{}{
			"id": id, "title": title, "description": desc.String,
			"background": bg.String, "visibility": visibility,
			"createdAt": createdAt, "boardRole": boardRole,
			"workspaceName": wsName.String,
		})
	}
	writeJSON(w, http.StatusOK, boards)
}

func init() {
	log.SetFlags(log.LstdFlags | log.Lshortfile)
}
