import { Cl } from "@stacks/transactions";
import { describe, expect, it, beforeEach } from "vitest";

const accounts = simnet.getAccounts();
const address1 = accounts.get("wallet_1")!;
const address2 = accounts.get("wallet_2")!;
const address3 = accounts.get("wallet_3")!;

describe("tic-tac-toe contract tests", () => {
  beforeEach(() => {
    // Reset the simnet state before each test
    simnet.setEpoch("3.0");
  });

  describe("create-game function", () => {
    it("should successfully create a new game", () => {
      const betAmount = 1000; // 0.001 STX
      const moveIndex = 0; // Top-left corner
      const move = 1; // X

      const { result } = simnet.callPublicFn(
        "tic-tac-toe",
        "create-game",
        [Cl.uint(betAmount), Cl.uint(moveIndex), Cl.uint(move)],
        address1
      );

      expect(result).toBeOk(Cl.uint(0)); // First game should have ID 0
    });

    it("should fail when bet amount is zero", () => {
      const betAmount = 0;
      const moveIndex = 0;
      const move = 1;

      const { result } = simnet.callPublicFn(
        "tic-tac-toe",
        "create-game",
        [Cl.uint(betAmount), Cl.uint(moveIndex), Cl.uint(move)],
        address1
      );

      expect(result).toBeErr(Cl.uint(100)); // ERR_MIN_BET_AMOUNT
    });

    it("should fail when move is not X (u1)", () => {
      const betAmount = 1000;
      const moveIndex = 0;
      const move = 2; // O instead of X

      const { result } = simnet.callPublicFn(
        "tic-tac-toe",
        "create-game",
        [Cl.uint(betAmount), Cl.uint(moveIndex), Cl.uint(move)],
        address1
      );

      expect(result).toBeErr(Cl.uint(101)); // ERR_INVALID_MOVE
    });

    it("should fail when move index is out of bounds", () => {
      const betAmount = 1000;
      const moveIndex = 9; // Invalid index (should be 0-8)
      const move = 1;

      const { result } = simnet.callPublicFn(
        "tic-tac-toe",
        "create-game",
        [Cl.uint(betAmount), Cl.uint(moveIndex), Cl.uint(move)],
        address1
      );

      expect(result).toBeErr(Cl.uint(101)); // ERR_INVALID_MOVE
    });

    it("should increment game ID for subsequent games", () => {
      const betAmount = 1000;
      const moveIndex = 0;
      const move = 1;

      // Create first game
      const { result: result1 } = simnet.callPublicFn(
        "tic-tac-toe",
        "create-game",
        [Cl.uint(betAmount), Cl.uint(moveIndex), Cl.uint(move)],
        address1
      );
      expect(result1).toBeOk(Cl.uint(0));

      // Create second game
      const { result: result2 } = simnet.callPublicFn(
        "tic-tac-toe",
        "create-game",
        [Cl.uint(betAmount), Cl.uint(1), Cl.uint(move)],
        address2
      );
      expect(result2).toBeOk(Cl.uint(1));
    });
  });

  describe("join-game function", () => {
    beforeEach(() => {
      // Create a game before each join-game test
      const betAmount = 1000;
      const moveIndex = 0;
      const move = 1;

      simnet.callPublicFn(
        "tic-tac-toe",
        "create-game",
        [Cl.uint(betAmount), Cl.uint(moveIndex), Cl.uint(move)],
        address1
      );
    });

    it("should successfully join an existing game", () => {
      const gameId = 0;
      const moveIndex = 1; // Different position
      const move = 2; // O

      const { result } = simnet.callPublicFn(
        "tic-tac-toe",
        "join-game",
        [Cl.uint(gameId), Cl.uint(moveIndex), Cl.uint(move)],
        address2
      );

      expect(result).toBeOk(Cl.uint(0));
    });

    it("should fail when game ID doesn't exist", () => {
      const gameId = 999; // Non-existent game
      const moveIndex = 1;
      const move = 2;

      const { result } = simnet.callPublicFn(
        "tic-tac-toe",
        "join-game",
        [Cl.uint(gameId), Cl.uint(moveIndex), Cl.uint(move)],
        address2
      );

      expect(result).toBeErr(Cl.uint(102)); // ERR_GAME_NOT_FOUND
    });

    it("should fail when move is not O (u2)", () => {
      const gameId = 0;
      const moveIndex = 1;
      const move = 1; // X instead of O

      const { result } = simnet.callPublicFn(
        "tic-tac-toe",
        "join-game",
        [Cl.uint(gameId), Cl.uint(moveIndex), Cl.uint(move)],
        address2
      );

      expect(result).toBeErr(Cl.uint(101)); // ERR_INVALID_MOVE
    });

    it("should fail when trying to play on occupied cell", () => {
      const gameId = 0;
      const moveIndex = 0; // Same position as player 1's initial move
      const move = 2;

      const { result } = simnet.callPublicFn(
        "tic-tac-toe",
        "join-game",
        [Cl.uint(gameId), Cl.uint(moveIndex), Cl.uint(move)],
        address2
      );

      expect(result).toBeErr(Cl.uint(101)); // ERR_INVALID_MOVE
    });

    it("should fail when game already has two players", () => {
      const gameId = 0;

      // First player joins successfully
      simnet.callPublicFn(
        "tic-tac-toe",
        "join-game",
        [Cl.uint(gameId), Cl.uint(1), Cl.uint(2)],
        address2
      );

      // Second player tries to join the same game
      const { result } = simnet.callPublicFn(
        "tic-tac-toe",
        "join-game",
        [Cl.uint(gameId), Cl.uint(2), Cl.uint(2)],
        address3
      );

      expect(result).toBeErr(Cl.uint(103)); // ERR_GAME_CANNOT_BE_JOINED
    });
  });

  describe("play function", () => {
    beforeEach(() => {
      // Create and join a game before each play test
      const betAmount = 1000;

      // Player 1 creates game
      simnet.callPublicFn(
        "tic-tac-toe",
        "create-game",
        [Cl.uint(betAmount), Cl.uint(0), Cl.uint(1)], // X at position 0
        address1
      );

      // Player 2 joins game
      simnet.callPublicFn(
        "tic-tac-toe",
        "join-game",
        [Cl.uint(0), Cl.uint(1), Cl.uint(2)], // O at position 1
        address2
      );
    });

    it("should allow player 1 to make a valid move", () => {
      const gameId = 0;
      const moveIndex = 2;
      const move = 1; // X

      const { result } = simnet.callPublicFn(
        "tic-tac-toe",
        "play",
        [Cl.uint(gameId), Cl.uint(moveIndex), Cl.uint(move)],
        address1
      );

      expect(result).toBeOk(Cl.uint(0));
    });

    it("should allow player 2 to make a valid move", () => {
      // Player 1 makes a move first
      simnet.callPublicFn(
        "tic-tac-toe",
        "play",
        [Cl.uint(0), Cl.uint(2), Cl.uint(1)],
        address1
      );

      const gameId = 0;
      const moveIndex = 3;
      const move = 2; // O

      const { result } = simnet.callPublicFn(
        "tic-tac-toe",
        "play",
        [Cl.uint(gameId), Cl.uint(moveIndex), Cl.uint(move)],
        address2
      );

      expect(result).toBeOk(Cl.uint(0));
    });

    it("should fail when it's not the player's turn", () => {
      const gameId = 0;
      const moveIndex = 2;
      const move = 2; // O, but it's player 1's turn

      const { result } = simnet.callPublicFn(
        "tic-tac-toe",
        "play",
        [Cl.uint(gameId), Cl.uint(moveIndex), Cl.uint(move)],
        address2
      );

      expect(result).toBeErr(Cl.uint(104)); // ERR_NOT_YOUR_TURN
    });

    it("should fail when player uses wrong symbol", () => {
      const gameId = 0;
      const moveIndex = 2;
      const move = 2; // O instead of X for player 1

      const { result } = simnet.callPublicFn(
        "tic-tac-toe",
        "play",
        [Cl.uint(gameId), Cl.uint(moveIndex), Cl.uint(move)],
        address1
      );

      expect(result).toBeErr(Cl.uint(101)); // ERR_INVALID_MOVE
    });

    it("should fail when trying to play on occupied cell", () => {
      const gameId = 0;
      const moveIndex = 0; // Position already occupied by player 1
      const move = 1;

      const { result } = simnet.callPublicFn(
        "tic-tac-toe",
        "play",
        [Cl.uint(gameId), Cl.uint(moveIndex), Cl.uint(move)],
        address1
      );

      expect(result).toBeErr(Cl.uint(101)); // ERR_INVALID_MOVE
    });
  });
});
