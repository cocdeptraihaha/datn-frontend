import { expect, test, type APIRequestContext } from "@playwright/test";
import { MOCK_APP_PORT } from "./support/mock-env";

const HOST_GUARD_PORT = Number(process.env.E2E_MOCK_HOST_GUARD_PORT ?? 18302);
const HOST_GUARD_ORIGIN = `http://127.0.0.1:${HOST_GUARD_PORT}`;
const UNKNOWN_HOST = "ghost-shop.localhost";

type GuardRequest = {
  kind: "guard" | "other";
  method: string;
  pathname: string;
  query: Record<string, string>;
  host: string | null;
  status: number;
  url: string;
};

type MockState = {
  requests: GuardRequest[];
  guardRequests: number;
  otherRequests: number;
  guardCountsByHost: Record<string, number>;
};

const resetMock = async (request: APIRequestContext) => {
  const response = await request.post(`${HOST_GUARD_ORIGIN}/__mock/reset`);
  expect(response.status()).toBe(204);
};

const readMockState = async (request: APIRequestContext): Promise<MockState> => {
  const response = await request.get(`${HOST_GUARD_ORIGIN}/__mock/state`);
  expect(response.status()).toBe(200);
  return (await response.json()) as MockState;
};

const expectSingleGuardCall = async (
  request: APIRequestContext,
  host: string,
  status: number,
) => {
  const state = await readMockState(request);
  expect(state.guardRequests).toBe(1);
  expect(state.otherRequests).toBe(0);
  expect(state.requests).toHaveLength(1);
  expect(state.requests[0]).toMatchObject({
    kind: "guard",
    method: "GET",
    pathname: "/api/host-guard",
    query: { host },
    host,
    status,
  });
  expect(state.guardCountsByHost[host]).toBe(1);
};

test("accepts fixture hosts and rejects hosts outside the fixture list", async ({ request }) => {
  for (const host of ["demo-shop.localhost", "e2emockmock1.localhost"]) {
    const response = await request.get(
      `${HOST_GUARD_ORIGIN}/api/host-guard?host=${encodeURIComponent(host)}`,
    );
    expect(response.status()).toBe(204);
  }

  const unknown = await request.get(
    `${HOST_GUARD_ORIGIN}/api/host-guard?host=not-a-fixture.localhost`,
  );
  expect(unknown.status()).toBe(404);
});

test("unknown hostname / and nested paths return the Vietnamese 404 page with one guard call each", async ({
  page,
  request,
}) => {
  await resetMock(request);

  const rootResponse = await page.goto(`http://${UNKNOWN_HOST}:${MOCK_APP_PORT}/`);
  expect(rootResponse?.status()).toBe(404);
  expect(rootResponse?.headers()["content-type"]).toContain("text/html");
  expect(rootResponse?.headers()["cache-control"]).toBe("no-store");
  expect(await page.locator("html").getAttribute("lang")).toBe("vi");
  await expect(page.getByRole("heading", { name: "Cửa hàng không tồn tại" })).toBeVisible();
  await expect(
    page.getByText(/Địa chỉ bạn truy cập chưa được đăng ký hoặc chưa được gán/),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Về trang chủ" })).toHaveAttribute(
    "href",
    `http://localhost:${MOCK_APP_PORT}/`,
  );
  await expectSingleGuardCall(request, UNKNOWN_HOST, 404);

  await resetMock(request);

  const nestedResponse = await page.goto(
    `http://${UNKNOWN_HOST}:${MOCK_APP_PORT}/products/tea?sort=new`,
  );
  expect(nestedResponse?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Cửa hàng không tồn tại" })).toBeVisible();
  await expect(
    page.getByText(/Địa chỉ bạn truy cập chưa được đăng ký hoặc chưa được gán/),
  ).toBeVisible();
  await expectSingleGuardCall(request, UNKNOWN_HOST, 404);
});
