import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import AiMessageText from "@/features/ai/AiMessageText";

afterEach(cleanup);

it("renders blank-line paragraphs, line breaks, bullets and original numbering as plain text", () => {
  render(<AiMessageText text={"Tổng quan:\r\nGiờ Việt Nam\r\n\r\n- Đơn chờ: 5\r\n• Đối soát: 2\r\n\r\n3. Áo A\r\n4. Áo B\r\n\r\nKết thúc."} />);
  const body = screen.getByTestId("ai-message-text");
  expect(body.querySelector("p")?.textContent).toBe("Tổng quan:\nGiờ Việt Nam");
  const lists = within(body).getAllByRole("list");
  expect(lists[0].tagName).toBe("UL");
  expect(within(lists[0]).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Đơn chờ: 5", "Đối soát: 2"]);
  expect(lists[1].tagName).toBe("OL");
  expect(lists[1].getAttribute("start")).toBe("3");
  expect(within(lists[1]).getAllByRole("listitem")[1].getAttribute("value")).toBe("4");
  expect(within(body).getByText("Kết thúc.")).toBeTruthy();
});

it("keeps even hostile markup literal; never creates HTML, links, or images", () => {
  const payload = "Gợi ý:\n- <img src=x onerror=alert(1)>\n- [Xem](javascript:alert(1))\n\n<script>alert(1)</script>";
  const { container } = render(<AiMessageText text={payload} />);
  expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeTruthy();
  expect(container.querySelector("img, script, a")).toBeNull();
  expect(screen.getByText("<script>alert(1)</script>")).toBeTruthy();
  expect(screen.getByTestId("ai-message-text").className).toContain("[overflow-wrap:anywhere]");
});

it("retains regular single-line answers and prices without treating decimal punctuation as list markers", () => {
  render(<AiMessageText text={"350.000 ₫\n1.200.000 ₫\n\n**Không phải HTML.**"} />);
  expect(screen.queryByRole("list")).toBeNull();
  expect(screen.getByTestId("ai-message-text").querySelector("p")?.textContent).toBe("350.000 ₫\n1.200.000 ₫");
  expect(screen.getByText("**Không phải HTML.**")).toBeTruthy();
});
