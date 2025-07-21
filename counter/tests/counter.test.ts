import { Cl } from "@stacks/transactions";
import { describe, expect, it } from "vitest";

const accounts = simnet.getAccounts();
const address1 = accounts.get("wallet_1")!;
const address2 = accounts.get("wallet_2")!;

describe("counter contract tests", () => {
  describe("initial state", () => {
    it("should initialize counter to 0", () => {
      const { result } = simnet.callReadOnlyFn(
        "counter",
        "get-counter",
        [],
        address1
      );
      expect(result).toBeUint(0);
    });

    it("should set deployer as initial owner", () => {
      const { result } = simnet.callReadOnlyFn(
        "counter",
        "get-owner",
        [],
        address1
      );
      expect(result).toBePrincipal(simnet.deployer);
    });

    it("should confirm deployer is owner", () => {
      const { result } = simnet.callReadOnlyFn(
        "counter",
        "is-owner",
        [Cl.principal(simnet.deployer)],
        address1
      );
      expect(result).toBeBool(true);
    });

    it("should confirm non-deployer is not owner", () => {
      const { result } = simnet.callReadOnlyFn(
        "counter",
        "is-owner",
        [Cl.principal(address1)],
        address1
      );
      expect(result).toBeBool(false);
    });
  });

  describe("increment function", () => {
    it("should increment counter by 1", () => {
      const { result } = simnet.callPublicFn(
        "counter",
        "increment",
        [],
        address1
      );
      expect(result).toBeOk(Cl.uint(1));
    });

    it("should increment multiple times", () => {
      simnet.callPublicFn("counter", "increment", [], address1);
      simnet.callPublicFn("counter", "increment", [], address1);
      const { result } = simnet.callPublicFn(
        "counter",
        "increment",
        [],
        address1
      );
      expect(result).toBeOk(Cl.uint(3));
    });

    it("should allow any user to increment", () => {
      const { result } = simnet.callPublicFn(
        "counter",
        "increment",
        [],
        address2
      );
      expect(result).toBeOk(Cl.uint(1));
    });
  });

  describe("decrement function", () => {
    it("should decrement counter by 1", () => {
      // First increment to have something to decrement
      simnet.callPublicFn("counter", "increment", [], address1);
      simnet.callPublicFn("counter", "increment", [], address1);

      const { result } = simnet.callPublicFn(
        "counter",
        "decrement",
        [],
        address1
      );
      expect(result).toBeOk(Cl.uint(1));
    });

    it("should prevent underflow when counter is 0", () => {
      // Reset counter to 0
      simnet.callPublicFn("counter", "reset", [], simnet.deployer);

      const { result } = simnet.callPublicFn(
        "counter",
        "decrement",
        [],
        address1
      );
      expect(result).toBeErr(Cl.uint(101)); // ERR_COUNTER_UNDERFLOW
    });

    it("should allow any user to decrement", () => {
      // Set up counter with some value
      simnet.callPublicFn("counter", "increment", [], address1);
      simnet.callPublicFn("counter", "increment", [], address1);

      const { result } = simnet.callPublicFn(
        "counter",
        "decrement",
        [],
        address2
      );
      expect(result).toBeOk(Cl.uint(1));
    });
  });

  describe("increment-by function", () => {
    it("should increment counter by specified amount", () => {
      const { result } = simnet.callPublicFn(
        "counter",
        "increment-by",
        [Cl.uint(5)],
        address1
      );
      expect(result).toBeOk(Cl.uint(5));
    });

    it("should increment by large amounts", () => {
      const { result } = simnet.callPublicFn(
        "counter",
        "increment-by",
        [Cl.uint(100)],
        address1
      );
      expect(result).toBeOk(Cl.uint(100));
    });

    it("should reject zero amount", () => {
      const { result } = simnet.callPublicFn(
        "counter",
        "increment-by",
        [Cl.uint(0)],
        address1
      );
      expect(result).toBeErr(Cl.uint(104)); // ERR_INVALID_AMOUNT
    });

    it("should accumulate increments correctly", () => {
      simnet.callPublicFn("counter", "increment-by", [Cl.uint(10)], address1);
      const { result } = simnet.callPublicFn(
        "counter",
        "increment-by",
        [Cl.uint(15)],
        address1
      );
      expect(result).toBeOk(Cl.uint(25));
    });
  });

  describe("decrement-by function", () => {
    it("should decrement counter by specified amount", () => {
      // Set up counter with value 10
      simnet.callPublicFn("counter", "increment-by", [Cl.uint(10)], address1);

      const { result } = simnet.callPublicFn(
        "counter",
        "decrement-by",
        [Cl.uint(3)],
        address1
      );
      expect(result).toBeOk(Cl.uint(7));
    });

    it("should allow decrementing to exactly 0", () => {
      // Set up counter with value 5
      simnet.callPublicFn("counter", "increment-by", [Cl.uint(5)], address1);

      const { result } = simnet.callPublicFn(
        "counter",
        "decrement-by",
        [Cl.uint(5)],
        address1
      );
      expect(result).toBeOk(Cl.uint(0));
    });

    it("should prevent underflow when decrement amount exceeds counter", () => {
      // Set up counter with value 5
      simnet.callPublicFn("counter", "increment-by", [Cl.uint(5)], address1);

      const { result } = simnet.callPublicFn(
        "counter",
        "decrement-by",
        [Cl.uint(10)],
        address1
      );
      expect(result).toBeErr(Cl.uint(101)); // ERR_COUNTER_UNDERFLOW
    });

    it("should prevent underflow from 0", () => {
      // Reset counter to 0
      simnet.callPublicFn("counter", "reset", [], simnet.deployer);

      const { result } = simnet.callPublicFn(
        "counter",
        "decrement-by",
        [Cl.uint(1)],
        address1
      );
      expect(result).toBeErr(Cl.uint(101)); // ERR_COUNTER_UNDERFLOW
    });
  });

  describe("reset function", () => {
    it("should allow owner to reset counter to 0", () => {
      // Set up counter with some value
      simnet.callPublicFn("counter", "increment-by", [Cl.uint(50)], address1);

      const { result } = simnet.callPublicFn(
        "counter",
        "reset",
        [],
        simnet.deployer
      );
      expect(result).toBeOk(Cl.uint(0));

      // Verify counter is actually 0
      const counterResult = simnet.callReadOnlyFn(
        "counter",
        "get-counter",
        [],
        address1
      );
      expect(counterResult.result).toBeUint(0);
    });

    it("should prevent non-owner from resetting", () => {
      const { result } = simnet.callPublicFn("counter", "reset", [], address1);
      expect(result).toBeErr(Cl.uint(100)); // ERR_UNAUTHORIZED
    });

    it("should work even when counter is already 0", () => {
      // Ensure counter is 0
      simnet.callPublicFn("counter", "reset", [], simnet.deployer);

      const { result } = simnet.callPublicFn(
        "counter",
        "reset",
        [],
        simnet.deployer
      );
      expect(result).toBeOk(Cl.uint(0));
    });
  });
});
