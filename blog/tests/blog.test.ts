import { Cl } from "@stacks/transactions";
import { describe, expect, it } from "vitest";

const accounts = simnet.getAccounts();
const address1 = accounts.get("wallet_1")!;
const address2 = accounts.get("wallet_2")!;
const address3 = accounts.get("wallet_3")!;

describe("blog contract tests", () => {
  describe("initial state and basic info", () => {
    it("should return correct blog owner", () => {
      const { result } = simnet.callReadOnlyFn(
        "blog",
        "get-blog-owner",
        [],
        address1
      );
      expect(result).toBePrincipal(simnet.deployer);
    });

    it("should return default blog title", () => {
      const { result } = simnet.callReadOnlyFn(
        "blog",
        "get-blog-title",
        [],
        address1
      );
      expect(result).toBeAscii("My Blockchain Blog");
    });

    it("should start with 0 total posts", () => {
      const { result } = simnet.callReadOnlyFn(
        "blog",
        "get-total-posts",
        [],
        address1
      );
      expect(result).toBeUint(0);
    });

    it("should return 0 post count for new author", () => {
      const { result } = simnet.callReadOnlyFn(
        "blog",
        "get-author-post-count",
        [Cl.principal(address1)],
        address1
      );
      expect(result).toBeTuple({
        "post-count": Cl.uint(0),
      });
    });

    it("should return false for non-existent post", () => {
      const { result } = simnet.callReadOnlyFn(
        "blog",
        "post-exists",
        [Cl.uint(1)],
        address1
      );
      expect(result).toBeBool(false);
    });

    it("should return none for non-existent post", () => {
      const { result } = simnet.callReadOnlyFn(
        "blog",
        "get-post",
        [Cl.uint(1)],
        address1
      );
      expect(result).toBeNone();
    });
  });

  describe("initialize-blog function", () => {
    it("should allow owner to initialize blog title", () => {
      const { result } = simnet.callPublicFn(
        "blog",
        "initialize-blog",
        [Cl.stringAscii("My Awesome Blog")],
        simnet.deployer
      );

      expect(result).toBeOk(Cl.bool(true));

      // Verify title was updated
      const titleResult = simnet.callReadOnlyFn(
        "blog",
        "get-blog-title",
        [],
        address1
      );
      expect(titleResult.result).toBeAscii("My Awesome Blog");
    });

    it("should reject non-owner initialization", () => {
      const { result } = simnet.callPublicFn(
        "blog",
        "initialize-blog",
        [Cl.stringAscii("Hacker Blog")],
        address1
      );

      expect(result).toBeErr(Cl.uint(100)); // err-owner-only
    });

    it("should reject empty title", () => {
      const { result } = simnet.callPublicFn(
        "blog",
        "initialize-blog",
        [Cl.stringAscii("")],
        simnet.deployer
      );

      expect(result).toBeErr(Cl.uint(103)); // err-invalid-input
    });
  });

  describe("set-blog-title function", () => {
    it("should allow owner to set blog title", () => {
      const { result } = simnet.callPublicFn(
        "blog",
        "set-blog-title",
        [Cl.stringAscii("Updated Blog Title")],
        simnet.deployer
      );

      expect(result).toBeOk(Cl.bool(true));

      // Verify title was updated
      const titleResult = simnet.callReadOnlyFn(
        "blog",
        "get-blog-title",
        [],
        address1
      );
      expect(titleResult.result).toBeAscii("Updated Blog Title");
    });

    it("should reject non-owner title change", () => {
      const { result } = simnet.callPublicFn(
        "blog",
        "set-blog-title",
        [Cl.stringAscii("Unauthorized Title")],
        address1
      );

      expect(result).toBeErr(Cl.uint(100)); // err-owner-only
    });

    it("should reject empty title", () => {
      const { result } = simnet.callPublicFn(
        "blog",
        "set-blog-title",
        [Cl.stringAscii("")],
        simnet.deployer
      );

      expect(result).toBeErr(Cl.uint(103)); // err-invalid-input
    });
  });

  describe("create-post function", () => {
    it("should create a new blog post successfully", () => {
      const { result } = simnet.callPublicFn(
        "blog",
        "create-post",
        [
          Cl.stringAscii("My First Post"),
          Cl.stringAscii(
            "This is the content of my first blog post. It contains some interesting information about blockchain technology."
          ),
        ],
        address1
      );

      expect(result).toBeOk(Cl.uint(1));
    });

    it("should increment total posts after creation", () => {
      simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Test Post"), Cl.stringAscii("Test content")],
        address1
      );

      const { result } = simnet.callReadOnlyFn(
        "blog",
        "get-total-posts",
        [],
        address1
      );
      expect(result).toBeUint(1);
    });

    it("should increment author post count", () => {
      simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Another Post"), Cl.stringAscii("Another content")],
        address1
      );

      const { result } = simnet.callReadOnlyFn(
        "blog",
        "get-author-post-count",
        [Cl.principal(address1)],
        address1
      );
      expect(result).toBeTuple({
        "post-count": Cl.uint(1),
      });
    });

    it("should create post with correct data", () => {
      const createResult = simnet.callPublicFn(
        "blog",
        "create-post",
        [
          Cl.stringAscii("Data Test Post"),
          Cl.stringAscii("This post tests data integrity"),
        ],
        address2
      );

      expect(createResult.result).toBeOk(Cl.uint(1));

      const { result } = simnet.callReadOnlyFn(
        "blog",
        "get-post",
        [Cl.uint(1)],
        address1
      );

      expect(result).toBeSome(
        Cl.tuple({
          title: Cl.stringAscii("Data Test Post"),
          content: Cl.stringAscii("This post tests data integrity"),
          author: Cl.principal(address2),
          timestamp: Cl.uint(simnet.blockHeight),
          published: Cl.bool(true),
        })
      );
    });

    it("should make post exist after creation", () => {
      simnet.callPublicFn(
        "blog",
        "create-post",
        [
          Cl.stringAscii("Existence Test"),
          Cl.stringAscii("Testing post existence"),
        ],
        address1
      );

      const { result } = simnet.callReadOnlyFn(
        "blog",
        "post-exists",
        [Cl.uint(1)],
        address1
      );
      expect(result).toBeBool(true);
    });

    it("should reject empty title", () => {
      const { result } = simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii(""), Cl.stringAscii("Valid content")],
        address1
      );

      expect(result).toBeErr(Cl.uint(103)); // err-invalid-input
    });

    it("should reject empty content", () => {
      const { result } = simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Valid Title"), Cl.stringAscii("")],
        address1
      );

      expect(result).toBeErr(Cl.uint(103)); // err-invalid-input
    });

    it("should create multiple posts with sequential IDs", () => {
      const result1 = simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Post 1"), Cl.stringAscii("Content 1")],
        address1
      );

      const result2 = simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Post 2"), Cl.stringAscii("Content 2")],
        address1
      );

      const result3 = simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Post 3"), Cl.stringAscii("Content 3")],
        address2
      );

      expect(result1.result).toBeOk(Cl.uint(1));
      expect(result2.result).toBeOk(Cl.uint(2));
      expect(result3.result).toBeOk(Cl.uint(3));
    });

    it("should track different authors separately", () => {
      // Create posts for different authors
      simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Author1 Post"), Cl.stringAscii("Author1 Content")],
        address1
      );

      simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Author2 Post"), Cl.stringAscii("Author2 Content")],
        address2
      );

      // Check author counts
      const count1 = simnet.callReadOnlyFn(
        "blog",
        "get-author-post-count",
        [Cl.principal(address1)],
        address1
      );
      const count2 = simnet.callReadOnlyFn(
        "blog",
        "get-author-post-count",
        [Cl.principal(address2)],
        address1
      );

      expect(count1.result).toBeTuple({ "post-count": Cl.uint(1) });
      expect(count2.result).toBeTuple({ "post-count": Cl.uint(1) });
    });
  });

  describe("update-post function", () => {
    it("should allow author to update their post", () => {
      // Create a post first
      simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Original Title"), Cl.stringAscii("Original content")],
        address1
      );

      const { result } = simnet.callPublicFn(
        "blog",
        "update-post",
        [
          Cl.uint(1),
          Cl.stringAscii("Updated Title"),
          Cl.stringAscii("Updated content with new information"),
        ],
        address1
      );

      expect(result).toBeOk(Cl.bool(true));

      // Verify the update
      const postResult = simnet.callReadOnlyFn(
        "blog",
        "get-post",
        [Cl.uint(1)],
        address1
      );
      expect(postResult.result).toBeSome(
        Cl.tuple({
          title: Cl.stringAscii("Updated Title"),
          content: Cl.stringAscii("Updated content with new information"),
          author: Cl.principal(address1),
          timestamp: Cl.uint(simnet.blockHeight), // Updated timestamp
          published: Cl.bool(true),
        })
      );
    });

    it("should reject update by non-author", () => {
      // Create post with address1
      simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Protected Post"), Cl.stringAscii("Protected content")],
        address1
      );

      // Try to update with address2
      const { result } = simnet.callPublicFn(
        "blog",
        "update-post",
        [
          Cl.uint(1),
          Cl.stringAscii("Hacked Title"),
          Cl.stringAscii("Hacked content"),
        ],
        address2
      );

      expect(result).toBeErr(Cl.uint(102)); // err-unauthorized
    });

    it("should reject update of non-existent post", () => {
      const { result } = simnet.callPublicFn(
        "blog",
        "update-post",
        [
          Cl.uint(999),
          Cl.stringAscii("New Title"),
          Cl.stringAscii("New content"),
        ],
        address1
      );

      expect(result).toBeErr(Cl.uint(101)); // err-not-found
    });

    it("should reject invalid post ID (zero)", () => {
      const { result } = simnet.callPublicFn(
        "blog",
        "update-post",
        [
          Cl.uint(0),
          Cl.stringAscii("Valid Title"),
          Cl.stringAscii("Valid content"),
        ],
        address1
      );

      expect(result).toBeErr(Cl.uint(103)); // err-invalid-input
    });

    it("should reject empty title in update", () => {
      simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Valid Post"), Cl.stringAscii("Valid content")],
        address1
      );

      const { result } = simnet.callPublicFn(
        "blog",
        "update-post",
        [Cl.uint(1), Cl.stringAscii(""), Cl.stringAscii("Valid content")],
        address1
      );

      expect(result).toBeErr(Cl.uint(103)); // err-invalid-input
    });

    it("should reject empty content in update", () => {
      simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Valid Post"), Cl.stringAscii("Valid content")],
        address1
      );

      const { result } = simnet.callPublicFn(
        "blog",
        "update-post",
        [Cl.uint(1), Cl.stringAscii("Valid Title"), Cl.stringAscii("")],
        address1
      );

      expect(result).toBeErr(Cl.uint(103)); // err-invalid-input
    });
  });

  describe("toggle-post-visibility function", () => {
    it("should toggle post from published to unpublished", () => {
      // Create a post (published by default)
      simnet.callPublicFn(
        "blog",
        "create-post",
        [
          Cl.stringAscii("Visibility Test"),
          Cl.stringAscii("Testing visibility toggle"),
        ],
        address1
      );

      const { result } = simnet.callPublicFn(
        "blog",
        "toggle-post-visibility",
        [Cl.uint(1)],
        address1
      );

      expect(result).toBeOk(Cl.bool(false)); // Returns new visibility status

      // Verify post is now unpublished
      const postResult = simnet.callReadOnlyFn(
        "blog",
        "get-post",
        [Cl.uint(1)],
        address1
      );
      expect(postResult.result).toBeSome(
        Cl.tuple({
          title: Cl.stringAscii("Visibility Test"),
          content: Cl.stringAscii("Testing visibility toggle"),
          author: Cl.principal(address1),
          timestamp: Cl.uint(simnet.blockHeight - 1),
          published: Cl.bool(false),
        })
      );
    });

    it("should toggle post from unpublished to published", () => {
      // Create and unpublish a post
      simnet.callPublicFn(
        "blog",
        "create-post",
        [
          Cl.stringAscii("Toggle Test 2"),
          Cl.stringAscii("Testing toggle again"),
        ],
        address1
      );
      simnet.callPublicFn(
        "blog",
        "toggle-post-visibility",
        [Cl.uint(1)],
        address1
      );

      // Toggle back to published
      const { result } = simnet.callPublicFn(
        "blog",
        "toggle-post-visibility",
        [Cl.uint(1)],
        address1
      );

      expect(result).toBeOk(Cl.bool(true)); // Returns new visibility status

      // Verify post is now published
      const postResult = simnet.callReadOnlyFn(
        "blog",
        "get-post",
        [Cl.uint(1)],
        address1
      );
      expect(postResult.result).toBeSome(
        Cl.tuple({
          author: Cl.principal(address1),
          content: Cl.stringAscii("Testing toggle again"),
          published: Cl.bool(true),
          timestamp: Cl.uint(3),
          title: Cl.stringAscii("Toggle Test 2"),
        })
      );
    });

    it("should reject toggle by non-author", () => {
      // Create post with address1
      simnet.callPublicFn(
        "blog",
        "create-post",
        [
          Cl.stringAscii("Protected Visibility"),
          Cl.stringAscii("Protected content"),
        ],
        address1
      );

      // Try to toggle with address2
      const { result } = simnet.callPublicFn(
        "blog",
        "toggle-post-visibility",
        [Cl.uint(1)],
        address2
      );

      expect(result).toBeErr(Cl.uint(102)); // err-unauthorized
    });

    it("should reject toggle of non-existent post", () => {
      const { result } = simnet.callPublicFn(
        "blog",
        "toggle-post-visibility",
        [Cl.uint(999)],
        address1
      );

      expect(result).toBeErr(Cl.uint(101)); // err-not-found
    });

    it("should reject invalid post ID (zero)", () => {
      const { result } = simnet.callPublicFn(
        "blog",
        "toggle-post-visibility",
        [Cl.uint(0)],
        address1
      );

      expect(result).toBeErr(Cl.uint(103)); // err-invalid-input
    });
  });

  describe("delete-post function", () => {
    it("should allow author to delete their post", () => {
      // Create a post
      simnet.callPublicFn(
        "blog",
        "create-post",
        [
          Cl.stringAscii("To be deleted"),
          Cl.stringAscii("This post will be deleted"),
        ],
        address1
      );

      const { result } = simnet.callPublicFn(
        "blog",
        "delete-post",
        [Cl.uint(1)],
        address1
      );

      expect(result).toBeOk(Cl.bool(true));

      // Verify deletion
      const postResult = simnet.callReadOnlyFn(
        "blog",
        "get-post",
        [Cl.uint(1)],
        address1
      );
      expect(postResult.result).toBeNone();

      const existsResult = simnet.callReadOnlyFn(
        "blog",
        "post-exists",
        [Cl.uint(1)],
        address1
      );
      expect(existsResult.result).toBeBool(false);
    });

    it("should allow contract owner to delete any post", () => {
      // Create post with address1
      simnet.callPublicFn(
        "blog",
        "create-post",
        [
          Cl.stringAscii("Owner can delete"),
          Cl.stringAscii("Owner should be able to delete this"),
        ],
        address1
      );

      // Delete with contract owner
      const { result } = simnet.callPublicFn(
        "blog",
        "delete-post",
        [Cl.uint(1)],
        simnet.deployer
      );

      expect(result).toBeOk(Cl.bool(true));

      // Verify deletion
      const postResult = simnet.callReadOnlyFn(
        "blog",
        "get-post",
        [Cl.uint(1)],
        address1
      );
      expect(postResult.result).toBeNone();
    });

    it("should decrement author post count after deletion", () => {
      // Create two posts
      simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Post 1"), Cl.stringAscii("Content 1")],
        address1
      );
      simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Post 2"), Cl.stringAscii("Content 2")],
        address1
      );

      // Verify count is 2
      let countResult = simnet.callReadOnlyFn(
        "blog",
        "get-author-post-count",
        [Cl.principal(address1)],
        address1
      );
      expect(countResult.result).toBeTuple({ "post-count": Cl.uint(2) });

      // Delete one post
      simnet.callPublicFn("blog", "delete-post", [Cl.uint(1)], address1);

      // Verify count is now 1
      countResult = simnet.callReadOnlyFn(
        "blog",
        "get-author-post-count",
        [Cl.principal(address1)],
        address1
      );
      expect(countResult.result).toBeTuple({ "post-count": Cl.uint(1) });
    });

    it("should reject deletion by unauthorized user", () => {
      // Create post with address1
      simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Protected Post"), Cl.stringAscii("Protected content")],
        address1
      );

      // Try to delete with address2 (not author or owner)
      const { result } = simnet.callPublicFn(
        "blog",
        "delete-post",
        [Cl.uint(1)],
        address2
      );

      expect(result).toBeErr(Cl.uint(102)); // err-unauthorized
    });

    it("should reject deletion of non-existent post", () => {
      const { result } = simnet.callPublicFn(
        "blog",
        "delete-post",
        [Cl.uint(999)],
        address1
      );

      expect(result).toBeErr(Cl.uint(101)); // err-not-found
    });

    it("should reject invalid post ID (zero)", () => {
      const { result } = simnet.callPublicFn(
        "blog",
        "delete-post",
        [Cl.uint(0)],
        address1
      );

      expect(result).toBeErr(Cl.uint(103)); // err-invalid-input
    });

    it("should handle post count correctly when deleting from zero", () => {
      // Create and delete a post to test edge case
      simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Edge Case Post"), Cl.stringAscii("Testing edge case")],
        address3
      );

      simnet.callPublicFn("blog", "delete-post", [Cl.uint(1)], address3);

      // Count should be 0
      const countResult = simnet.callReadOnlyFn(
        "blog",
        "get-author-post-count",
        [Cl.principal(address3)],
        address1
      );
      expect(countResult.result).toBeTuple({ "post-count": Cl.uint(0) });
    });
  });

  describe("published posts functionality", () => {
    it("should identify published posts correctly", () => {
      // Create a published post
      simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Published Post"), Cl.stringAscii("This is published")],
        address1
      );

      const { result } = simnet.callReadOnlyFn(
        "blog",
        "is-published-post",
        [Cl.uint(1)],
        address1
      );

      expect(result).toBeBool(true);
    });

    it("should identify unpublished posts correctly", () => {
      // Create and unpublish a post
      simnet.callPublicFn(
        "blog",
        "create-post",
        [
          Cl.stringAscii("Unpublished Post"),
          Cl.stringAscii("This will be unpublished"),
        ],
        address1
      );
      simnet.callPublicFn(
        "blog",
        "toggle-post-visibility",
        [Cl.uint(1)],
        address1
      );

      const { result } = simnet.callReadOnlyFn(
        "blog",
        "is-published-post",
        [Cl.uint(1)],
        address1
      );

      expect(result).toBeBool(false);
    });

    it("should return false for non-existent post", () => {
      const { result } = simnet.callReadOnlyFn(
        "blog",
        "is-published-post",
        [Cl.uint(999)],
        address1
      );

      expect(result).toBeBool(false);
    });

    it("should return published posts list", () => {
      // Create some posts
      simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Post 1"), Cl.stringAscii("Content 1")],
        address1
      );
      simnet.callPublicFn(
        "blog",
        "create-post",
        [Cl.stringAscii("Post 2"), Cl.stringAscii("Content 2")],
        address1
      );

      // Unpublish one
      simnet.callPublicFn(
        "blog",
        "toggle-post-visibility",
        [Cl.uint(2)],
        address1
      );

      const { result } = simnet.callReadOnlyFn(
        "blog",
        "get-published-posts",
        [],
        address1
      );
      // Should return a list containing only post 1 (the published one)
      expect(result).toBeList([Cl.uint(1)]);
    });
  });
});
