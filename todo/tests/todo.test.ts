import { Cl } from "@stacks/transactions";
import { describe, expect, it } from "vitest";

const accounts = simnet.getAccounts();
const address1 = accounts.get("wallet_1")!;
const address2 = accounts.get("wallet_2")!;
const address3 = accounts.get("wallet_3")!;

describe("todo contract tests", () => {
  describe("initial state and contract info", () => {
    it("should start with next-todo-id as 1", () => {
      const { result } = simnet.callReadOnlyFn(
        "todo",
        "get-next-todo-id",
        [],
        address1
      );
      expect(result).toBeUint(1);
    });

    it("should return correct contract info", () => {
      const { result } = simnet.callReadOnlyFn(
        "todo",
        "get-contract-info",
        [],
        address1
      );
      expect(result).toBeTuple({
        "next-todo-id": Cl.uint(1),
        "max-todos-per-user": Cl.uint(100),
        "max-title-length": Cl.uint(100),
        "max-description-length": Cl.uint(500),
      });
    });

    it("should return 0 total todos initially", () => {
      const { result } = simnet.callReadOnlyFn(
        "todo",
        "get-total-todos",
        [],
        address1
      );
      expect(result).toBeUint(0);
    });

    it("should return 0 todo count for new user", () => {
      const { result } = simnet.callReadOnlyFn(
        "todo",
        "get-my-todo-count",
        [],
        address1
      );
      expect(result).toBeUint(0);
    });
  });

  describe("create-todo function", () => {
    it("should create a new todo successfully", () => {
      const { result } = simnet.callPublicFn(
        "todo",
        "create-todo",
        [
          Cl.stringAscii("My first todo"),
          Cl.stringAscii("This is a description of my first todo"),
        ],
        address1
      );

      expect(result).toBeOk(Cl.uint(1));
    });

    it("should increment next-todo-id after creation", () => {
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [Cl.stringAscii("Test todo"), Cl.stringAscii("Test description")],
        address1
      );

      const { result } = simnet.callReadOnlyFn(
        "todo",
        "get-next-todo-id",
        [],
        address1
      );
      expect(result).toBeUint(2);
    });

    it("should increment user todo count", () => {
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [Cl.stringAscii("Another todo"), Cl.stringAscii("Another description")],
        address1
      );

      const { result } = simnet.callReadOnlyFn(
        "todo",
        "get-my-todo-count",
        [],
        address1
      );
      expect(result).toBeUint(1);
    });

    it("should create todos for different users independently", () => {
      const result1 = simnet.callPublicFn(
        "todo",
        "create-todo",
        [Cl.stringAscii("User1 todo"), Cl.stringAscii("User1 description")],
        address1
      );

      const result2 = simnet.callPublicFn(
        "todo",
        "create-todo",
        [Cl.stringAscii("User2 todo"), Cl.stringAscii("User2 description")],
        address2
      );

      expect(result1.result).toBeOk(Cl.uint(1));
      expect(result2.result).toBeOk(Cl.uint(2));
    });

    it("should reject empty title", () => {
      const { result } = simnet.callPublicFn(
        "todo",
        "create-todo",
        [Cl.stringAscii(""), Cl.stringAscii("Valid description")],
        address1
      );

      expect(result).toBeErr(Cl.uint(102)); // err-invalid-title
    });

    it("should reject empty description", () => {
      const { result } = simnet.callPublicFn(
        "todo",
        "create-todo",
        [Cl.stringAscii("Valid title"), Cl.stringAscii("")],
        address1
      );

      expect(result).toBeErr(Cl.uint(103)); // err-invalid-description
    });

    it("should accept maximum length title and description", () => {
      const maxTitle = "a".repeat(100);
      const maxDescription = "b".repeat(500);

      const { result } = simnet.callPublicFn(
        "todo",
        "create-todo",
        [Cl.stringAscii(maxTitle), Cl.stringAscii(maxDescription)],
        address3
      );

      expect(result).toBeOk(Cl.uint(1));
    });
  });

  describe("get-todo and get-my-todo functions", () => {
    it("should retrieve created todo", () => {
      // Create a todo first
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [Cl.stringAscii("Test todo"), Cl.stringAscii("Test description")],
        address1
      );

      const { result } = simnet.callReadOnlyFn(
        "todo",
        "get-todo",
        [Cl.uint(1), Cl.principal(address1)],
        address1
      );

      expect(result).toBeSome(
        Cl.tuple({
          title: Cl.stringAscii("Test todo"),
          description: Cl.stringAscii("Test description"),
          completed: Cl.bool(false),
          "created-at": Cl.uint(simnet.blockHeight),
          "updated-at": Cl.uint(simnet.blockHeight),
        })
      );
    });

    it("should return none for non-existent todo", () => {
      const { result } = simnet.callReadOnlyFn(
        "todo",
        "get-todo",
        [Cl.uint(999), Cl.principal(address1)],
        address1
      );

      expect(result).toBeNone();
    });

    it("should return none when accessing another user's todo", () => {
      // Create todo with address1
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [Cl.stringAscii("Private todo"), Cl.stringAscii("Private description")],
        address1
      );

      // Try to access with address2
      const { result } = simnet.callReadOnlyFn(
        "todo",
        "get-todo",
        [Cl.uint(1), Cl.principal(address2)],
        address2
      );

      expect(result).toBeNone();
    });

    it("should retrieve own todo using get-my-todo", () => {
      // Create a todo
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [Cl.stringAscii("My todo"), Cl.stringAscii("My description")],
        address1
      );

      const { result } = simnet.callReadOnlyFn(
        "todo",
        "get-my-todo",
        [Cl.uint(1)],
        address1
      );

      expect(result).toBeSome(
        Cl.tuple({
          title: Cl.stringAscii("My todo"),
          description: Cl.stringAscii("My description"),
          completed: Cl.bool(false),
          "created-at": Cl.uint(simnet.blockHeight),
          "updated-at": Cl.uint(simnet.blockHeight),
        })
      );
    });
  });

  describe("is-todo-owner function", () => {
    it("should return true for valid owner", () => {
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [
          Cl.stringAscii("Owner test"),
          Cl.stringAscii("Owner test description"),
        ],
        address1
      );

      const { result } = simnet.callReadOnlyFn(
        "todo",
        "is-todo-owner",
        [Cl.uint(1), Cl.principal(address1)],
        address1
      );

      expect(result).toBeBool(true);
    });

    it("should return false for non-owner", () => {
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [
          Cl.stringAscii("Owner test 2"),
          Cl.stringAscii("Owner test description 2"),
        ],
        address1
      );

      const { result } = simnet.callReadOnlyFn(
        "todo",
        "is-todo-owner",
        [Cl.uint(1), Cl.principal(address2)],
        address2
      );

      expect(result).toBeBool(false);
    });

    it("should return false for non-existent todo", () => {
      const { result } = simnet.callReadOnlyFn(
        "todo",
        "is-todo-owner",
        [Cl.uint(999), Cl.principal(address1)],
        address1
      );

      expect(result).toBeBool(false);
    });
  });

  describe("update-todo function", () => {
    it("should update todo title and description", () => {
      // Create a todo first
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [
          Cl.stringAscii("Original title"),
          Cl.stringAscii("Original description"),
        ],
        address1
      );

      const { result } = simnet.callPublicFn(
        "todo",
        "update-todo",
        [
          Cl.uint(1),
          Cl.stringAscii("Updated title"),
          Cl.stringAscii("Updated description"),
        ],
        address1
      );

      expect(result).toBeOk(Cl.bool(true));

      // Verify the update
      const todoResult = simnet.callReadOnlyFn(
        "todo",
        "get-my-todo",
        [Cl.uint(1)],
        address1
      );
      expect(todoResult.result).toBeSome(
        Cl.tuple({
          title: Cl.stringAscii("Updated title"),
          description: Cl.stringAscii("Updated description"),
          completed: Cl.bool(false),
          "created-at": Cl.uint(simnet.blockHeight - 1), // Created in previous block
          "updated-at": Cl.uint(simnet.blockHeight), // Updated in current block
        })
      );
    });

    it("should fail to update non-existent todo", () => {
      const { result } = simnet.callPublicFn(
        "todo",
        "update-todo",
        [
          Cl.uint(999),
          Cl.stringAscii("New title"),
          Cl.stringAscii("New description"),
        ],
        address1
      );

      expect(result).toBeErr(Cl.uint(100)); // err-todo-not-found
    });

    it("should fail to update another user's todo", () => {
      // Create todo with address1
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [Cl.stringAscii("User1 todo"), Cl.stringAscii("User1 description")],
        address1
      );

      // Try to update with address2
      const { result } = simnet.callPublicFn(
        "todo",
        "update-todo",
        [
          Cl.uint(1),
          Cl.stringAscii("Hacked title"),
          Cl.stringAscii("Hacked description"),
        ],
        address2
      );

      expect(result).toBeErr(Cl.uint(100)); // err-todo-not-found
    });

    it("should reject invalid title in update", () => {
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [Cl.stringAscii("Valid title"), Cl.stringAscii("Valid description")],
        address1
      );

      const { result } = simnet.callPublicFn(
        "todo",
        "update-todo",
        [Cl.uint(1), Cl.stringAscii(""), Cl.stringAscii("Valid description")],
        address1
      );

      expect(result).toBeErr(Cl.uint(102)); // err-invalid-title
    });

    it("should reject invalid description in update", () => {
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [Cl.stringAscii("Valid title"), Cl.stringAscii("Valid description")],
        address1
      );

      const { result } = simnet.callPublicFn(
        "todo",
        "update-todo",
        [Cl.uint(1), Cl.stringAscii("Valid title"), Cl.stringAscii("")],
        address1
      );

      expect(result).toBeErr(Cl.uint(103)); // err-invalid-description
    });
  });

  describe("toggle-todo-completion function", () => {
    it("should toggle todo from incomplete to complete", () => {
      // Create a todo
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [Cl.stringAscii("Toggle test"), Cl.stringAscii("Toggle description")],
        address1
      );

      const { result } = simnet.callPublicFn(
        "todo",
        "toggle-todo-completion",
        [Cl.uint(1)],
        address1
      );

      expect(result).toBeOk(Cl.bool(true)); // Returns new completion status

      // Verify the todo is now completed
      const todoResult = simnet.callReadOnlyFn(
        "todo",
        "get-my-todo",
        [Cl.uint(1)],
        address1
      );
      expect(todoResult.result).toBeSome(
        Cl.tuple({
          title: Cl.stringAscii("Toggle test"),
          description: Cl.stringAscii("Toggle description"),
          completed: Cl.bool(true),
          "created-at": Cl.uint(simnet.blockHeight - 1),
          "updated-at": Cl.uint(simnet.blockHeight),
        })
      );
    });

    it("should toggle todo from complete to incomplete", () => {
      // Create and complete a todo
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [
          Cl.stringAscii("Toggle test 2"),
          Cl.stringAscii("Toggle description 2"),
        ],
        address1
      );
      simnet.callPublicFn("todo", "complete-todo", [Cl.uint(1)], address1);

      // Toggle it back to incomplete
      const { result } = simnet.callPublicFn(
        "todo",
        "toggle-todo-completion",
        [Cl.uint(1)],
        address1
      );

      expect(result).toBeOk(Cl.bool(false)); // Returns new completion status

      // Verify the todo is now incomplete
      const todoResult = simnet.callReadOnlyFn(
        "todo",
        "get-my-todo",
        [Cl.uint(1)],
        address1
      );
      expect(todoResult.result).toBeSome(
        Cl.tuple({
          title: Cl.stringAscii("Toggle test 2"),
          description: Cl.stringAscii("Toggle description 2"),
          completed: Cl.bool(false),
          "created-at": Cl.uint(simnet.blockHeight - 2),
          "updated-at": Cl.uint(simnet.blockHeight),
        })
      );
    });

    it("should fail to toggle non-existent todo", () => {
      const { result } = simnet.callPublicFn(
        "todo",
        "toggle-todo-completion",
        [Cl.uint(999)],
        address1
      );

      expect(result).toBeErr(Cl.uint(100)); // err-todo-not-found
    });
  });

  describe("complete-todo function", () => {
    it("should mark todo as completed", () => {
      // Create a todo
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [
          Cl.stringAscii("Complete test"),
          Cl.stringAscii("Complete description"),
        ],
        address1
      );

      const { result } = simnet.callPublicFn(
        "todo",
        "complete-todo",
        [Cl.uint(1)],
        address1
      );

      expect(result).toBeOk(Cl.bool(true));

      // Verify completion
      const todoResult = simnet.callReadOnlyFn(
        "todo",
        "get-my-todo",
        [Cl.uint(1)],
        address1
      );
      expect(todoResult.result).toBeSome(
        Cl.tuple({
          title: Cl.stringAscii("Complete test"),
          description: Cl.stringAscii("Complete description"),
          completed: Cl.bool(true),
          "created-at": Cl.uint(simnet.blockHeight - 1),
          "updated-at": Cl.uint(simnet.blockHeight),
        })
      );
    });

    it("should work on already completed todo", () => {
      // Create and complete a todo
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [
          Cl.stringAscii("Already complete"),
          Cl.stringAscii("Already complete description"),
        ],
        address1
      );
      simnet.callPublicFn("todo", "complete-todo", [Cl.uint(1)], address1);

      // Complete it again
      const { result } = simnet.callPublicFn(
        "todo",
        "complete-todo",
        [Cl.uint(1)],
        address1
      );

      expect(result).toBeOk(Cl.bool(true));
    });

    it("should fail to complete non-existent todo", () => {
      const { result } = simnet.callPublicFn(
        "todo",
        "complete-todo",
        [Cl.uint(999)],
        address1
      );

      expect(result).toBeErr(Cl.uint(100)); // err-todo-not-found
    });
  });

  describe("delete-todo function", () => {
    it("should delete a todo successfully", () => {
      // Create a todo first
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [
          Cl.stringAscii("To be deleted"),
          Cl.stringAscii("This will be deleted"),
        ],
        address1
      );

      const { result } = simnet.callPublicFn(
        "todo",
        "delete-todo",
        [Cl.uint(1)],
        address1
      );

      expect(result).toBeOk(Cl.bool(true));

      // Verify deletion
      const todoResult = simnet.callReadOnlyFn(
        "todo",
        "get-my-todo",
        [Cl.uint(1)],
        address1
      );
      expect(todoResult.result).toBeNone();
    });

    it("should decrement user todo count after deletion", () => {
      // Create two todos
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [Cl.stringAscii("Todo 1"), Cl.stringAscii("Description 1")],
        address1
      );
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [Cl.stringAscii("Todo 2"), Cl.stringAscii("Description 2")],
        address1
      );

      // Verify count is 2
      let countResult = simnet.callReadOnlyFn(
        "todo",
        "get-my-todo-count",
        [],
        address1
      );
      expect(countResult.result).toBeUint(2);

      // Delete one todo
      simnet.callPublicFn("todo", "delete-todo", [Cl.uint(1)], address1);

      // Verify count is now 1
      countResult = simnet.callReadOnlyFn(
        "todo",
        "get-my-todo-count",
        [],
        address1
      );
      expect(countResult.result).toBeUint(1);
    });

    it("should fail to delete non-existent todo", () => {
      const { result } = simnet.callPublicFn(
        "todo",
        "delete-todo",
        [Cl.uint(999)],
        address1
      );

      expect(result).toBeErr(Cl.uint(100)); // err-todo-not-found
    });

    it("should fail to delete another user's todo", () => {
      // Create todo with address1
      simnet.callPublicFn(
        "todo",
        "create-todo",
        [
          Cl.stringAscii("Protected todo"),
          Cl.stringAscii("Protected description"),
        ],
        address1
      );

      // Try to delete with address2
      const { result } = simnet.callPublicFn(
        "todo",
        "delete-todo",
        [Cl.uint(1)],
        address2
      );

      expect(result).toBeErr(Cl.uint(100)); // err-todo-not-found
    });
  });

  describe("clear-completed-todos function", () => {
    it("should return success (simplified implementation)", () => {
      const { result } = simnet.callPublicFn(
        "todo",
        "clear-completed-todos",
        [],
        address1
      );
      expect(result).toBeOk(Cl.bool(true));
    });
  });

  describe("batch-create-todos function", () => {
    it("should return success for valid batch", () => {
      const todosData = [
        {
          title: Cl.stringAscii("Batch todo 1"),
          description: Cl.stringAscii("Batch description 1"),
        },
        {
          title: Cl.stringAscii("Batch todo 2"),
          description: Cl.stringAscii("Batch description 2"),
        },
      ];

      const { result } = simnet.callPublicFn(
        "todo",
        "batch-create-todos",
        [Cl.list(todosData.map((todo) => Cl.tuple(todo)))],
        address1
      );

      expect(result).toBeOk(Cl.bool(true));
    });

    it("should handle empty batch", () => {
      const { result } = simnet.callPublicFn(
        "todo",
        "batch-create-todos",
        [Cl.list([])],
        address1
      );

      expect(result).toBeOk(Cl.bool(true));
    });
  });
});
