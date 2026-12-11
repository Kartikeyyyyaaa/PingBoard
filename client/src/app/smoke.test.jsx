import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "./AuthContext";
import LoginPage from "../features/auth/LoginPage";
import RegisterPage from "../features/auth/RegisterPage";

function renderPage(element) {
  return renderToString(
    <MemoryRouter>
      <AuthProvider>{element}</AuthProvider>
    </MemoryRouter>,
  );
}

describe("authentication screens", () => {
  it("renders a login form and a link to registration", () => {
    const markup = renderPage(<LoginPage />);
    expect(markup).toContain("Sign in to PingBoard");
    expect(markup).toContain("Email address");
    expect(markup).toContain("Create an account");
  });

  it("renders a registration form with password confirmation", () => {
    const markup = renderPage(<RegisterPage />);
    expect(markup).toContain("Create your account");
    expect(markup).toContain("Confirm password");
    expect(markup).toContain("Sign in");
  });
});
