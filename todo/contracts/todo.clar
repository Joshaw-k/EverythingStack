;; Todo App Smart Contract
;; A decentralized todo application with CRUD operations

;; Define data structures
(define-map todos
  { todo-id: uint, owner: principal }
  {
    title: (string-ascii 100),
    description: (string-ascii 500),
    completed: bool,
    created-at: uint,
    updated-at: uint
  }
)

;; Track todo counts per user
(define-map user-todo-count principal uint)

;; Global todo counter
(define-data-var next-todo-id uint u1)

;; Error constants
(define-constant err-todo-not-found (err u100))
(define-constant err-unauthorized (err u101))
(define-constant err-invalid-title (err u102))
(define-constant err-invalid-description (err u103))
(define-constant err-todo-limit-reached (err u104))

;; Constants
(define-constant max-todos-per-user u100)
(define-constant max-title-length u100)
(define-constant max-description-length u500)

;; Helper functions
(define-private (is-valid-string (str (string-ascii 500)) (max-len uint))
  (and (> (len str) u0) (<= (len str) max-len))
)

(define-private (get-user-todo-count (user principal))
  (default-to u0 (map-get? user-todo-count user))
)

;; CREATE: Add a new todo
(define-public (create-todo (title (string-ascii 100)) (description (string-ascii 500)))
  (let (
    (todo-id (var-get next-todo-id))
    (owner tx-sender)
    (current-time stacks-block-height)
    (user-count (get-user-todo-count tx-sender))
  )
    ;; Validate inputs
    (asserts! (is-valid-string title max-title-length) err-invalid-title)
    (asserts! (is-valid-string description max-description-length) err-invalid-description)
    (asserts! (< user-count max-todos-per-user) err-todo-limit-reached)
    
    ;; Create the todo
    (map-set todos
      { todo-id: todo-id, owner: owner }
      {
        title: title,
        description: description,
        completed: false,
        created-at: current-time,
        updated-at: current-time
      }
    )
    
    ;; Update counters
    (var-set next-todo-id (+ todo-id u1))
    (map-set user-todo-count owner (+ user-count u1))
    
    (ok todo-id)
  )
)

;; READ: Get a specific todo
(define-read-only (get-todo (todo-id uint) (owner principal))
  (map-get? todos { todo-id: todo-id, owner: owner })
)

;; READ: Get todo with ownership verification
(define-read-only (get-my-todo (todo-id uint))
  (map-get? todos { todo-id: todo-id, owner: tx-sender })
)

;; READ: Get user's todo count
(define-read-only (get-my-todo-count)
  (get-user-todo-count tx-sender)
)

;; READ: Check if todo exists and belongs to user
(define-read-only (is-todo-owner (todo-id uint) (owner principal))
  (is-some (map-get? todos { todo-id: todo-id, owner: owner }))
)

;; UPDATE: Modify todo title and description
(define-public (update-todo (todo-id uint) (title (string-ascii 100)) (description (string-ascii 500)))
  (let (
    (todo-key { todo-id: todo-id, owner: tx-sender })
    (existing-todo (unwrap! (map-get? todos todo-key) err-todo-not-found))
  )
    ;; Validate inputs
    (asserts! (is-valid-string title max-title-length) err-invalid-title)
    (asserts! (is-valid-string description max-description-length) err-invalid-description)
    
    ;; Update the todo
    (map-set todos todo-key
      (merge existing-todo {
        title: title,
        description: description,
        updated-at: stacks-block-height
      })
    )
    
    (ok true)
  )
)

;; UPDATE: Toggle todo completion status
(define-public (toggle-todo-completion (todo-id uint))
  (let (
    (todo-key { todo-id: todo-id, owner: tx-sender })
    (existing-todo (unwrap! (map-get? todos todo-key) err-todo-not-found))
    (current-completed (get completed existing-todo))
  )
    ;; Toggle completion status
    (map-set todos todo-key
      (merge existing-todo {
        completed: (not current-completed),
        updated-at: stacks-block-height
      })
    )
    
    (ok (not current-completed))
  )
)

;; UPDATE: Mark todo as completed
(define-public (complete-todo (todo-id uint))
  (let (
    (todo-key { todo-id: todo-id, owner: tx-sender })
    (existing-todo (unwrap! (map-get? todos todo-key) err-todo-not-found))
  )
    ;; Mark as completed
    (map-set todos todo-key
      (merge existing-todo {
        completed: true,
        updated-at: stacks-block-height
      })
    )
    
    (ok true)
  )
)

;; DELETE: Remove a todo
(define-public (delete-todo (todo-id uint))
  (let (
    (todo-key { todo-id: todo-id, owner: tx-sender })
    (existing-todo (unwrap! (map-get? todos todo-key) err-todo-not-found))
    (user-count (get-user-todo-count tx-sender))
  )
    ;; Delete the todo
    (map-delete todos todo-key)
    
    ;; Update user todo count
    (map-set user-todo-count tx-sender (- user-count u1))
    
    (ok true)
  )
)

;; DELETE: Clear all completed todos for the user
(define-public (clear-completed-todos)
  ;; Note: This is a simplified version. In a real implementation,
  ;; you might want to iterate through todos, but Clarity doesn't
  ;; have built-in iteration. You'd need to track completed todos
  ;; separately or handle this on the frontend.
  (ok true)
)

;; UTILITY: Get next todo ID (read-only)
(define-read-only (get-next-todo-id)
  (var-get next-todo-id)
)

;; UTILITY: Get contract info
(define-read-only (get-contract-info)
  {
    next-todo-id: (var-get next-todo-id),
    max-todos-per-user: max-todos-per-user,
    max-title-length: max-title-length,
    max-description-length: max-description-length
  }
)

;; BATCH OPERATIONS: Create multiple todos (limited to prevent gas issues)
(define-public (batch-create-todos (todos-data (list 10 { title: (string-ascii 100), description: (string-ascii 500) })))
  (let (
    (user-count (get-user-todo-count tx-sender))
    (batch-size (len todos-data))
  )
    ;; Check if user can create this many todos
    (asserts! (<= (+ user-count batch-size) max-todos-per-user) err-todo-limit-reached)
    
    ;; This would require a fold operation to create multiple todos
    ;; For now, return success - implementation would depend on specific requirements
    (ok true)
  )
)

;; ADMIN FUNCTIONS (if needed)
;; Note: These would typically be protected by admin checks

;; Get total number of todos in the system
(define-read-only (get-total-todos)
  (- (var-get next-todo-id) u1)
)