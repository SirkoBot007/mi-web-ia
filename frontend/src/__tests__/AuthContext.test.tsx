import React from "react";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockStore = {
  get: jest.fn(),
  post: jest.fn(),
};

jest.mock("axios", () => ({
  __esModule: true,
  default: {
    create: () => ({
      get: (...args: unknown[]) => mockStore.get(...args),
      post: (...args: unknown[]) => mockStore.post(...args),
      defaults: { headers: { common: {} } },
      interceptors: {
        request: { use: jest.fn() },
        response: { use: jest.fn() },
      },
    }),
  },
}));

import { AuthProvider, useAuth } from "@/contexts/AuthContext";

function TestConsumer() {
  const { user, loading, login, logout } = useAuth();
  return (
    <div>
      <span data-testid="loading">{loading ? "true" : "false"}</span>
      <span data-testid="user">{user ? user.email : "null"}</span>
      <button data-testid="login-btn" onClick={() => login("test@example.com", "pass123")}>Login</button>
      <button data-testid="logout-btn" onClick={() => logout()}>Logout</button>
    </div>
  );
}

describe("AuthContext", () => {
  beforeEach(() => {
    mockStore.get.mockReset();
    mockStore.post.mockReset();
  });

  it("starts in loading state and resolves to no user when checkAuth fails", async () => {
    mockStore.get.mockRejectedValueOnce(new Error("Not authenticated"));
    render(<AuthProvider><TestConsumer /></AuthProvider>);
    await waitFor(() => {
      expect(screen.getByTestId("loading").textContent).toBe("false");
    });
    expect(screen.getByTestId("user").textContent).toBe("null");
  });

  it("sets user on successful checkAuth", async () => {
    mockStore.get.mockResolvedValueOnce({
      data: { user_id: "1", email: "test@example.com", name: "Test User", auth_type: "email" },
    });
    render(<AuthProvider><TestConsumer /></AuthProvider>);
    await waitFor(() => {
      expect(screen.getByTestId("user").textContent).toBe("test@example.com");
    });
    expect(screen.getByTestId("loading").textContent).toBe("false");
  });

  it("login sets user state", async () => {
    mockStore.get.mockRejectedValueOnce(new Error("Not authenticated"));
    mockStore.post.mockResolvedValueOnce({
      data: { user_id: "2", email: "test@example.com", name: "Test", auth_type: "email" },
    });
    render(<AuthProvider><TestConsumer /></AuthProvider>);
    await waitFor(() => { expect(screen.getByTestId("loading").textContent).toBe("false"); });
    const user = userEvent.setup();
    await act(async () => { await user.click(screen.getByTestId("login-btn")); });
    await waitFor(() => {
      expect(screen.getByTestId("user").textContent).toBe("test@example.com");
    });
  });

  it("logout clears user state", async () => {
    mockStore.get.mockResolvedValueOnce({
      data: { user_id: "1", email: "logged@example.com", name: "Logged In", auth_type: "email" },
    });
    mockStore.post.mockResolvedValueOnce({});
    render(<AuthProvider><TestConsumer /></AuthProvider>);
    await waitFor(() => { expect(screen.getByTestId("user").textContent).toBe("logged@example.com"); });
    const user = userEvent.setup();
    await act(async () => { await user.click(screen.getByTestId("logout-btn")); });
    await waitFor(() => { expect(screen.getByTestId("user").textContent).toBe("null"); });
  });

  it("throws error when useAuth is used outside AuthProvider", () => {
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<TestConsumer />)).toThrow("useAuth must be used within an AuthProvider");
    consoleSpy.mockRestore();
  });
});
