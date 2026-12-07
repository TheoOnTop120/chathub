import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createApiServer } from "./app.mjs";
import { openDatabase } from "./db.mjs";

test("accounts can start private conversations and exchange persisted messages", async () => {
  const directory = mkdtempSync(join(tmpdir(), "chathub-api-"));
  const database = openDatabase(join(directory, "test.sqlite"));
  const server = createServer(
    createApiServer({
      database,
      allowedOrigins: ["http://localhost:5173"],
      secureCookie: true,
    }),
  );

  try {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const call = (path, { method = "GET", cookie, body, origin = "http://localhost:5173" } = {}) =>
      fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          ...(origin ? { Origin: origin } : {}),
          ...(cookie ? { Cookie: cookie } : {}),
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });

    const anonymous = await call("/api/conversations");
    assert.equal(anonymous.status, 401);

    const register = async (account) => {
      const response = await call("/api/auth/register", { method: "POST", body: account });
      const cookie = response.headers.get("set-cookie")?.split(";")[0];
      assert.ok(cookie);
      assert.match(response.headers.get("set-cookie"), /HttpOnly/);
      assert.match(response.headers.get("set-cookie"), /Secure/);
      return { response, data: await response.json(), cookie };
    };

    const alice = await register({
      email: "alice@example.org",
      username: "alice",
      displayName: "Alice Martin",
      password: "  a sufficiently long password  ",
    });
    assert.equal(alice.response.status, 201);
    assert.equal(alice.data.user.email, "alice@example.org");

    const bob = await register({
      email: "bob@example.org",
      username: "bobby",
      displayName: "Bob Martin",
      password: "another sufficiently long password",
    });
    assert.equal(bob.response.status, 201);

    const duplicate = await call("/api/auth/register", {
      method: "POST",
      body: {
        email: "ALICE@example.org",
        username: "alice2",
        displayName: "Alice Duplicate",
        password: "a sufficiently long password",
      },
    });
    assert.equal(duplicate.status, 409);

    const searchResponse = await call("/api/users?q=bob", { cookie: alice.cookie });
    const search = await searchResponse.json();
    assert.equal(search.users[0].id, bob.data.user.id);
    assert.equal("email" in search.users[0], false);

    const startResponse = await call("/api/conversations/direct", {
      method: "POST",
      cookie: alice.cookie,
      body: { userId: bob.data.user.id },
    });
    assert.equal(startResponse.status, 201);
    const { conversation } = await startResponse.json();
    assert.equal(conversation.members.length, 2);

    const duplicateStart = await call("/api/conversations/direct", {
      method: "POST",
      cookie: alice.cookie,
      body: { userId: bob.data.user.id },
    });
    assert.equal((await duplicateStart.json()).conversation.id, conversation.id);

    const sendResponse = await call(`/api/conversations/${conversation.id}/messages`, {
      method: "POST",
      cookie: alice.cookie,
      body: { text: "Bonjour Bob" },
    });
    assert.equal(sendResponse.status, 201);
    const { message } = await sendResponse.json();
    assert.equal(message.senderId, alice.data.user.id);

    const bobMessages = await call(`/api/conversations/${conversation.id}/messages`, {
      cookie: bob.cookie,
    });
    assert.equal((await bobMessages.json()).messages[0].text, "Bonjour Bob");

    const editResponse = await call(`/api/messages/${message.id}`, {
      method: "PATCH",
      cookie: alice.cookie,
      body: { text: "Bonjour Bob !" },
    });
    const edited = await editResponse.json();
    assert.equal(editResponse.status, 200);
    assert.equal(edited.message.text, "Bonjour Bob !");
    assert.ok(edited.message.editedAt);

    const stranger = await register({
      email: "stranger@example.org",
      username: "stranger",
      displayName: "Stranger",
      password: "a third sufficiently long password",
    });
    const privateMessages = await call(`/api/conversations/${conversation.id}/messages`, {
      cookie: stranger.cookie,
    });
    assert.equal(privateMessages.status, 404);

    const logout = await call("/api/auth/logout", { method: "POST", cookie: alice.cookie });
    assert.equal(logout.status, 200);
    const me = await call("/api/auth/me", { cookie: alice.cookie });
    assert.equal(me.status, 401);

    const login = await call("/api/auth/login", {
      method: "POST",
      body: { email: "alice@example.org", password: "  a sufficiently long password  " },
    });
    assert.equal(login.status, 200);

    const wrongPassword = await call("/api/auth/login", {
      method: "POST",
      body: { email: "alice@example.org", password: "incorrect password" },
    });
    assert.equal(wrongPassword.status, 401);

    const forbiddenOrigin = await call("/api/health", { origin: "https://bad.example" });
    assert.equal(forbiddenOrigin.status, 403);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
