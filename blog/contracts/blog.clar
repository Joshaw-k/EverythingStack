;; Simple Blog Smart Contract in Clarity

;; Define constants
(define-constant contract-owner tx-sender)
(define-constant err-owner-only (err u100))
(define-constant err-not-found (err u101))
(define-constant err-unauthorized (err u102))
(define-constant err-invalid-input (err u103))

;; Define data variables
(define-data-var next-post-id uint u1)
(define-data-var blog-title (string-ascii 100) "My Blockchain Blog")

;; Define data maps
(define-map posts
  { post-id: uint }
  {
    title: (string-ascii 100),
    content: (string-ascii 1000),
    author: principal,
    timestamp: uint,
    published: bool
  }
)

(define-map post-authors
  { author: principal }
  { post-count: uint }
)

;; Read-only functions

;; Get blog owner
(define-read-only (get-blog-owner)
  contract-owner
)

;; Get blog title
(define-read-only (get-blog-title)
  (var-get blog-title)
)

;; Get total number of posts
(define-read-only (get-total-posts)
  (- (var-get next-post-id) u1)
)

;; Get post by ID
(define-read-only (get-post (post-id uint))
  (map-get? posts { post-id: post-id })
)

;; Get author's post count
(define-read-only (get-author-post-count (author principal))
  (default-to 
    { post-count: u0 }
    (map-get? post-authors { author: author })
  )
)

;; Check if post exists
(define-read-only (post-exists (post-id uint))
  (is-some (map-get? posts { post-id: post-id }))
)

;; Get all published posts (returns list of post IDs)
(define-read-only (get-published-posts)
  (filter is-published-post (list u1 u2 u3 u4 u5 u6 u7 u8 u9 u10))
)

;; Helper function to check if post is published
(define-read-only (is-published-post (post-id uint))
  (match (map-get? posts { post-id: post-id })
    post (get published post)
    false
  )
)

;; Public functions

;; Create a new blog post
(define-public (create-post (title (string-ascii 100)) (content (string-ascii 1000)))
  (let
    (
      (post-id (var-get next-post-id))
      (current-time stacks-block-height)
    )
    ;; Validate input
    (asserts! (> (len title) u0) err-invalid-input)
    (asserts! (> (len content) u0) err-invalid-input)
    
    ;; Create the post
    (map-set posts
      { post-id: post-id }
      {
        title: title,
        content: content,
        author: tx-sender,
        timestamp: current-time,
        published: true
      }
    )
    
    ;; Update author's post count
    (let
      (
        (current-count (get post-count (get-author-post-count tx-sender)))
      )
      (map-set post-authors
        { author: tx-sender }
        { post-count: (+ current-count u1) }
      )
    )
    
    ;; Increment next post ID
    (var-set next-post-id (+ post-id u1))
    
    ;; Return the new post ID
    (ok post-id)
  )
)

;; Update existing post (only by author)
(define-public (update-post (post-id uint) (title (string-ascii 100)) (content (string-ascii 1000)))
(begin
    ;; Validate input
    (asserts! (> post-id u0) err-invalid-input)
  (let
    (
      (post (unwrap! (map-get? posts { post-id: post-id }) err-not-found))
    )
    ;; Check if caller is the author
    (asserts! (is-eq tx-sender (get author post)) err-unauthorized)
    
    ;; Validate input
    (asserts! (> (len title) u0) err-invalid-input)
    (asserts! (> (len content) u0) err-invalid-input)
    
    ;; Update the post
    (map-set posts
      { post-id: post-id }
      (merge post {
        title: title,
        content: content,
        timestamp: stacks-block-height 
      })
    )
    
    (ok true)
  ))
)

;; Toggle post publication status (only by author)
(define-public (toggle-post-visibility (post-id uint))
(begin
    ;; Validate input
    (asserts! (> post-id u0) err-invalid-input)
  (let
    (
      (post (unwrap! (map-get? posts { post-id: post-id }) err-not-found))
    )
    ;; Check if caller is the author
    (asserts! (is-eq tx-sender (get author post)) err-unauthorized)
    
    ;; Toggle published status
    (map-set posts
      { post-id: post-id }
      (merge post {
        published: (not (get published post))
      })
    )
    
    (ok (not (get published post)))
  ))
)

;; Delete post (only by author or contract owner)
(define-public (delete-post (post-id uint))
(begin
    ;; Validate input
    (asserts! (> post-id u0) err-invalid-input)
  (let
    (
      (post (unwrap! (map-get? posts { post-id: post-id }) err-not-found))
    )
    ;; Check if caller is the author or contract owner
    (asserts! 
      (or 
        (is-eq tx-sender (get author post))
        (is-eq tx-sender contract-owner)
      ) 
      err-unauthorized
    )
    
    ;; Delete the post
    (map-delete posts { post-id: post-id })
    
    ;; Update author's post count
    (let
      (
        (current-count (get post-count (get-author-post-count (get author post))))
      )
      (if (> current-count u0)
        (map-set post-authors
          { author: (get author post) }
          { post-count: (- current-count u1) }
        )
        true
      )
    )
    
    (ok true)
  ))
)

;; Update blog title (only contract owner)
(define-public (set-blog-title (new-title (string-ascii 100)))
  (begin
    (asserts! (is-eq tx-sender contract-owner) err-owner-only)
    (asserts! (> (len new-title) u0) err-invalid-input)
    (var-set blog-title new-title)
    (ok true)
  )
)

;; Initialize contract (can be called once by owner)
(define-public (initialize-blog (title (string-ascii 100)))
  (begin
    (asserts! (is-eq tx-sender contract-owner) err-owner-only)
    (asserts! (> (len title) u0) err-invalid-input)
    (var-set blog-title title)
    (ok true)
  )
)