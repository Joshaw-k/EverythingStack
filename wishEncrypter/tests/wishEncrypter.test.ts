import { Cl } from "@stacks/transactions";
import { describe, expect, it, beforeEach } from "vitest";

const accounts = simnet.getAccounts();
const address1 = accounts.get("wallet_1")!;
const address2 = accounts.get("wallet_2")!;
const address3 = accounts.get("wallet_3")!;

describe("wishEncrypter contract tests", () => {
  beforeEach(() => {
    // Reset the simnet state before each test
    simnet.setEpoch("3.0");
  });

  describe("make-wish function", () => {
    it("should successfully create a new wish", () => {
      const wishText = "I wish for world peace";
      const { result } = simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8(wishText)],
        address1
      );

      expect(result).toBeOk(Cl.uint(1));
    });

    it("should increment wish counter for multiple wishes", () => {
      // First wish
      const { result: result1 } = simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("First wish")],
        address1
      );
      expect(result1).toBeOk(Cl.uint(1));

      // Second wish
      const { result: result2 } = simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("Second wish")],
        address2
      );
      expect(result2).toBeOk(Cl.uint(2));
    });

    it("should reject empty wish text", () => {
      const { result } = simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("")],
        address1
      );

      expect(result).toBeErr(Cl.uint(400));
    });

    it("should handle maximum length wish text", () => {
      const longWish = "A".repeat(500); // Maximum allowed length
      const { result } = simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8(longWish)],
        address1
      );

      expect(result).toBeOk(Cl.uint(1));
    });

    it("should allow multiple wishes from the same user", () => {
      // First wish from address1
      const { result: result1 } = simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("First wish from user")],
        address1
      );
      expect(result1).toBeOk(Cl.uint(1));

      // Second wish from same user
      const { result: result2 } = simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("Second wish from same user")],
        address1
      );
      expect(result2).toBeOk(Cl.uint(2));
    });
  });

  describe("update-wish function", () => {
    beforeEach(() => {
      // Create a wish to update in each test
      simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("Original wish")],
        address1
      );
    });

    it("should successfully update an existing wish", () => {
      const newWishText = "Updated wish text";
      const { result } = simnet.callPublicFn(
        "wishEncrypter",
        "update-wish",
        [Cl.uint(1), Cl.stringUtf8(newWishText)],
        address2
      );

      expect(result).toBeOk(Cl.bool(true));
    });

    it("should fail when updating non-existent wish", () => {
      const { result } = simnet.callPublicFn(
        "wishEncrypter",
        "update-wish",
        [Cl.uint(999), Cl.stringUtf8("This should fail")],
        address1
      );

      expect(result).toBeErr(Cl.uint(404));
    });

    it("should reject empty update text", () => {
      const { result } = simnet.callPublicFn(
        "wishEncrypter",
        "update-wish",
        [Cl.uint(1), Cl.stringUtf8("")],
        address1
      );

      expect(result).toBeErr(Cl.uint(400));
    });

    it("should allow anyone to update any wish", () => {
      // Different user updating the wish
      const { result } = simnet.callPublicFn(
        "wishEncrypter",
        "update-wish",
        [Cl.uint(1), Cl.stringUtf8("Updated by different user")],
        address3
      );

      expect(result).toBeOk(Cl.bool(true));
    });
  });

  describe("get-wish function", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("Test wish for reading")],
        address1
      );
    });

    it("should return wish details for existing wish", () => {
      const { result } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-wish",
        [Cl.uint(1)],
        address1
      );

      expect(result).toBeSome();
      const wishData = result.value as any;
      expect(wishData.data.wish).toStrictEqual(
        Cl.stringUtf8("Test wish for reading")
      );
      expect(wishData.data.wisher).toStrictEqual(Cl.principal(address1));
    });

    it("should return none for non-existent wish", () => {
      const { result } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-wish",
        [Cl.uint(999)],
        address1
      );

      expect(result).toBeNone();
    });
  });

  describe("get-wish-wisher function", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("Test wish")],
        address1
      );
    });

    it("should return wisher for existing wish", () => {
      const { result } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-wish-wisher",
        [Cl.uint(1)],
        address1
      );

      expect(result).toBeSome(Cl.principal(address1));
    });

    it("should return none for non-existent wish", () => {
      const { result } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-wish-wisher",
        [Cl.uint(999)],
        address1
      );

      expect(result).toBeNone();
    });
  });

  describe("get-wish-text function", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("My special wish")],
        address1
      );
    });

    it("should return wish text for existing wish", () => {
      const { result } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-wish-text",
        [Cl.uint(1)],
        address1
      );

      expect(result).toBeSome(Cl.stringUtf8("My special wish"));
    });

    it("should return none for non-existent wish", () => {
      const { result } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-wish-text",
        [Cl.uint(999)],
        address1
      );

      expect(result).toBeNone();
    });
  });

  describe("get-user-wishes function", () => {
    beforeEach(() => {
      // Create multiple wishes for address1
      simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("First wish")],
        address1
      );
      simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("Second wish")],
        address1
      );
      // Create one wish for address2
      simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("Another user wish")],
        address2
      );
    });

    it("should return list of wish IDs for user with wishes", () => {
      const { result } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-user-wishes",
        [Cl.principal(address1)],
        address1
      );

      expect(result).toStrictEqual(Cl.list([Cl.uint(1), Cl.uint(2)]));
    });

    it("should return single wish ID for user with one wish", () => {
      const { result } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-user-wishes",
        [Cl.principal(address2)],
        address1
      );

      expect(result).toStrictEqual(Cl.list([Cl.uint(3)]));
    });

    it("should return empty list for user with no wishes", () => {
      const { result } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-user-wishes",
        [Cl.principal(address3)],
        address1
      );

      expect(result).toStrictEqual(Cl.list([]));
    });
  });

  describe("get-total-wishes function", () => {
    it("should return 0 initially", () => {
      const { result } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-total-wishes",
        [],
        address1
      );

      expect(result).toStrictEqual(Cl.uint(0));
    });

    it("should return correct count after creating wishes", () => {
      // Create 3 wishes
      simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("Wish 1")],
        address1
      );
      simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("Wish 2")],
        address2
      );
      simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("Wish 3")],
        address3
      );

      const { result } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-total-wishes",
        [],
        address1
      );

      expect(result).toStrictEqual(Cl.uint(3));
    });
  });

  describe("wish-exists function", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("Existing wish")],
        address1
      );
    });

    it("should return true for existing wish", () => {
      const { result } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "wish-exists",
        [Cl.uint(1)],
        address1
      );

      expect(result).toStrictEqual(Cl.bool(true));
    });

    it("should return false for non-existent wish", () => {
      const { result } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "wish-exists",
        [Cl.uint(999)],
        address1
      );

      expect(result).toStrictEqual(Cl.bool(false));
    });
  });

  describe("get-wish-timestamps function", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("Timestamped wish")],
        address1
      );
    });

    it("should return timestamps for existing wish", () => {
      const { result } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-wish-timestamps",
        [Cl.uint(1)],
        address1
      );

      expect(result).toBeSome();
      const timestamps = result.value as any;
      expect(timestamps.data["created-at"]).toBeDefined();
      expect(timestamps.data["updated-at"]).toBeDefined();
    });

    it("should return none for non-existent wish", () => {
      const { result } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-wish-timestamps",
        [Cl.uint(999)],
        address1
      );

      expect(result).toBeNone();
    });

    it("should show different timestamps after update", () => {
      // Get initial timestamps
      const { result: initialResult } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-wish-timestamps",
        [Cl.uint(1)],
        address1
      );

      const initialTimestamps = initialResult.value as any;
      const initialCreatedAt = initialTimestamps.data["created-at"];
      const initialUpdatedAt = initialTimestamps.data["updated-at"];

      // Mine some blocks to change block height
      simnet.mineEmptyBlocks(5);

      // Update the wish
      simnet.callPublicFn(
        "wishEncrypter",
        "update-wish",
        [Cl.uint(1), Cl.stringUtf8("Updated wish")],
        address2
      );

      // Get updated timestamps
      const { result: updatedResult } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-wish-timestamps",
        [Cl.uint(1)],
        address1
      );

      const updatedTimestamps = updatedResult.value as any;
      const updatedCreatedAt = updatedTimestamps.data["created-at"];
      const updatedUpdatedAt = updatedTimestamps.data["updated-at"];

      // Created timestamp should remain the same
      expect(updatedCreatedAt).toStrictEqual(initialCreatedAt);
      // Updated timestamp should be different
      expect(updatedUpdatedAt).not.toStrictEqual(initialUpdatedAt);
    });
  });

  describe("integration tests", () => {
    it("should handle complete wish lifecycle", () => {
      // Create wish
      const { result: createResult } = simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("My lifecycle wish")],
        address1
      );
      expect(createResult).toBeOk(Cl.uint(1));

      // Verify wish exists
      const { result: existsResult } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "wish-exists",
        [Cl.uint(1)],
        address1
      );
      expect(existsResult).toStrictEqual(Cl.bool(true));

      // Get wish details
      const { result: wishResult } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-wish",
        [Cl.uint(1)],
        address1
      );
      expect(wishResult).toBeSome();

      // Update wish
      const { result: updateResult } = simnet.callPublicFn(
        "wishEncrypter",
        "update-wish",
        [Cl.uint(1), Cl.stringUtf8("My updated wish")],
        address2
      );
      expect(updateResult).toBeOk(Cl.bool(true));

      // Verify updated text
      const { result: textResult } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-wish-text",
        [Cl.uint(1)],
        address1
      );
      expect(textResult).toBeSome(Cl.stringUtf8("My updated wish"));

      // Verify total wishes count
      const { result: totalResult } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-total-wishes",
        [],
        address1
      );
      expect(totalResult).toStrictEqual(Cl.uint(1));
    });

    it("should handle multiple users and wishes correctly", () => {
      // Create wishes from different users
      simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("User1 Wish1")],
        address1
      );
      simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("User2 Wish1")],
        address2
      );
      simnet.callPublicFn(
        "wishEncrypter",
        "make-wish",
        [Cl.stringUtf8("User1 Wish2")],
        address1
      );

      // Check user wishes
      const { result: user1Wishes } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-user-wishes",
        [Cl.principal(address1)],
        address1
      );
      expect(user1Wishes).toStrictEqual(Cl.list([Cl.uint(1), Cl.uint(3)]));

      const { result: user2Wishes } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-user-wishes",
        [Cl.principal(address2)],
        address1
      );
      expect(user2Wishes).toStrictEqual(Cl.list([Cl.uint(2)]));

      // Check total wishes
      const { result: total } = simnet.callReadOnlyFn(
        "wishEncrypter",
        "get-total-wishes",
        [],
        address1
      );
      expect(total).toStrictEqual(Cl.uint(3));
    });
  });
});
