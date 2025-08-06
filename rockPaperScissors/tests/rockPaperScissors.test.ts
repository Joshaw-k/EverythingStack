import { Cl, UIntCV } from "@stacks/transactions";
import { describe, expect, it, beforeEach } from "vitest";

const accounts = simnet.getAccounts();
const address1 = accounts.get("wallet_1")!;
const address2 = accounts.get("wallet_2")!;
const address3 = accounts.get("wallet_3")!;
const contractAddress = accounts.get("deployer")!;

// Constants from the contract
const ROCK = 1;
const PAPER = 2;
const SCISSORS = 3;

const GAME_STATE_WAITING = 1;
const GAME_STATE_PLAYER1_MOVED = 2;
const GAME_STATE_FINISHED = 3;
const GAME_STATE_CANCELLED = 4;

const RESULT_PLAYER1_WINS = 1;
const RESULT_PLAYER2_WINS = 2;
const RESULT_TIE = 3;

// Helper function to create a move hash (simulating off-chain calculation)
function createMoveHash(move: number, nonce: number): Uint8Array {
  // This would normally be calculated off-chain using the same hash function
  // For testing, we'll use the contract's create-move-hash-example function
  const { result } = simnet.callReadOnlyFn(
    "rockPaperScissors",
    "create-move-hash-example",
    [Cl.uint(move), Cl.uint(nonce)],
    contractAddress
  );
  return (result as any).value;
}

describe("Rock Paper Scissors Contract Tests", () => {
  beforeEach(() => {
    // Reset the simnet state before each test
    simnet.mineEmptyBlocks(1);
  });

  describe("Game Creation", () => {
    it("should create a new game successfully", () => {
      const betAmount = 1000000; // 1 STX in microSTX

      const response = simnet.callPublicFn(
        "rockPaperScissors",
        "create-game",
        [Cl.uint(betAmount)],
        address1
      );

      expect(response.result).toBeOk(Cl.uint(1));

      // Verify the game was created correctly
      const gameResponse = simnet.callReadOnlyFn(
        "rockPaperScissors",
        "get-game",
        [Cl.uint(1)],
        address1
      );

      // Access the tuple inside the Some option
      const game = (gameResponse.result as any).value.value;
      expect(game.player1).toStrictEqual(Cl.principal(address1));
      expect(game.player2.type).toEqual(Cl.none().type);
      expect(game["bet-amount"]).toStrictEqual(Cl.uint(betAmount));
      expect(game.state).toStrictEqual(Cl.uint(GAME_STATE_WAITING));
    });

    it("should fail to create game with zero bet", () => {
      const { result } = simnet.callPublicFn(
        "rockPaperScissors",
        "create-game",
        [Cl.uint(0)],
        address1
      );

      expect(result).toBeErr(Cl.uint(104)); // ERR-INSUFFICIENT-FUNDS
    });

    it("should increment game counter", () => {
      const betAmount = 1000000;

      // Create first game
      simnet.callPublicFn(
        "rockPaperScissors",
        "create-game",
        [Cl.uint(betAmount)],
        address1
      );

      // Create second game
      const { result } = simnet.callPublicFn(
        "rockPaperScissors",
        "create-game",
        [Cl.uint(betAmount)],
        address2
      );

      expect(result).toBeOk(Cl.uint(2));
    });
  });

  describe("Joining Games", () => {
    beforeEach(() => {
      // Create a game for testing
      simnet.callPublicFn(
        "rockPaperScissors",
        "create-game",
        [Cl.uint(1000000)],
        address1
      );
    });

    it("should allow player2 to join a game", () => {
      const { result } = simnet.callPublicFn(
        "rockPaperScissors",
        "join-game",
        [Cl.uint(1)],
        address2
      );

      expect(result).toBeOk(Cl.stringAscii("Joined game successfully"));

      // Verify player2 was added
      const gameResponse = simnet.callReadOnlyFn(
        "rockPaperScissors",
        "get-game",
        [Cl.uint(1)],
        address1
      );

      // Access the tuple inside the Some option
      const game = (gameResponse.result as any).value.value;
      expect(game.player2).toBeSome(Cl.principal(address2));
    });

    it("should fail if same player tries to join their own game", () => {
      const { result } = simnet.callPublicFn(
        "rockPaperScissors",
        "join-game",
        [Cl.uint(1)],
        address1
      );

      expect(result).toBeErr(Cl.uint(106)); // ERR-SAME-PLAYER
    });

    it("should fail to join non-existent game", () => {
      const { result } = simnet.callPublicFn(
        "rockPaperScissors",
        "join-game",
        [Cl.uint(999)],
        address2
      );

      expect(result).toBeErr(Cl.uint(100)); // ERR-GAME-NOT-FOUND
    });
  });

  describe("Move Commitment and Reveal", () => {
    let gameId: number;
    let moveHash: Uint8Array;
    const nonce = 12345;

    beforeEach(() => {
      // Create and setup a complete game
      const { result } = simnet.callPublicFn(
        "rockPaperScissors",
        "create-game",
        [Cl.uint(1000000)],
        address1
      );

      // Extract the uint value from the Ok result
      if (result.type === "ok") {
        gameId = Number((result.value as UIntCV).value);
      } else {
        throw new Error("Failed to create game");
      }

      simnet.callPublicFn(
        "rockPaperScissors",
        "join-game",
        [Cl.uint(gameId)],
        address2
      );

      moveHash = createMoveHash(ROCK, nonce);
    });

    it("should allow player1 to commit a move", () => {
      const { result } = simnet.callPublicFn(
        "rockPaperScissors",
        "commit-move",
        [Cl.uint(gameId), Cl.buffer(moveHash)],
        address1
      );

      expect(result).toBeOk(Cl.stringAscii("Move committed successfully"));

      // Verify game state changed
      const gameResult = simnet.callReadOnlyFn(
        "rockPaperScissors",
        "get-game",
        [Cl.uint(gameId)],
        address1
      );

      const game = (gameResult.result as any).value.value;
      expect(game.state).toStrictEqual(Cl.uint(GAME_STATE_PLAYER1_MOVED));
    });

    it("should allow player2 to make a move", () => {
      // First player1 commits
      simnet.callPublicFn(
        "rockPaperScissors",
        "commit-move",
        [Cl.uint(gameId), Cl.buffer(moveHash)],
        address1
      );

      const { result } = simnet.callPublicFn(
        "rockPaperScissors",
        "make-move",
        [Cl.uint(gameId), Cl.uint(PAPER)],
        address2
      );

      expect(result).toBeOk(Cl.stringAscii("Move made successfully"));
    });

    it("should complete game when player1 reveals move", () => {
      // Setup complete game flow
      simnet.callPublicFn(
        "rockPaperScissors",
        "commit-move",
        [Cl.uint(gameId), Cl.buffer(moveHash)],
        address1
      );

      simnet.callPublicFn(
        "rockPaperScissors",
        "make-move",
        [Cl.uint(gameId), Cl.uint(PAPER)],
        address2
      );

      const { result } = simnet.callPublicFn(
        "rockPaperScissors",
        "reveal-move",
        [Cl.uint(gameId), Cl.uint(ROCK), Cl.uint(nonce)],
        address1
      );

      const revealResult = result.expectOk().expectTuple();
      expect(revealResult.result).toStrictEqual(Cl.uint(RESULT_PLAYER2_WINS)); // Paper beats Rock
      expect(revealResult["player1-move"]).toStrictEqual(Cl.uint(ROCK));
      expect(revealResult["player2-move"]).toStrictEqual(Cl.uint(PAPER));
    });

    it("should fail reveal with wrong nonce", () => {
      simnet.callPublicFn(
        "rockPaperScissors",
        "commit-move",
        [Cl.uint(gameId), Cl.buffer(moveHash)],
        address1
      );

      simnet.callPublicFn(
        "rockPaperScissors",
        "make-move",
        [Cl.uint(gameId), Cl.uint(PAPER)],
        address2
      );

      const { result } = simnet.callPublicFn(
        "rockPaperScissors",
        "reveal-move",
        [Cl.uint(gameId), Cl.uint(ROCK), Cl.uint(99999)], // Wrong nonce
        address1
      );

      expect(result).toBeErr(Cl.uint(108)); // ERR-REVEAL-FAILED
    });
  });

  describe("Game Logic", () => {
    it("should correctly determine Rock vs Scissors (Rock wins)", () => {
      const gameId = setupCompleteGame(ROCK, 12345, SCISSORS);

      const gameResult = simnet.callReadOnlyFn(
        "rockPaperScissors",
        "get-game",
        [Cl.uint(gameId)],
        address1
      );

      const game = gameResult.result.expectSome().expectTuple();
      expect(game.result).toBeSome(Cl.uint(RESULT_PLAYER1_WINS));
    });

    it("should correctly determine Paper vs Rock (Paper wins)", () => {
      const gameId = setupCompleteGame(PAPER, 12345, ROCK);

      const gameResult = simnet.callReadOnlyFn(
        "rockPaperScissors",
        "get-game",
        [Cl.uint(gameId)],
        address1
      );

      const game = gameResult.result.expectSome().expectTuple();
      expect(game.result).toBeSome(Cl.uint(RESULT_PLAYER1_WINS));
    });

    it("should correctly determine Scissors vs Paper (Scissors wins)", () => {
      const gameId = setupCompleteGame(SCISSORS, 12345, PAPER);

      const gameResult = simnet.callReadOnlyFn(
        "rockPaperScissors",
        "get-game",
        [Cl.uint(gameId)],
        address1
      );

      const game = gameResult.result.expectSome().expectTuple();
      expect(game.result).toBeSome(Cl.uint(RESULT_PLAYER1_WINS));
    });

    it("should correctly determine tie game", () => {
      const gameId = setupCompleteGame(ROCK, 12345, ROCK);

      const gameResult = simnet.callReadOnlyFn(
        "rockPaperScissors",
        "get-game",
        [Cl.uint(gameId)],
        address1
      );

      const game = gameResult.result.expectSome().expectTuple();
      expect(game.result).toBeSome(Cl.uint(RESULT_TIE));
      expect(game.winner).toBeNone();
    });
  });

  describe("Game Cancellation", () => {
    it("should allow player1 to cancel game before player2 joins", () => {
      const createResult = simnet.callPublicFn(
        "rockPaperScissors",
        "create-game",
        [Cl.uint(1000000)],
        address1
      );
      const gameId = createResult.result.expectOk().expectUint();

      const { result } = simnet.callPublicFn(
        "rockPaperScissors",
        "cancel-game",
        [Cl.uint(gameId)],
        address1
      );

      expect(result).toBeOk(Cl.stringAscii("Game cancelled successfully"));

      // Verify game state
      const gameResult = simnet.callReadOnlyFn(
        "rockPaperScissors",
        "get-game",
        [Cl.uint(gameId)],
        address1
      );

      const game = gameResult.result.expectSome().expectTuple();
      expect(game.state).toStrictEqual(Cl.uint(GAME_STATE_CANCELLED));
    });

    it("should fail to cancel game after player2 joins", () => {
      const createResult = simnet.callPublicFn(
        "rockPaperScissors",
        "create-game",
        [Cl.uint(1000000)],
        address1
      );
      const gameId = createResult.result.expectOk().expectUint();

      simnet.callPublicFn(
        "rockPaperScissors",
        "join-game",
        [Cl.uint(gameId)],
        address2
      );

      const { result } = simnet.callPublicFn(
        "rockPaperScissors",
        "cancel-game",
        [Cl.uint(gameId)],
        address1
      );

      expect(result).toBeErr(Cl.uint(105)); // ERR-GAME-ALREADY-FINISHED
    });
  });

  describe("Player Statistics", () => {
    it("should track player statistics correctly", () => {
      // Complete a game where player1 wins
      setupCompleteGame(ROCK, 12345, SCISSORS);

      const stats1Result = simnet.callReadOnlyFn(
        "rockPaperScissors",
        "get-player-stats",
        [Cl.principal(address1)],
        address1
      );

      const stats1 = stats1Result.result.expectSome().expectTuple();
      expect(stats1["games-played"]).toStrictEqual(Cl.uint(1));
      expect(stats1["games-won"]).toStrictEqual(Cl.uint(1));
      expect(stats1["games-lost"]).toStrictEqual(Cl.uint(0));

      const stats2Result = simnet.callReadOnlyFn(
        "rockPaperScissors",
        "get-player-stats",
        [Cl.principal(address2)],
        address1
      );

      const stats2 = stats2Result.result.expectSome().expectTuple();
      expect(stats2["games-played"]).toStrictEqual(Cl.uint(1));
      expect(stats2["games-won"]).toStrictEqual(Cl.uint(0));
      expect(stats2["games-lost"]).toStrictEqual(Cl.uint(1));
    });
  });

  describe("Read-only Functions", () => {
    it("should validate moves correctly", () => {
      const validMove = simnet.callReadOnlyFn(
        "rockPaperScissors",
        "is-move-valid",
        [Cl.uint(ROCK)],
        address1
      );
      expect(validMove.result).toBeBool(true);

      const invalidMove = simnet.callReadOnlyFn(
        "rockPaperScissors",
        "is-move-valid",
        [Cl.uint(4)],
        address1
      );
      expect(invalidMove.result).toBeBool(false);
    });

    it("should return correct move names", () => {
      const rockName = simnet.callReadOnlyFn(
        "rockPaperScissors",
        "get-move-name",
        [Cl.uint(ROCK)],
        address1
      );
      expect(rockName.result).toStrictEqual(Cl.stringAscii("Rock"));

      const paperName = simnet.callReadOnlyFn(
        "rockPaperScissors",
        "get-move-name",
        [Cl.uint(PAPER)],
        address1
      );
      expect(paperName.result).toStrictEqual(Cl.stringAscii("Paper"));

      const scissorsName = simnet.callReadOnlyFn(
        "rockPaperScissors",
        "get-move-name",
        [Cl.uint(SCISSORS)],
        address1
      );
      expect(rockName.result).toStrictEqual(Cl.stringAscii("Scissors"));
    });

    it("should calculate winnings correctly", () => {
      const betAmount = 1000000;
      const winningsResult = simnet.callReadOnlyFn(
        "rockPaperScissors",
        "calculate-winnings",
        [Cl.uint(betAmount)],
        address1
      );

      // Winner should get (2 * bet) - 1% fee = 1,980,000 microSTX
      expect(winningsResult.result).toStrictEqual(Cl.uint(1980000));
    });

    it("should return game summary correctly", () => {
      const gameId = setupCompleteGame(ROCK, 12345, PAPER);

      const summaryResult = simnet.callReadOnlyFn(
        "rockPaperScissors",
        "get-game-summary",
        [Cl.uint(gameId)],
        address1
      );

      const summary = summaryResult.result.expectOk().expectTuple();
      expect(summary["game-id"]).toStrictEqual(Cl.uint(gameId));
      expect(summary.player1).toStrictEqual(Cl.principal(address1));
      expect(summary.player2).toBeSome(Cl.principal(address2));
      expect(summary.result).toBeSome(Cl.uint(RESULT_PLAYER2_WINS));
    });
  });

  // Helper function to setup a complete game
  function setupCompleteGame(
    player1Move: number,
    nonce: number,
    player2Move: number
  ): number {
    const createResult = simnet.callPublicFn(
      "rockPaperScissors",
      "create-game",
      [Cl.uint(1000000)],
      address1
    );
    const gameId = createResult.result.expectOk().expectUint();

    simnet.callPublicFn(
      "rockPaperScissors",
      "join-game",
      [Cl.uint(gameId)],
      address2
    );

    const moveHash = createMoveHash(player1Move, nonce);
    simnet.callPublicFn(
      "rockPaperScissors",
      "commit-move",
      [Cl.uint(gameId), Cl.buffer(moveHash)],
      address1
    );

    simnet.callPublicFn(
      "rockPaperScissors",
      "make-move",
      [Cl.uint(gameId), Cl.uint(player2Move)],
      address2
    );

    simnet.callPublicFn(
      "rockPaperScissors",
      "reveal-move",
      [Cl.uint(gameId), Cl.uint(player1Move), Cl.uint(nonce)],
      address1
    );

    return gameId;
  }
});
