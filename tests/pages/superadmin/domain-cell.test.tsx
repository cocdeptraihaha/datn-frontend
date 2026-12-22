import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import DomainCell from "@/features/superadmin/resource-usage/DomainCell";
import {
  groupDomains,
  matchesDomain,
} from "@/features/superadmin/resource-usage/groupDomains";

afterEach(cleanup);

const items = [
  { id: 1, domain: "a.example" },
  { id: 2, domain: "b.example" },
];

describe("DomainCell", () => {
  it("reveals the remaining domain after clicking the first button", () => {
    render(<DomainCell items={items} canManage={false} refresh={vi.fn()} />);
    fireEvent.click(screen.getAllByRole("button")[0]!);
    expect(screen.getByText(/b\.example/)).not.toBeNull();
    expect(screen.queryByText("Kiểm tra SSL")).toBeNull();
  });
});

it("groups domains by tenant and matches across tenants", () => {
  const items = [
    { id: "d1", tenant_id: "t1", domain: "a.example" },
    { id: "d2", tenant: { id: "t1" }, domain: "b.example" },
    { id: "d3", domain: "c.example" },
    { id: "d4", tenant_id: "t2", domain: "d.example" },
  ];

  const groups = groupDomains(items);
  expect(groups.size).toBe(2);

  const t1 = groups.get("t1");
  expect(t1).toBeDefined();
  if (!t1) throw new Error("expected t1 group");
  expect(t1).toHaveLength(2);
  expect(matchesDomain(t1, "B.EXAMPLE")).toBe(true);

  const t2 = groups.get("t2");
  expect(t2).toBeDefined();
  if (!t2) throw new Error("expected t2 group");
  expect(matchesDomain(t2, "B.EXAMPLE")).toBe(false);
});
