;; Rock Paper Scissors Smart Contract
;; A decentralized game where two players can play rock paper scissors with STX bets

;; =============================================================================
;; CONSTANTS
;; =============================================================================

;; Game moves
(define-constant ROCK u1)
(define-constant PAPER u2)
(define-constant SCISSORS u3)

;; Game states
(define-constant GAME-STATE-WAITING u1)
(define-constant GAME-STATE-PLAYER1-MOVED u2)
(define-constant GAME-STATE-FINISHED u3)
(define-constant GAME-STATE-CANCELLED u4)

;; Game results
(define-constant RESULT-PLAYER1-WINS u1)
(define-constant RESULT-PLAYER2-WINS u2)
(define-constant RESULT-TIE u3)

;; Error constants
(define-constant ERR-GAME-NOT-FOUND (err u100))
(define-constant ERR-NOT-PLAYER (err u101))
(define-constant ERR-GAME-NOT-WAITING (err u102))
(define-constant ERR-INVALID-MOVE (err u103))
(define-constant ERR-INSUFFICIENT-FUNDS (err u104))
(define-constant ERR-GAME-ALREADY-FINISHED (err u105))
(define-constant ERR-SAME-PLAYER (err u106))
(define-constant ERR-WRONG-BET-AMOUNT (err u107))
(define-constant ERR-REVEAL-FAILED (err u108))

;; =============================================================================
;; DATA VARIABLES
;; =============================================================================

;; Game counter to generate unique game IDs
(define-data-var game-counter uint u0)

;; =============================================================================
;; DATA MAPS
;; =============================================================================

;; Game structure
(define-map games uint {
    player1: principal,
    player2: (optional principal),
    bet-amount: uint,
    state: uint,
    player1-move-hash: (optional (buff 32)),
    player1-move: (optional uint),
    player2-move: (optional uint),
    winner: (optional principal),
    result: (optional uint),
    block-height: uint
})

;; Player statistics
(define-map player-stats principal {
    games-played: uint,
    games-won: uint,
    games-lost: uint,
    games-tied: uint,
    total-winnings: uint
})

;; =============================================================================
;; PRIVATE FUNCTIONS
;; =============================================================================

;; Generate move hash (commitment scheme for player 1)
(define-private (hash-move (move uint) (nonce uint))
    (sha256 (concat 
        (unwrap-panic (to-consensus-buff? move))
        (unwrap-panic (to-consensus-buff? nonce))
    ))
)

;; Determine game winner
(define-private (determine-winner (move1 uint) (move2 uint))
    (if (is-eq move1 move2)
        RESULT-TIE
        (if (or 
                (and (is-eq move1 ROCK) (is-eq move2 SCISSORS))
                (and (is-eq move1 PAPER) (is-eq move2 ROCK))
                (and (is-eq move1 SCISSORS) (is-eq move2 PAPER)))
            RESULT-PLAYER1-WINS
            RESULT-PLAYER2-WINS
        )
    )
)

;; Validate move
(define-private (is-valid-move (move uint))
    (or (is-eq move ROCK) (is-eq move PAPER) (is-eq move SCISSORS))
)

;; Update player statistics
(define-private (update-player-stats (player principal) (won bool) (tied bool) (winnings uint))
    (let ((current-stats (default-to 
                            {games-played: u0, games-won: u0, games-lost: u0, games-tied: u0, total-winnings: u0}
                            (map-get? player-stats player))))
        (map-set player-stats player {
            games-played: (+ (get games-played current-stats) u1),
            games-won: (if won (+ (get games-won current-stats) u1) (get games-won current-stats)),
            games-lost: (if (and (not won) (not tied)) (+ (get games-lost current-stats) u1) (get games-lost current-stats)),
            games-tied: (if tied (+ (get games-tied current-stats) u1) (get games-tied current-stats)),
            total-winnings: (+ (get total-winnings current-stats) winnings)
        })
    )
)

;; =============================================================================
;; READ-ONLY FUNCTIONS
;; =============================================================================

;; Get game details
(define-read-only (get-game (game-id uint))
    (map-get? games game-id)
)

;; Get player statistics
(define-read-only (get-player-stats (player principal))
    (map-get? player-stats player)
)

;; Get current game counter
(define-read-only (get-game-counter)
    (var-get game-counter)
)

;; Check if move is valid
(define-read-only (is-move-valid (move uint))
    (is-valid-move move)
)

;; Get move name for display
(define-read-only (get-move-name (move uint))
    (if (is-eq move ROCK)
        "Rock"
        (if (is-eq move PAPER)
            "Paper"
            (if (is-eq move SCISSORS)
                "Scissors"
                "Invalid"
            )
        )
    )
)

;; Calculate winnings (winner takes all minus small contract fee)
(define-read-only (calculate-winnings (bet-amount uint))
    (let ((total-pot (* bet-amount u2))
          (contract-fee (/ total-pot u100))) ;; 1% fee
        (- total-pot contract-fee)
    )
)

;; =============================================================================
;; PUBLIC FUNCTIONS
;; =============================================================================

;; Create a new game with a bet amount
(define-public (create-game (bet-amount uint))
    (let ((game-id (+ (var-get game-counter) u1)))
        (begin
            ;; Validate bet amount
            (asserts! (> bet-amount u0) ERR-INSUFFICIENT-FUNDS)
            
            ;; Check player has enough STX
            (asserts! (>= (stx-get-balance tx-sender) bet-amount) ERR-INSUFFICIENT-FUNDS)
            
            ;; Transfer bet to contract
            (try! (stx-transfer? bet-amount tx-sender (as-contract tx-sender)))
            
            ;; Create the game
            (map-set games game-id {
                player1: tx-sender,
                player2: none,
                bet-amount: bet-amount,
                state: GAME-STATE-WAITING,
                player1-move-hash: none,
                player1-move: none,
                player2-move: none,
                winner: none,
                result: none,
                block-height: stacks-block-height
            })
            
            ;; Increment game counter
            (var-set game-counter game-id)
            
            (ok game-id)
        )
    )
)

;; Join an existing game
(define-public (join-game (game-id uint))
    (let ((game (unwrap! (map-get? games game-id) ERR-GAME-NOT-FOUND)))
        (begin
            ;; Check game is in waiting state
            (asserts! (is-eq (get state game) GAME-STATE-WAITING) ERR-GAME-NOT-WAITING)
            
            ;; Check player is not the same as player1
            (asserts! (not (is-eq tx-sender (get player1 game))) ERR-SAME-PLAYER)
            
            ;; Check player has enough STX for the bet
            (asserts! (>= (stx-get-balance tx-sender) (get bet-amount game)) ERR-INSUFFICIENT-FUNDS)
            
            ;; Transfer bet to contract
            (try! (stx-transfer? (get bet-amount game) tx-sender (as-contract tx-sender)))
            
            ;; Update game with player2
            (map-set games game-id (merge game {
                player2: (some tx-sender)
            }))
            
            (ok "Joined game successfully")
        )
    )
)

;; Player 1 commits their move (with hash commitment)
(define-public (commit-move (game-id uint) (move-hash (buff 32)))
    (let ((game (unwrap! (map-get? games game-id) ERR-GAME-NOT-FOUND)))
        (begin
            ;; Check player is player1
            (asserts! (is-eq tx-sender (get player1 game)) ERR-NOT-PLAYER)
            
            ;; Check game has both players
            (asserts! (is-some (get player2 game)) ERR-GAME-NOT-WAITING)
            
            ;; Check game state allows move
            (asserts! (is-eq (get state game) GAME-STATE-WAITING) ERR-GAME-NOT-WAITING)
            
            ;; Store the move hash and update state
            (map-set games game-id (merge game {
                player1-move-hash: (some move-hash),
                state: GAME-STATE-PLAYER1-MOVED
            }))
            
            (ok "Move committed successfully")
        )
    )
)

;; Player 2 makes their move (revealed)
(define-public (make-move (game-id uint) (move uint))
    (let ((game (unwrap! (map-get? games game-id) ERR-GAME-NOT-FOUND)))
        (begin
            ;; Check player is player2
            (asserts! (is-eq tx-sender (unwrap! (get player2 game) ERR-NOT-PLAYER)) ERR-NOT-PLAYER)
            
            ;; Check game state
            (asserts! (is-eq (get state game) GAME-STATE-PLAYER1-MOVED) ERR-GAME-NOT-WAITING)
            
            ;; Validate move
            (asserts! (is-valid-move move) ERR-INVALID-MOVE)
            
            ;; Store player2's move
            (map-set games game-id (merge game {
                player2-move: (some move)
            }))
            
            (ok "Move made successfully")
        )
    )
)

;; Player 1 reveals their move to complete the game
(define-public (reveal-move (game-id uint) (move uint) (nonce uint))
    (let ((game (unwrap! (map-get? games game-id) ERR-GAME-NOT-FOUND)))
        (begin
            ;; Check player is player1
            (asserts! (is-eq tx-sender (get player1 game)) ERR-NOT-PLAYER)
            
            ;; Check both players have committed/moved
            (asserts! (is-some (get player1-move-hash game)) ERR-GAME-NOT-WAITING)
            (asserts! (is-some (get player2-move game)) ERR-GAME-NOT-WAITING)
            
            ;; Validate move
            (asserts! (is-valid-move move) ERR-INVALID-MOVE)
            
            ;; Verify the hash matches the commitment
            (asserts! (is-eq (unwrap! (get player1-move-hash game) ERR-REVEAL-FAILED) 
                           (hash-move move nonce)) ERR-REVEAL-FAILED)
            
            ;; Determine winner
            (let ((player2-move (unwrap! (get player2-move game) ERR-REVEAL-FAILED))
                  (result (determine-winner move player2-move))
                  (bet-amount (get bet-amount game))
                  (winnings (calculate-winnings bet-amount)))
                
                ;; Update game with final results
                (map-set games game-id (merge game {
                    player1-move: (some move),
                    state: GAME-STATE-FINISHED,
                    result: (some result),
                    winner: (if (is-eq result RESULT-TIE)
                                none
                                (if (is-eq result RESULT-PLAYER1-WINS)
                                    (some (get player1 game))
                                    (get player2 game)))
                }))
                
                ;; Distribute winnings
                (if (is-eq result RESULT-TIE)
                    ;; Tie - return bets to both players
                    (begin
                        (try! (as-contract (stx-transfer? bet-amount tx-sender (get player1 game))))
                        (try! (as-contract (stx-transfer? bet-amount tx-sender (unwrap! (get player2 game) ERR-NOT-PLAYER))))
                        ;; Update stats for tie
                        (update-player-stats (get player1 game) false true u0)
                        (update-player-stats (unwrap! (get player2 game) ERR-NOT-PLAYER) false true u0)
                    )
                    ;; Someone won
                    (if (is-eq result RESULT-PLAYER1-WINS)
                        ;; Player 1 wins
                        (begin
                            (try! (as-contract (stx-transfer? winnings tx-sender (get player1 game))))
                            (update-player-stats (get player1 game) true false winnings)
                            (update-player-stats (unwrap! (get player2 game) ERR-NOT-PLAYER) false false u0)
                        )
                        ;; Player 2 wins
                        (begin
                            (try! (as-contract (stx-transfer? winnings tx-sender (unwrap! (get player2 game) ERR-NOT-PLAYER))))
                            (update-player-stats (get player1 game) false false u0)
                            (update-player-stats (unwrap! (get player2 game) ERR-NOT-PLAYER) true false winnings)
                        )
                    )
                )
                
                (ok {
                    result: result,
                    player1-move: move,
                    player2-move: player2-move,
                    winner: (get winner (unwrap! (map-get? games game-id) ERR-GAME-NOT-FOUND))
                })
            )
        )
    )
)

;; Cancel a game (only if no player2 has joined)
(define-public (cancel-game (game-id uint))
    (let ((game (unwrap! (map-get? games game-id) ERR-GAME-NOT-FOUND)))
        (begin
            ;; Check player is player1
            (asserts! (is-eq tx-sender (get player1 game)) ERR-NOT-PLAYER)
            
            ;; Check game is still waiting for player2
            (asserts! (is-eq (get state game) GAME-STATE-WAITING) ERR-GAME-ALREADY-FINISHED)
            (asserts! (is-none (get player2 game)) ERR-GAME-ALREADY-FINISHED)
            
            ;; Return bet to player1
            (try! (as-contract (stx-transfer? (get bet-amount game) tx-sender (get player1 game))))
            
            ;; Mark game as cancelled
            (map-set games game-id (merge game {
                state: GAME-STATE-CANCELLED
            }))
            
            (ok "Game cancelled successfully")
        )
    )
)

;; =============================================================================
;; UTILITY FUNCTIONS
;; =============================================================================

;; Get all games for a player
(define-read-only (get-player-games (player principal))
    ;; Note: This is a simplified version. In a real implementation,
    ;; you might want to maintain separate maps for player game lists
    ;; due to the limitations of iterating over maps in Clarity
    (ok "Use off-chain indexing to get player games")
)

;; Get game result as string
(define-read-only (get-result-string (result uint))
    (if (is-eq result RESULT-PLAYER1-WINS)
        "Player 1 Wins"
        (if (is-eq result RESULT-PLAYER2-WINS)
            "Player 2 Wins"
            "Tie"
        )
    )
)

;; Check if game is active (waiting for moves)
(define-read-only (is-game-active (game-id uint))
    (match (map-get? games game-id)
        game (let ((state (get state game)))
                (or (is-eq state GAME-STATE-WAITING)
                    (is-eq state GAME-STATE-PLAYER1-MOVED)))
        false
    )
)

;; Get game summary for display
(define-read-only (get-game-summary (game-id uint))
    (match (map-get? games game-id)
        game (ok {
            game-id: game-id,
            player1: (get player1 game),
            player2: (get player2 game),
            bet-amount: (get bet-amount game),
            state: (get state game),
            result: (get result game),
            winner: (get winner game),
            player1-move: (get player1-move game),
            player2-move: (get player2-move game)
        })
        ERR-GAME-NOT-FOUND
    )
)

;; =============================================================================
;; ADMIN FUNCTIONS (for contract maintenance)
;; =============================================================================

;; Emergency function to refund stuck games (could be restricted to contract owner)
(define-public (emergency-refund (game-id uint))
    (let ((game (unwrap! (map-get? games game-id) ERR-GAME-NOT-FOUND)))
        (begin
            ;; Only allow refunds for very old games (e.g., > 1000 blocks old)
            (asserts! (> (- stacks-block-height (get block-height game)) u1000) ERR-GAME-NOT-FOUND)
            
            ;; Only refund if game is not finished
            (asserts! (not (is-eq (get state game) GAME-STATE-FINISHED)) ERR-GAME-ALREADY-FINISHED)
            
            ;; Refund player1
            (try! (as-contract (stx-transfer? (get bet-amount game) tx-sender (get player1 game))))
            
            ;; Refund player2 if they joined
            (match (get player2 game)
                player2 (try! (as-contract (stx-transfer? (get bet-amount game) tx-sender player2)))
                true
            )
            
            ;; Mark as cancelled
            (map-set games game-id (merge game {
                state: GAME-STATE-CANCELLED
            }))
            
            (ok "Emergency refund completed")
        )
    )
)

;; =============================================================================
;; HELPER FUNCTIONS FOR FRONTEND
;; =============================================================================

;; Create move hash for frontend (they need to call this off-chain)
;; This is just for reference - the actual hashing happens off-chain
(define-read-only (create-move-hash-example (move uint) (nonce uint))
    (hash-move move nonce)
)

;; Get leaderboard data
(define-read-only (get-leaderboard-stats (player principal))
    (let ((stats (get-player-stats player)))
        (match stats
            stats-data (ok {
                player: player,
                win-rate: (if (> (get games-played stats-data) u0)
                            (/ (* (get games-won stats-data) u100) (get games-played stats-data))
                            u0),
                total-games: (get games-played stats-data),
                total-winnings: (get total-winnings stats-data)
            })
            (ok {
                player: player,
                win-rate: u0,
                total-games: u0,
                total-winnings: u0
            })
        )
    )
)

;; =============================================================================
;; CONTRACT INITIALIZATION
;; =============================================================================

;; Contract is ready to use immediately after deployment
;; Players can start creating games right away